import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Camera, FileText, ShieldCheck, AlertTriangle, Info, RotateCcw, Plus, CheckCircle, ArrowRight, Loader2, Save, ArrowLeft } from 'lucide-react';
import { medicineService } from '../services/medicineService';
import { memberService } from '../services/memberService';
import { useAuth } from '../contexts/AuthContext';

import Tesseract from 'tesseract.js';

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ---------- Header/footer detection ----------
function isHeaderOrFooterLine(line) {
  const lower = line.toLowerCase().trim();
  if (lower.length < 2) return true;

  const headerPatterns = [
    /hospital/i, /health care/i, /wellness drive/i, /bengaluru/i,
    /www\./i, /patientname/i, /patientid/i, /age\s*\//i, /gender/i,
    /doctor:/i, /dr\./i, /speciality/i, /date:/i, /prescription/i,
    /important instructions/i, /take medicines/i, /do not skip/i,
    /consult your doctor/i, /side effects/i, /take care/i,
    /mbbs/i, /md\s*\(/i, /general medicine/i, /mbbs/i,
    /^\s*[\d\s°=\-*()|]+\s*$/,
    /^\s*[qcds]?\s*[\d°=\-*|]+\s*$/,
    /^\s*\(?\s*[ivx]+\s*\)?\s*$/,
    /^\s*\*\s*\*\s*$/,
  ];
  return headerPatterns.some((p) => p.test(lower));
}

// ---------- Medicine segmentation ----------
function extractMedicinesFromOCR(ocrText) {
  const lines = ocrText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
  const medicineLines = lines.filter((l) => !isHeaderOrFooterLine(l));

  const medicines = [];
  let currentMed = null;

  const medicineStartPatterns = [
    /^\d+\.\s/,
    /^[A-Z][a-z]+(\s+[A-Z][a-z]+)*\s+\d+\s*(mg|ml|mcg|g)/i,
    /^[A-Z][a-z]+(\s+[A-Z][a-z]+)*\s+\d+mg/i,
    /^vitamin/i,
  ];

  for (const line of medicineLines) {
    const isNewMedicine = medicineStartPatterns.some((p) => p.test(line));

    if (isNewMedicine && currentMed) {
      medicines.push(currentMed);
      currentMed = null;
    }

    if (!currentMed) {
      currentMed = { lines: [line], rawText: line };
    } else {
      currentMed.lines.push(line);
      currentMed.rawText += ' ' + line;
    }
  }

  if (currentMed) {
    medicines.push(currentMed);
  }

  return medicines.map((block) => parseMedicineBlock(block));
}

// ---------- Per-medicine field parsing ----------
function parseMedicineBlock(block) {
  const text = block.rawText.replace(/^\d+\.\s*/, '');
  const lines = block.lines;

  let medicineName = '';
  let strength = '';
  let dosageForm = '';
  let frequency = '';
  let timesOfDay = [];
  let duration = '';
  let instructions = '';

  const strengthMatch = text.match(/(\d+\s*(mg|ml|mcg|g|%|IU|units?)\b)/i);
  if (strengthMatch) {
    strength = strengthMatch[1];
    const idx = text.indexOf(strengthMatch[0]);
    const before = text.substring(0, idx).trim();
    const nameWords = before.split(/\s+/).filter((w) => w.length > 1);
    medicineName = nameWords.slice(-3).join(' ');
  } else {
    const firstLine = lines[0] || '';
    const words = firstLine.split(/\s+/).filter((w) => w.length > 1);
    medicineName = words.slice(0, 3).join(' ');
  }

  const formMatch = text.match(/\b(Tablet|Capsule|Syrup|Injection|Drop|Cream|Ointment|Gel|Inhaler|Patch|Suspension)\b/i);
  if (formMatch) dosageForm = formMatch[1];

  const freqMatch = text.match(/\b(Once\s+Daily|Twice\s+Daily|Thrice\s+Daily|Daily|OD|BD|TDS|QID|Every\s+\d+\s+Hours?|Every\s+Morning|Every\s+Night)\b/i);
  if (freqMatch) frequency = freqMatch[1];

  // Extract actual clock times from OCR text (HH:MM, 8am, 8pm, 8:00 AM, etc.)
  const clockTimeMatches = text.match(/\b(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)\b/gi);
  const amPmTimeMatches = text.match(/\b(\d{1,2}\s*(?:am|pm|AM|PM))\b/gi);

  const parsedTimes = [];
  if (clockTimeMatches) {
    clockTimeMatches.forEach((t) => {
      const normalized = t.replace(/\s+/g, '').toUpperCase();
      if (/^\d{1,2}:\d{2}(AM|PM)?$/.test(normalized)) {
        parsedTimes.push(normalized);
      }
    });
  }
  if (amPmTimeMatches) {
    amPmTimeMatches.forEach((t) => {
      const normalized = t.replace(/\s+/g, '').toUpperCase();
      const match = normalized.match(/^(\d{1,2})(AM|PM)$/);
      if (match) {
        let hour = parseInt(match[1], 10);
        const isPM = match[2] === 'PM';
        if (isPM && hour !== 12) hour += 12;
        if (!isPM && hour === 12) hour = 0;
        parsedTimes.push(hour.toString().padStart(2, '0') + ':00');
      }
    });
  }

  timesOfDay = [...new Set(parsedTimes)];

  // Default time mapping for time-of-day words when no clock times found
  const DEFAULT_TIME_MAP = {
    morning: '08:00',
    afternoon: '14:00',
    evening: '18:00',
    night: '21:00',
    bedtime: '21:00',
  };

  // If no clock times found, map time-of-day words to default times
  if (timesOfDay.length === 0) {
    const timeOfDayWords = text.match(/\b(Morning|Night|Bedtime|Afternoon|Evening|After\s+Food|Before\s+Food|With\s+Food|At\s+Bedtime)\b/gi);
    if (timeOfDayWords) {
      const words = [...new Set(timeOfDayWords.map((t) => t.trim().toLowerCase()))];
      words.forEach((w) => {
        if (DEFAULT_TIME_MAP[w]) {
          timesOfDay.push(DEFAULT_TIME_MAP[w]);
        }
      });
      // Also show words in instructions for context
      const displayWords = [...new Set(timeOfDayWords.map((t) => t.trim()))];
      if (instructions) {
        instructions += ' (' + displayWords.join(', ') + ')';
      } else {
        instructions = displayWords.join(', ');
      }
    }
  }

  // Default to 3 times per day (morning, afternoon, night) if still no times
  if (timesOfDay.length === 0) {
    timesOfDay = ['08:00', '14:00', '21:00'];
    if (instructions) {
      instructions += ' (default: Morning, Afternoon, Night)';
    } else {
      instructions = 'default: Morning, Afternoon, Night';
    }
  }

  const durMatch = text.match(/\b(\d+\s*(Days|Weeks|Months))\b/i);
  if (durMatch) duration = durMatch[1];

  const instrMatch = text.match(/\b(Take\s+.+?)(?:\.|$)/i);
  if (instrMatch) instructions = instrMatch[1].trim();

  const confidenceScores = {
    medicineName: medicineName ? 0.85 : 0.1,
    strength: strength ? 0.9 : 0.1,
    dosageForm: dosageForm ? 0.85 : 0.2,
    frequency: frequency ? 0.85 : 0.1,
    timesOfDay: timesOfDay.length > 0 ? 0.8 : 0.2,
    duration: duration ? 0.8 : 0.2,
    instructions: instructions ? 0.7 : 0.2,
  };

  const flags = {
    medicineName: medicineName ? (medicineName.length > 2 ? 'high' : 'low') : 'low',
    strength: strength ? 'high' : 'low',
    dosageForm: dosageForm ? 'high' : 'low',
    frequency: frequency ? 'high' : 'low',
    timesOfDay: timesOfDay.length > 0 ? 'high' : 'low',
    duration: duration ? 'high' : 'low',
    instructions: instructions ? 'medium' : 'low',
  };

  const needsHumanReview = Object.values(flags).includes('low');

  return {
    medicineId: generateUUID(),
    medicineName: medicineName || '',
    brandName: '',
    strength: strength || '',
    dosageForm: dosageForm || '',
    activeIngredients: [],
    frequency: frequency || '',
    timesOfDay: timesOfDay,
    duration: duration || '',
    instructions: instructions || '',
    source: 'ocr',
    ocrText: block.rawText,
    needsHumanReview,
    confidenceScores,
    flags,
  };
}

// ---------- Component ----------
export default function UploadScan() {
  const { user, household } = useAuth();
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [step, setStep] = useState('upload');
  const [medicines, setMedicines] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [error, setError] = useState(null);

  const [members, setMembers] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');

  const [manualMedicine, setManualMedicine] = useState({
    medicineName: '', brandName: '', strength: '', dosageForm: '',
    activeIngredients: '', frequency: '', timesOfDay: '', duration: '', instructions: '',
  });
  const [manualLoading, setManualLoading] = useState(false);

  const householdId = household?.id || household?.householdId;

  useEffect(() => {
    if (householdId) {
      memberService.list(householdId).then((result) => {
        const items = result?.items || [];
        setMembers(items);
        // Default to first member if none selected
        if (!selectedMemberId && items.length > 0) {
          setSelectedMemberId(items[0].memberId || items[0].id);
        }
      });
    }
  }, [householdId]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith('image/')) {
      alert('Please upload an image file');
      return;
    }
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
    setError(null);
  };

  const handleScan = async () => {
    if (!file) return;
    setScanning(true);
    setStep('scanning');
    setOcrProgress(0);
    setError(null);
    try {
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      const ocrText = result.data.text.trim();

      if (!ocrText || ocrText.length < 3) {
        throw new Error('No readable text found in the image.');
      }

      const extractedMedicines = extractMedicinesFromOCR(ocrText);

      if (extractedMedicines.length === 0) {
        throw new Error('No medicines detected in the prescription. Please try manual entry.');
      }

      setMedicines(extractedMedicines);
      setStep('result');
    } catch (err) {
      setError(err.message || 'OCR failed. Please try again or enter manually.');
      setStep('error');
    } finally {
      setScanning(false);
      setOcrProgress(0);
    }
  };

  const handleRescan = () => {
    setFile(null);
    setPreviewUrl(null);
    setMedicines([]);
    setError(null);
    setOcrProgress(0);
    setStep('upload');
  };

  const handleMedicineChange = (index, field, value) => {
    setMedicines((prev) => prev.map((m, i) =>
      i === index ? { ...m, [field]: value } : m
    ));
  };

  const handleTimesOfDayChange = (index, value) => {
    const times = value.split(',').map((t) => t.trim()).filter(Boolean);
    setMedicines((prev) => prev.map((m, i) =>
      i === index ? { ...m, timesOfDay: times } : m
    ));
  };

  const handleActiveIngredientsChange = (index, value) => {
    const ingredients = value.split(',').map((i) => i.trim()).filter(Boolean);
    setMedicines((prev) => prev.map((m, i) =>
      i === index ? { ...m, activeIngredients: ingredients } : m
    ));
  };

  const handleConfirmAll = async () => {
    if (!selectedMemberId) {
      alert('Please select a family member from the dropdown before confirming medicines');
      return;
    }
    setScanning(true);
    try {
      const householdId = household?.id || household?.householdId;
      const memberId = selectedMemberId;

      for (const med of medicines) {
        const createResult = await medicineService.create({
          name: med.medicineName,
          brandName: med.brandName || null,
          strength: med.strength || null,
          dosageForm: med.dosageForm || null,
          activeIngredients: med.activeIngredients,
          frequency: med.frequency || null,
          timesOfDay: med.timesOfDay,
          duration: med.duration || null,
          instructions: med.instructions || null,
          memberId,
          householdId,
          source: 'ocr',
        });

        const medId = createResult.medicineId || createResult.id;

        await medicineService.confirm(medId, {
          medicineId: medId,
          userId: memberId,
          householdId,
          confirmedFields: {
            name: med.medicineName,
            strength: med.strength,
            dosageForm: med.dosageForm,
            frequency: med.frequency,
            timesOfDay: med.timesOfDay,
            duration: med.duration,
            instructions: med.instructions,
          },
        });
      }

      setScanning(false);
      navigate('/schedule');
    } catch (err) {
      setScanning(false);
      setError(`Failed to save medicines: ${err.message}`);
      setStep('error');
    }
  };

  const handleManualChange = (field, value) => {
    setManualMedicine((prev) => ({ ...prev, [field]: value }));
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualMedicine.medicineName.trim()) {
      alert('Medicine name is required');
      return;
    }
    if (!selectedMemberId) {
      alert('Please select a family member from the dropdown before adding medicine');
      return;
    }
    setManualLoading(true);
    try {
      const householdId = household?.id || household?.householdId;
      const memberId = selectedMemberId;

      const med = {
        medicineName: manualMedicine.medicineName,
        brandName: manualMedicine.brandName || '',
        strength: manualMedicine.strength || '',
        dosageForm: manualMedicine.dosageForm || '',
        activeIngredients: manualMedicine.activeIngredients
          ? manualMedicine.activeIngredients.split(',').map((i) => i.trim()).filter(Boolean)
          : [],
        frequency: manualMedicine.frequency || '',
        timesOfDay: manualMedicine.timesOfDay
          ? manualMedicine.timesOfDay.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
        duration: manualMedicine.duration || '',
        instructions: manualMedicine.instructions || '',
        source: 'manual',
      };

      const createResult = await medicineService.create({
        name: med.medicineName,
        brandName: med.brandName || null,
        strength: med.strength || null,
        dosageForm: med.dosageForm || null,
        activeIngredients: med.activeIngredients,
        frequency: med.frequency || null,
        timesOfDay: med.timesOfDay,
        duration: med.duration || null,
        instructions: med.instructions || null,
        memberId,
        householdId,
        source: 'manual',
      });

      const medId = createResult.medicineId || createResult.id;
      await medicineService.confirm(medId, {
        medicineId: medId,
        userId: memberId,
        householdId,
        confirmedFields: {
          name: med.medicineName,
          strength: med.strength,
          dosageForm: med.dosageForm,
          frequency: med.frequency,
          timesOfDay: med.timesOfDay,
          duration: med.duration,
          instructions: med.instructions,
        },
      });

      setManualLoading(false);
      navigate('/schedule');
    } catch (err) {
      setManualLoading(false);
      alert('Failed to save medicine: ' + err.message);
    }
  };

  const getFlagBadge = (flag) => {
    const config = { high: 'badge-high', medium: 'badge-medium', low: 'badge-low' };
    return config[flag] || 'badge-medium';
  };

  const needsReview = medicines.some((m) => m.needsHumanReview);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {step === 'upload' && (
        <div className="medical-card p-8 text-center">
          <div className="flex items-center justify-center gap-2 mb-6">
            <div className="w-12 h-12 bg-dawa-100 rounded-xl flex items-center justify-center text-dawa-600">
              <Upload className="w-6 h-6" />
            </div>
            <span className="text-sm font-medium text-gray-500 uppercase tracking-wider">Step 1 of 3</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Add Medicine</h2>
          <p className="text-gray-600 mb-8 max-w-lg mx-auto">
            Choose how you want to add a medicine
          </p>

          {/* Two Options: Scan or Manual */}
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Option 1: Scan */}
            <div className="p-8 bg-gray-50 border-2 border-dashed border-gray-300 rounded-2xl hover:border-dawa-200 hover:bg-white transition-all cursor-pointer group" onClick={() => document.getElementById('file-input').click()}>
              <input id="file-input" type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              <div className="w-16 h-16 bg-dawa-100 rounded-xl flex items-center justify-center mx-auto mb-4 text-dawa-600 group-hover:scale-110 transition-transform">
                <Camera className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-bold text-gray-900 mb-2">Scan Prescription</h4>
              <p className="text-sm text-gray-600 mb-4">
                Upload a photo of your medicine strip or prescription. Local OCR extracts each medicine.
              </p>
              {!file && (
                <button type="button" className="btn-primary w-full flex items-center justify-center gap-2">
                  <FileText className="w-4 h-4" /> Choose Photo
                </button>
              )}
              {file && (
                <div className="flex flex-col items-center gap-4 pt-4">
                  <img src={previewUrl} alt="Preview" className="max-w-xs max-h-64 rounded-lg shadow-lg border border-gray-200" />
                  <div className="flex gap-2">
                    <button type="button" onClick={(e) => { e.stopPropagation(); handleRescan(); }} className="text-sm text-gray-600 hover:text-red-600 flex items-center gap-1">
                      <RotateCcw className="w-4 h-4" /> Retake
                    </button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); handleScan(); }} className="btn-primary flex items-center gap-2">
                      <FileText className="w-4 h-4" /> Scan with Local OCR
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Option 2: Manual */}
            <div className="p-8 bg-white border-2 border-gray-200 rounded-2xl hover:border-dawa-200 hover:shadow-md transition-all cursor-pointer" onClick={() => setStep('manual')}>
              <div className="w-16 h-16 bg-dawa-100 rounded-xl flex items-center justify-center mx-auto mb-4 text-dawa-600">
                <Plus className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-bold text-gray-900 mb-2">Write Manually</h4>
              <p className="text-sm text-gray-600 mb-4">
                Type in medicine details yourself — name, strength, timing, and dosage.
              </p>
              <button type="button" className="btn-primary w-full flex items-center justify-center gap-2">
                <Plus className="w-4 h-4" /> Enter Medicine Details
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'scanning' && (
        <div className="medical-card p-12 text-center">
          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              <div className="w-20 h-20 rounded-full border-4 border-dawa-200 flex items-center justify-center">
                <svg className="w-10 h-10 text-dawa-600 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
            </div>
            <h3 className="text-xl font-bold text-gray-900">Analyzing prescription...</h3>
            <p className="text-gray-500 text-sm">Segmenting medicines with local OCR</p>
            <p className="text-gray-500 text-sm">{ocrProgress}% complete</p>
            <div className="w-full bg-gray-200 rounded-full h-2 mt-4">
              <div className="bg-dawa-600 h-2 rounded-full" style={{ width: `${ocrProgress}%` }}></div>
            </div>
          </div>
        </div>
      )}

      {step === 'result' && medicines.length > 0 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Extracted Medicines ({medicines.length})</h2>
              <p className="text-gray-600">Review each medicine below before scheduling</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${needsReview ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-green-100 text-green-700 border border-green-200'}`}>
              {needsReview ? '⚠ Review Required' : '✅ Ready to Schedule'}
            </span>
          </div>

          <div className="bg-gray-50 rounded-lg border border-gray-200 p-4 mb-6">
            <h4 className="text-xs font-medium text-gray-500 uppercase mb-2">Raw OCR Text</h4>
            <pre className="text-xs text-gray-600 font-mono break-all p-3 bg-white rounded border border-gray-100">{medicines.map((m) => m.ocrText).join('\n\n--- Next Medicine ---\n\n')}</pre>
          </div>

          <div className="space-y-4">
            {medicines.map((med, index) => (
              <div key={med.medicineId} className="medical-card p-5 border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-dawa-100 flex items-center justify-center text-dawa-600 font-bold">
                      {index + 1}
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">{med.medicineName || 'Unnamed Medicine'}</h3>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${getFlagBadge(med.flags.medicineName)}`}>
                    {(med.flags.medicineName || 'medium').charAt(0).toUpperCase() + (med.flags.medicineName || 'medium').slice(1)}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Medicine Name</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.medicineName}
                      onChange={(e) => handleMedicineChange(index, 'medicineName', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Strength</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.strength}
                      onChange={(e) => handleMedicineChange(index, 'strength', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Dosage Form</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.dosageForm}
                      onChange={(e) => handleMedicineChange(index, 'dosageForm', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Frequency</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.frequency}
                      onChange={(e) => handleMedicineChange(index, 'frequency', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Times of Day</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.timesOfDay.join(', ')}
                      onChange={(e) => handleTimesOfDayChange(index, e.target.value)}
                      placeholder="e.g., 08:00, 20:00"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Duration</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.duration}
                      onChange={(e) => handleMedicineChange(index, 'duration', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Instructions</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.instructions}
                      onChange={(e) => handleMedicineChange(index, 'instructions', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-medium text-gray-500 uppercase">Active Ingredients</label>
                    <input
                      type="text"
                      className="input-field text-sm"
                      value={med.activeIngredients.join(', ')}
                      onChange={(e) => handleActiveIngredientsChange(index, e.target.value)}
                      placeholder="Comma-separated"
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                  {Object.entries(med.confidenceScores).map(([key, value]) => (
                    <div key={key} className="bg-white p-2 rounded border border-gray-200">
                      <p className="text-xs font-medium text-gray-500 uppercase mb-1">{key.charAt(0).toUpperCase() + key.slice(1)}</p>
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-bold text-gray-900">{Math.round((value || 0) * 100)}%</span>
                        <span className={`text-xs ${getFlagBadge(med.flags?.[key])}`}>
                          {(med.flags?.[key] || 'medium').charAt(0).toUpperCase() + (med.flags?.[key] || 'medium').slice(1)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-xs text-amber-700 flex items-start gap-2">
              <span className="mt-0.5">⚠</span>
              <span>AI never guesses a dose. Fields marked <span className="font-medium">low confidence</span> need your confirmation before reminders are scheduled.</span>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-end">
            {members.length > 0 && (
              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-gray-700">Give medicine to:</label>
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="">Select member</option>
                  {members.map((m) => (
                    <option key={m.memberId || m.id} value={m.memberId || m.id}>
                      {m.name || 'Member'}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button onClick={handleRescan} className="btn-secondary flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Rescan
            </button>
            <button onClick={handleConfirmAll} disabled={scanning} className="btn-primary flex items-center gap-2 disabled:opacity-60">
              {scanning ? (
                <>Saving...</>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" /> Confirm All & Schedule
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {step === 'manual' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Enter Medicine Details</h2>
              <p className="text-gray-600">Enter medicine details from the strip or prescription</p>
            </div>
            <button type="button" onClick={() => { setStep('upload'); setManualMedicine({ medicineName: '', brandName: '', strength: '', dosageForm: '', activeIngredients: '', frequency: '', timesOfDay: '', duration: '', instructions: '' }); }} className="text-sm text-gray-600 hover:text-dawa-600 flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Back to upload
            </button>
          </div>

          {members.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Give medicine to:</label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="input-field text-sm w-full"
              >
                <option value="">Select member</option>
                {members.map((m) => (
                  <option key={m.memberId || m.id} value={m.memberId || m.id}>
                    {m.name || 'Member'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Medicine Name <span className="text-red-500">*</span></label>
                  <input type="text" className="input-field" value={manualMedicine.medicineName} onChange={(e) => handleManualChange('medicineName', e.target.value)} placeholder="e.g., Paracetamol" required />
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Brand Name</label>
                  <input type="text" className="input-field" value={manualMedicine.brandName} onChange={(e) => handleManualChange('brandName', e.target.value)} placeholder="e.g., Calpol" />
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Strength <span className="text-red-500">*</span></label>
                  <input type="text" className="input-field" value={manualMedicine.strength} onChange={(e) => handleManualChange('strength', e.target.value)} placeholder="e.g., 500 mg" required />
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Dosage Form</label>
                  <input type="text" className="input-field" value={manualMedicine.dosageForm} onChange={(e) => handleManualChange('dosageForm', e.target.value)} placeholder="e.g., Tablet, Syrup" />
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Active Ingredients</label>
                  <input type="text" className="input-field" value={manualMedicine.activeIngredients} onChange={(e) => handleManualChange('activeIngredients', e.target.value)} placeholder="e.g., Paracetamol, Caffeine" />
                  <p className="text-xs text-gray-500 mt-1">Comma-separated ingredients as printed</p>
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Frequency</label>
                  <input type="text" className="input-field" value={manualMedicine.frequency} onChange={(e) => handleManualChange('frequency', e.target.value)} placeholder="e.g., Twice daily" />
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Times of Day</label>
                  <input type="text" className="input-field" value={manualMedicine.timesOfDay} onChange={(e) => handleManualChange('timesOfDay', e.target.value)} placeholder="e.g., 08:00, 20:00" />
                  <p className="text-xs text-gray-500 mt-1">Comma-separated times</p>
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Duration</label>
                  <input type="text" className="input-field" value={manualMedicine.duration} onChange={(e) => handleManualChange('duration', e.target.value)} placeholder="e.g., 5 days" />
                </div>
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Instructions</label>
                  <input type="text" className="input-field" value={manualMedicine.instructions} onChange={(e) => handleManualChange('instructions', e.target.value)} placeholder="e.g., After food" />
                </div>
              </div>

              <div className="mt-8 flex gap-4 justify-end">
                <button type="button" onClick={() => { setManualMedicine({ medicineName: '', brandName: '', strength: '', dosageForm: '', activeIngredients: '', frequency: '', timesOfDay: '', duration: '', instructions: '' }); setStep('upload'); }} className="btn-secondary flex-1 flex items-center justify-center gap-2">
                  <RotateCcw className="w-4 h-4" /> Cancel
                </button>
                <button type="submit" disabled={manualLoading} className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-60">
                  {manualLoading ? <>Saving...</> : <>Save Medicine</>}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {step === 'error' && (
        <div className="text-center py-20">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-6" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Extraction Failed</h2>
          <p className="text-gray-600 mb-6 max-w-md mx-auto">{error}</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button onClick={() => { setError(null); setStep('upload'); setMedicines([]); }} className="btn-secondary px-6 py-3"><RotateCcw className="w-4 h-4" /> Try Again</button>
            <button onClick={() => { setError(null); setStep('manual'); setMedicines([]); }} className="btn-primary px-6 py-3"><Plus className="w-4 h-4" /> Enter Manually</button>
          </div>
        </div>
      )}
    </div>
  );
}
