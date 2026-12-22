import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, Shield, Bell, Phone, RotateCcw, Trash2, Save, LogOut } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../config';
import { resetService } from '../services/resetService';
import { useNavigate } from 'react-router-dom';

export default function Settings() {
  const { user, household, updateHousehold, logout, apiAvailable } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [householdSettings, setHouseholdSettings] = useState({
    language: household?.settings?.language || 'en',
    timezone: household?.settings?.timezone || 'Asia/Kolkata',
    elderModeDefault: household?.settings?.elderModeDefault ?? true,
    remindersEnabled: true,
    smsEnabled: false,
    emailEnabled: true,
  });

  const defaultSettings = {
    language: 'en',
    timezone: 'Asia/Kolkata',
    elderModeDefault: true,
    remindersEnabled: true,
    smsEnabled: false,
    emailEnabled: true,
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      updateHousehold({ settings: householdSettings });
    }, 800);
  };

  const handleResetAll = async () => {
    if (
      !window.confirm(
        'Are you sure you want to reset all data? This will clear family members, medicines, doses, alerts, household settings, and selected member. This cannot be undone.'
      )
    ) {
      return;
    }

    setSaving(true);
    try {
      if (apiAvailable && household?.id) {
        // Clear backend (DynamoDB) data via API
        await resetService.resetAll(household.id);
      }

      // Reset household settings to defaults (updates React state + localStorage)
      setHouseholdSettings(defaultSettings);
      updateHousehold({ settings: defaultSettings });

      // Clear all other stored data (demo mode fallback + cached data)
      localStorage.removeItem('dawai_family_members');
      localStorage.removeItem('dawai_selected_member');
    } catch (err) {
      console.error('Reset failed:', err);
      window.alert('Reset failed: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold text-gray-900">Settings</h1>

      {/* Account Settings */}
      <div className="medical-card p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
          <User className="w-5 h-5 text-dawa-600" />
          Account
        </h2>
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={user?.name || ''}
              readOnly
            />
            <p className="text-xs text-gray-500 mt-1">Name cannot be changed from settings</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
            <input
              type="email"
              className="input-field"
              value={user?.email || ''}
              readOnly
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-700">Member Since</p>
              <p className="text-sm text-gray-500">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Today'}</p>
            </div>
            <button className="text-dawa-600 text-sm font-medium hover:underline">
              Change Password
            </button>
          </div>
        </div>
      </div>

      {/* Household Settings */}
      <div className="medical-card p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
          <Shield className="w-5 h-5 text-dawa-600" />
          Household: {household?.name || 'My Family'}
        </h2>
        <form onSubmit={handleSave} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Default Language</label>
              <select
                className="input-field"
                value={householdSettings.language}
                onChange={(e) => setHouseholdSettings({ ...householdSettings, language: e.target.value })}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.flag} {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Timezone</label>
              <select
                className="input-field"
                value={householdSettings.timezone}
                onChange={(e) => setHouseholdSettings({ ...householdSettings, timezone: e.target.value })}
              >
                <option value="Asia/Kolkata">India Standard Time (IST)</option>
                <option value="Asia/Dubai">Gulf Standard Time (GST)</option>
                <option value="America/New_York">Eastern Time (US)</option>
                <option value="Europe/London">Greenwich Mean Time (GMT)</option>
              </select>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-3">Default Elder Mode</label>
              <label className="flex items-center gap-3 cursor-pointer block">
                <input
                  type="checkbox"
                  checked={householdSettings.elderModeDefault}
                  onChange={(e) => setHouseholdSettings({ ...householdSettings, elderModeDefault: e.target.checked })}
                  className="w-4 h-4 text-dawa-600 border-gray-300 rounded focus:ring-dawa-500"
                />
                <span className="text-sm text-gray-700">Enable large text and read-aloud by default for elders</span>
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary disabled:opacity-60 flex items-center gap-2 w-auto"
            >
              {saving ? (
                <>
                  <svg className="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Notification Settings */}
      <div className="medical-card p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
          <Bell className="w-5 h-5 text-dawa-600" />
          Notifications
        </h2>
        <div className="space-y-4">
          <label className="flex items-center justify-between cursor-pointer block">
            <span className="text-sm text-gray-700">Email Reminders</span>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={householdSettings.emailEnabled}
                onChange={(e) => setHouseholdSettings({ ...householdSettings, emailEnabled: e.target.checked })}
                className="w-4 h-4 text-dawa-600 border-gray-300 rounded focus:ring-dawa-500"
              />
              <span className="text-sm text-gray-600">Enabled</span>
            </label>
          </label>
          <label className="flex items-center justify-between cursor-pointer block">
            <span className="text-sm text-gray-700">SMS Reminders (Mock)</span>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={householdSettings.smsEnabled}
                onChange={(e) => setHouseholdSettings({ ...householdSettings, smsEnabled: e.target.checked })}
                className="w-4 h-4 text-dawa-600 border-gray-300 rounded focus:ring-dawa-500"
                disabled
              />
              <span className={`text-sm ${householdSettings.smsEnabled ? 'text-gray-600' : 'text-gray-400'}`}>
                {householdSettings.smsEnabled ? 'Enabled' : 'Coming Soon'}
              </span>
            </label>
          </label>
          <label className="flex items-center justify-between cursor-pointer block">
            <span className="text-sm text-gray-700">Missed-Dose Escalation</span>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={householdSettings.remindersEnabled}
                onChange={(e) => setHouseholdSettings({ ...householdSettings, remindersEnabled: e.target.checked })}
                className="w-4 h-4 text-dawa-600 border-gray-300 rounded focus:ring-dawa-500"
              />
              <span className="text-sm text-gray-600">Notify caregiver if dose missed</span>
            </label>
          </label>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="medical-card p-6 border-red-100 bg-red-50/50">
        <h2 className="text-lg font-bold text-red-900 mb-6 flex items-center gap-2">
          <LogOut className="w-5 h-5 text-red-600" />
          Danger Zone
        </h2>
        <div className="space-y-4">
          <button
            onClick={handleResetAll}
            disabled={saving}
            className="w-full py-3 px-6 rounded-lg border border-red-200 text-red-700 font-medium hover:bg-red-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
            {saving ? 'Resetting...' : 'Reset All Data'}
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full py-3 px-6 rounded-lg border border-red-200 text-red-700 font-medium hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
