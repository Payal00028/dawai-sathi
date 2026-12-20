import { useState, useEffect, useRef } from 'react';
import { Volume2, Phone, Sun, Moon, Clock, Pill, AlertCircle } from 'lucide-react';
import { pollyService } from '../services/alertService';
import { doseService } from '../services/doseService';
import { useAuth } from '../contexts/AuthContext';

const LABELS = {
  en: {
    title: 'Elder Mode',
    subtitle: 'Large text • Read aloud • Simple interface',
    todayMedicines: "Today's Medicines",
    dosesToday: 'doses today',
    readAloudHi: 'सुनें दवाइयां (हिन्दी)',
    readAloudEn: 'Read Aloud (English)',
    callCaregiverHi: 'देखभाल करने वाले को कॉल करें',
    callCaregiverEn: 'Call Caregiver',
    poweredByPolly: 'Powered by Amazon Polly',
    pollyDesc: 'Neural voice reads the schedule aloud. Hindi: Aditi • English: Joanna',
    highContrast: 'High Contrast',
    increaseText: 'Increase Text Size',
    switchLanguage: 'Switch Language',
  },
  hi: {
    title: 'बुजुर्ग मोड',
    subtitle: 'बड़े अक्षर • पढ़कर सुनाएं • सरल इंटरफेस',
    todayMedicines: "आज की दवाइयां",
    dosesToday: 'आज की खुराकें',
    readAloudHi: 'सुनें दवाइयां (हिन्दी)',
    readAloudEn: 'Read Aloud (English)',
    callCaregiverHi: 'देखभाल करने वाले को कॉल करें',
    callCaregiverEn: 'Call Caregiver',
    poweredByPolly: 'Amazon Polly द्वारा संचालित',
    pollyDesc: 'न्यूरल वॉइस अलाउड करता है। हिन्दी: अदिति • अंग्रेजी: जोआना',
    highContrast: 'उच्च कंट्रास्ट',
    increaseText: 'टेक्स्ट आकार बढ़ाएं',
    switchLanguage: 'भाषा बदलें',
  },
};

export default function ElderMode() {
  const { user, household } = useAuth();
  const [language, setLanguage] = useState('hi');
  const [isPlaying, setIsPlaying] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [fontSize, setFontSize] = useState('normal');
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const audioRef = useRef(null);

  const householdId = household?.id || household?.householdId;
  const memberId = user?.id;

  useEffect(() => {
    let mounted = true;
    const loadSchedule = async () => {
      if (!memberId || !householdId) return;
      setLoading(true);
      try {
        const today = new Date().toISOString().split('T')[0];
        const startOfDay = new Date(`${today}T00:00:00Z`).toISOString();
        const endOfDay = new Date(`${today}T23:59:59Z`).toISOString();
        const result = await doseService.list({ memberId, householdId });
        if (mounted && result && Array.isArray(result.items)) {
          const doses = result.items
            .filter((d) => d.scheduledTime >= startOfDay && d.scheduledTime <= endOfDay)
            .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
          setSchedule(
            doses.map((d, index) => ({
              id: d.doseId || d.id,
              time: new Date(d.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              medicine: d.medicineName || d.name || 'Medicine',
              type: d.dosageForm || 'tablet',
            }))
          );
        }
      } catch (err) {
        setError(err.message || 'Failed to load schedule');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadSchedule();
    return () => { mounted = false; };
  }, [memberId, householdId, language]);

  const handlePlay = async () => {
    if (schedule.length === 0) return;
    setIsPlaying(true);
    try {
      const scheduleText =
        language === 'hi'
          ? schedule
              .map((d) => `अब अपनी दवा ${d.medicine} लेने का समय है, ${d.time} पर।`)
              .join(' ') 
          : schedule
              .map((d) => `It is time to take your medicine ${d.medicine} at ${d.time}.`)
              .join(' ');

      const result = await pollyService.readAloud(scheduleText, language);

      if (result && result.audioDataUrl) {
        const audio = new Audio(result.audioDataUrl);
        audio.play().catch((err) => {
          console.error('Audio play error:', err);
          setError('Browser blocked audio playback. Please click the button again.');
        });
      } else {
        setError('No audio data returned from Polly.');
      }
    } catch (err) {
      setError(err.message || 'Failed to play audio');
    } finally {
      setIsPlaying(false);
    }
  };

  const t = LABELS[language];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading schedule...</p>
        </div>
      </div>
    );
  }

  if (error && schedule.length === 0) {
    return (
      <div className="max-w-md mx-auto py-12 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to load schedule</h2>
        <p className="text-gray-600 mb-6">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="btn-primary px-6 py-3"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-gray-50 p-6 transition-colors duration-300 ${
        highContrast ? 'bg-black text-white' : ''
      }`}
    >
      <div className="max-w-2xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-8">
          <div>
            <h1 className={`text-3xl font-bold mb-1 ${highContrast ? 'text-white' : 'text-gray-900'}`}>
              {t.title}
            </h1>
            <p className={`text-sm ${highContrast ? 'text-gray-300' : 'text-gray-600'}`}>
              {t.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setHighContrast(!highContrast)}
              className={`p-3 rounded-lg transition-colors ${
                highContrast
                  ? 'bg-white text-black border-2 border-yellow-400'
                  : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
              }`}
              title={t.highContrast}
            >
              <Sun className="w-5 h-5" />
            </button>
            <button
              onClick={() => setFontSize(fontSize === 'normal' ? 'large' : fontSize === 'large' ? 'larger' : 'normal')}
              className="p-3 rounded-lg bg-white text-gray-600 border border-gray-300 hover:bg-gray-50"
              title={t.increaseText}
            >
              <span className="text-lg">A</span>
            </button>
            <button
              onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')}
              className="p-3 rounded-lg bg-white text-gray-600 border border-gray-300 hover:bg-gray-50"
              title={t.switchLanguage}
            >
              {language === 'hi' ? '🇬🇧 EN' : '🇮🇳 HI'}
            </button>
          </div>
        </div>

        <div
          className={`rounded-2xl p-6 shadow-lg border transition-all duration-300 ${
            highContrast ? 'bg-black border-yellow-400' : 'bg-white border-gray-200 shadow-2xl'
          }`}
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className={`text-xl font-bold mb-1 ${highContrast ? 'text-white' : 'text-gray-900'}`}>
                {t.todayMedicines}
              </h2>
              <p className={`text-sm ${highContrast ? 'text-gray-300' : 'text-gray-600'}`}>
                {new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>
            <div className="text-right">
              <div className={`text-2xl font-bold ${highContrast ? 'text-yellow-400' : 'text-dawa-600'}`}>
                {schedule.length}
              </div>
              <p className="text-xs font-medium uppercase tracking-wider">
                {highContrast ? 'text-yellow-400' : 'text-gray-500'} {t.dosesToday}
              </p>
            </div>
          </div>

          {schedule.length === 0 && (
            <div className="text-center py-12">
              <Clock className="w-16 h-16 text-gray-300 mx-auto mb-6" />
              <p className="text-gray-600">No doses scheduled for today</p>
            </div>
          )}

          {schedule.length > 0 && (
            <div className="space-y-3">
              {schedule.map((item, index) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${
                    highContrast
                      ? 'bg-gray-900 border-gray-600'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div
                    className={`w-14 h-14 rounded-xl flex items-center justify-center text-xl font-bold shadow-md ${
                      highContrast ? 'bg-yellow-900 text-white border border-yellow-400' : 'bg-white text-dawa-600 border border-dawa-100 shadow-sm'
                    }`}
                  >
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-semibold ${highContrast ? 'text-yellow-300' : 'text-gray-900'}`}>
                        {item.time}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        highContrast ? 'bg-gray-700 text-gray-200' : 'bg-green-100 text-green-700'
                      }`}>
                        {item.type}
                      </span>
                    </div>
                    <div className={`mt-1 text-lg font-medium ${highContrast ? 'text-white' : 'text-gray-800'}`}>
                      {item.medicine}
                    </div>
                  </div>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    highContrast ? 'bg-gray-800 text-white border border-gray-600' : 'bg-green-100 text-green-600 border border-green-200'
                  }`}>
                    <span className="text-xs">✓</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 flex gap-4">
            <button
              onClick={handlePlay}
              disabled={isPlaying || schedule.length === 0}
              className={`flex-1 flex items-center justify-center gap-3 px-8 py-4 rounded-xl text-xl font-bold transition-all duration-200 ${
                isPlaying
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : highContrast
                  ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                  : 'bg-dawa-600 text-white hover:bg-dawa-700 shadow-lg'
              }`}
            >
              {isPlaying ? (
                <>
                  <Volume2 className="w-6 h-6 animate-pulse" />
                  <span>Playing...</span>
                </>
              ) : language === 'hi' ? (
                <>
                  <Volume2 className="w-6 h-6" />
                  <span>{t.readAloudHi}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-6 h-6" />
                  <span>{t.readAloudEn}</span>
                </>
              )}
            </button>
            <button
              onClick={() => {}}
              className={`flex-1 flex items-center justify-center gap-3 px-8 py-4 rounded-xl text-xl font-bold transition-all duration-200 ${
                highContrast
                  ? 'bg-gray-800 text-white border-2 border-yellow-400 hover:bg-gray-700'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              <Phone className="w-6 h-6" />
              {language === 'hi' ? t.callCaregiverHi : t.callCaregiverEn}
            </button>
          </div>
        </div>

        <div className="mt-6 p-4 rounded-xl border border-gray-200 bg-gray-50">
          <div className="flex items-center gap-3">
            <Volume2 className="w-5 h-5 text-dawa-600" />
            <div>
              <h3 className="font-semibold text-gray-900 text-sm">{t.poweredByPolly}</h3>
              <p className="text-xs text-gray-500 mt-1">{t.pollyDesc}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


