import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Camera, FileText, ShieldCheck, AlertTriangle, Info, RotateCcw, Plus, CheckCircle, ArrowRight, Loader2, Save, ArrowLeft, Scanner } from 'lucide-react';
import { medicineService } from '../services/medicineService';
import { memberService } from '../services/memberService';
import { useAuth } from '../contexts/AuthContext';

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r & 0x3 : r & 0x8;
    return v.toString(16);
  });
}

// ---------- Image preprocessing helpers ----------
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}

async function preprocessImageClient(file, options) {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  let { width, height } = img;

  if (options.autoRotate && width < height) {
    canvas.width = height;
    canvas.width = height;
    canvas.height = width;
    ctx.translate(height, width);
    ctx.rotate(Math.PI / 2);
  } else {
    canvas.width = width;
    canvas.height = height;
  }

  if (options.enhanceContrast) {
    ctx.filter = 'contrast(1.2) saturate(1.1)';
  }
  if (options.sharpen) {
    ctx.filter += ' contrast(1.1)';
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  ctx.filter = 'none';

  const blob = await canvasToBlob(canvas);
  return blob;
}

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
  const [ocrText, setOcrText] = useState('');
  const [preprocessingOptions, setPreprocessingOptions] = useState({
    autoRotate: true,
    enhanceContrast: true,
    sharpen: false,
  });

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
    if (selectedFile.size > 10 * 1024 * 1024) {
      alert('File too large. Please use an image under 10MB.');
      return;
    }
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
    setError(null);
    setOcrProgress(0);
    setOcrText('');
    setMedicines([]);
  };

  const handleScan = async () => {
    if (!file) return;
    setScanning(true);
    setStep('scanning');
    setOcrProgress(0);
    setError(null);
    try {
      let processedFile = file;
      if (preprocessingOptions.autoRotate || preprocessingOptions.enhanceContrast || preprocessingOptions.sharpen) {
        setOcrProgress(15);
        const processedBlob = await preprocessImageClient(file, preprocessingOptions);
        processedFile = new File([processedBlob], file.name, { type: 'image/jpeg' });
      }

      const imageBase64 = await fileToBase64(processedFile);
      const result = await medicineService.extract(imageBase64, {
        memberId: selectedMemberId,
        householdId,
      });

      const extractedMedicines = result.medicines || [];
      const ocrTextResult = result.ocrText || '';

      setOcrText(ocrTextResult);
      setOcrProgress(100);

      if (extractedMedicines.length === 0) {
        throw new Error('No medicines detected in the image. Please try again or enter manually.');
      }

      setMedicines(extractedMedicines);
      setStep('result');
    } catch (err) {
      setError(err.message || 'Scan failed. Please try again or enter manually.');
      setStep('error');
    } finally {
      setScanning(false);
    }
  };

  const handleRescan = () => {
    setFile(null);
    setPreviewUrl(null);
    setMedicines([]);
    setError(null);
    setOcrProgress(0);
    setOcrText('');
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

  const handlePreprocessingChange = (field, value) => {
    setPreprocessingOptions((prev) => ({ ...prev, [field]: value }));
  };

  const getFlagBadge = (flag) => {
    const config = { high: 'badge-high', medium: 'badge-medium', low: 'badge-low' };
    return config[flag] || 'badge-medium';
  };

  const needsReview = medicines.some((m) => m.needsHumanReview);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {step === 'upload' && (
        <div className="medical-card p-8">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-12 h-12 bg-dawa-600 rounded-xl flex items-center justify-center text-white font-bold text-2xl">
              DS
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Prescription Scanner</h1>
              <p className="text-gray-600 mt-2">AI-powered medicine extraction from prescriptions</p>
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-medium text-gray-700 mb-3">Image Preprocessing</h3>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={preprocessingOptions.autoRotate}
                  onChange={(e) => setPreprocessingOptions((p) => ({ ...p, autoRotate: e.target.checked }))}
                  className="w-4 h-4 text-dawa-600 rounded"
                />
                Auto-rotate
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={preprocessingOptions.enhanceContrast}
                  onChange={(e) => setPreprocessingOptions((p) => ({ ...p, enhanceContrast: e.target.checked }))}
                  className="w-4 h-4 text-dawa-600 rounded"
                />
                Enhance Contrast
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={preprocessingOptions.sharpen}
                  onChange={(e) => setPreprocessingOptions((p) => ({ ...p, sharpen: e.target.checked }))}
                  className="w-4 h-4 text-dawa-600 rounded"
                />
                Sharpen Image
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Preprocessing improves OCR accuracy for rotated, blurry, or low-light images.
            </p>
          </div>

          <div className="relative group" onClick={() => document.getElementById('file-input').click()}>
            <input id="file-input" type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            <div className={`border-2 border-dashed rounded-2xl p-12 transition-all duration-200 ${file ? 'border-dawa-200 bg-dawa-50' : 'border-gray-300 bg-white hover:border-dawa-300'}`}>
              {!file && (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
                    <Camera className="w-8 h-8" />
                  </div>
                  <p className="text-sm font-medium text-gray-900">Choose photo</p>
                  <p className="text-xs text-gray-500">JPG, PNG (max 10MB)</p>
                </div>
              )}
              {file && (
                <div className="flex flex-col items-center gap-4">
                  <img src={previewUrl} alt="Preview" className="max-w-xs max-h-64 rounded-lg shadow-lg border border-gray-200" />
                  <div className="flex gap-2">
                    <button type="button" onClick={(e) => { e.stopPropagation(); handleRescan(); }} className="text-sm text-gray-600 hover:text-red-600 flex items-center gap-1">
                      <RotateCcw className="w-4 h-4" /> Retake
                    </button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); handleScan(); }} className="btn-primary flex items-center gap-2">
                      <Scanner className="w-4 h-4" /> Scan with AI
                    </button>
                  </div>
                </div>
              )}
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
            <p className="text-gray-600 text-sm">AI is reading your prescription</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Extracted Medicines ({medicines.length})</h1>
              <p className="text-gray-600 mb-8 max-w-lg mx-auto">Review each medicine before scheduling</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${needsReview ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-green-100 text-green-700 border border-green-200'}`}>
              {needsReview ? '⚠ Review Required' : '✅ Ready to Schedule'}
            </span>
          </div>

          {ocrText && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
              <h4 className="text-xs font-medium text-gray-500 uppercase mb-2">Raw AI Extracted Text</h4>
              <pre className="text-xs text-gray-600 font-mono break-all p-3 bg-white rounded border border-gray-100">{ocrText}</pre>
            </div>
          )}

          <div className="space-y-4">
            {medicines.map((med, index) => (
              <div key={med.medicineId} className="medical-card p-5 border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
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
                  <div className="space-y-2 md:col-span-2">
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
                    <div key={key} className="p-2 rounded border border-gray-200">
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

      {step === 'error' && (
        <div className="text-center py-20">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Extraction Failed</h2>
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

function StatPill({ label, value, color }) {
  return (
    <div className={`p-3 rounded-xl ${color} flex items-center justify-between`}>
      <span className="text-xs font-medium text-gray-500 uppercase">{label}</span>
      <span className="text-sm font-bold text-gray-900">{value}</span>
    </div>
  );
}