import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShieldCheck, Pill, Save, ArrowLeft, CheckCircle } from 'lucide-react';
import { medicineService } from '../services/medicineService';
import { useAuth } from '../contexts/AuthContext';

export default function ConfirmMedicine() {
  const { medicineId } = useParams();
  const { user, household } = useAuth();
  const [step, setStep] = useState('review');
  const [medicine, setMedicine] = useState(null);
  const [formValues, setFormValues] = useState({
    strength: '',
    timesOfDay: [],
    frequency: '',
    instructions: '',
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    const loadMedicine = async () => {
      if (!medicineId) return;
      try {
        const result = await medicineService.get(medicineId);
        if (mounted && result && result.medicineId) {
          setMedicine({
            medicineId: result.medicineId,
            medicineName: result.medicineName || result.name || '',
            brandName: result.brandName || '',
            strength: result.strength || '',
            dosageForm: result.dosageForm || '',
            activeIngredients: result.activeIngredients || [],
            frequency: result.frequency || '',
            timesOfDay: result.timesOfDay || [],
            duration: result.duration || '',
            instructions: result.instructions || '',
            flags: result.fieldFlags || {},
            confidenceScores: result.confidenceScores || {},
            source: result.source || 'ocr',
          });
          setFormValues({
            strength: result.strength || '',
            timesOfDay: result.timesOfDay || [],
            frequency: result.frequency || '',
            instructions: result.instructions || '',
          });
        }
      } catch (err) {
        // Medicine not found or API error
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadMedicine();
    return () => { mounted = false; };
  }, [medicineId]);

  const handleConfirm = async () => {
    try {
      await medicineService.confirm(medicineId, {
        medicineId,
        userId: user?.id || 'caregiver',
        householdId: household?.id || household?.householdId,
        confirmedFields: {
          strength: formValues.strength,
          timesOfDay: formValues.timesOfDay,
          frequency: formValues.frequency,
          instructions: formValues.instructions,
        },
      });
      setStep('success');
    } catch (err) {
      setStep('review');
    }
    setTimeout(() => {
      navigate('/schedule');
    }, 1500);
  };

  const getFlag = (key) => medicine?.flags?.[key] || 'medium';
  const isManualEntry = medicine?.source === 'manual';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {step === 'review' && (
        <div>
          <div className="flex items-center gap-2 mb-8">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-1 rounded-lg hover:bg-gray-100"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5 text-gray-500 hover:text-gray-700" />
            </button>
            <h1 className="text-3xl font-bold text-gray-900">Confirm Medicine</h1>
          </div>

          <div className="medical-card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-dawa-100 rounded-xl flex items-center justify-center text-dawa-600">
                <Pill className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">{medicine?.medicineName}</h2>
                <p className="text-sm text-gray-500">{medicine?.brandName} • {formValues.strength}</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-6">
              Please review the extracted details below. Fields marked with{' '}
              <span className="text-orange-600 font-medium">low</span> confidence need your confirmation.
            </p>

            <div className="space-y-4">
              <ConfirmField
                label="Medicine Name"
                value={medicine?.medicineName || ''}
                flag={getFlag('medicineName')}
                editable={false}
              />
              <ConfirmField
                label="Brand Name"
                value={medicine?.brandName || ''}
                flag={getFlag('medicineName')}
                editable={false}
              />
              <ConfirmField
                label="Strength"
                value={formValues.strength}
                flag={getFlag('strength')}
                editable={true}
                onChange={(v) => setFormValues({ ...formValues, strength: v })}
              />
              <ConfirmField
                label="Dosage Form"
                value={medicine?.dosageForm || ''}
                flag={getFlag('medicineName')}
                editable={false}
              />
              <ConfirmField
                label="Active Ingredients"
                value={(medicine?.activeIngredients || []).join(', ') || ''}
                flag={getFlag('activeIngredients')}
                editable={false}
              />
              <ConfirmField
                label="Frequency"
                value={formValues.frequency}
                flag={getFlag('frequency')}
                editable={true}
                onChange={(v) => setFormValues({ ...formValues, frequency: v })}
              />
              <ConfirmField
                label="Times of Day"
                value={formValues.timesOfDay.join(', ')}
                flag={getFlag('timesOfDay')}
                editable={true}
                onChange={(v) =>
                  setFormValues({
                    ...formValues,
                    timesOfDay: v.split(',').map((s) => s.trim()).filter(Boolean),
                  })}
                />
                <ConfirmField
                  label="Duration"
                  value={medicine?.duration || ''}
                  flag={getFlag('duration')}
                  editable={false}
                />
                <ConfirmField
                  label="Instructions"
                  value={formValues.instructions}
                  flag={getFlag('medicineName')}
                  editable={true}
                  onChange={(v) => setFormValues({ ...formValues, instructions: v })}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-end">
              <button
                onClick={() => navigate('/upload')}
                className="btn-secondary flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                onClick={handleConfirm}
                className="btn-primary flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Confirm & Schedule Reminders
              </button>
            </div>

            <div className="mt-6 p-4 bg-blue-50 border border-blue-100 rounded-lg">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-600 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-blue-800">
                    Safety Confirmation
                  </p>
                  <p className="text-xs text-blue-700 mt-1">
                    By confirming, you verify that these details match the medicine strip. Dawai Saathi will schedule reminders based on your input. Always consult a pharmacist before combining medicines.
                  </p>
                </div>
              </div>
            </div>
          </div>
      )}

      {step === 'success' && (
        <div className="medical-card p-12 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 text-green-600">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Confirmed! ✅</h2>
          <p className="text-gray-600 mb-6">
            {medicine?.medicineName} has been added to the schedule.
          </p>
          <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-xs font-medium text-gray-500 uppercase">
                Reminders
              </p>
              <p className="text-sm font-medium text-gray-900">
                {formValues.timesOfDay.length} daily dose{formValues.timesOfDay.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-xs font-medium text-gray-500 uppercase">Channel</p>
              <p className="text-sm font-medium text-gray-900">Email / Mock SMS</p>
            </div>
          </div>
          <button onClick={() => navigate('/schedule')} className="btn-primary w-full">
            View Schedule
          </button>
        </div>
      )}
    </div>
  );
}

function ConfirmField({ label, value, flag, editable, onChange }) {
  const badgeConfig = {
    high: 'badge-high',
    medium: 'badge-medium',
    low: 'badge-low',
  };
  const flagKey = flag || 'medium';

  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-gray-700 w-24">{label}</span>
        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold ${badgeConfig[flagKey]}`}>
          {flagKey.charAt(0).toUpperCase() + flagKey.slice(1)}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        {editable && onChange ? (
          <input
            type="text"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-dawa-500 outline-none bg-gray-50"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <span className="text-sm text-gray-900 truncate max-w-xs">{value}</span>
        )}
      </div>
    </div>
  );
}
