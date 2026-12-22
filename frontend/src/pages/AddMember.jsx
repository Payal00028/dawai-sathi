import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { User, Phone, Calendar, Globe, Volume2, ArrowLeft, Plus } from 'lucide-react';
import { MEMBER_ROLES, LANGUAGE_OPTIONS } from '../config';
import { memberService } from '../services/memberService';

export default function AddMember() {
  const { household } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    role: 'adult',
    language: 'en',
    elderMode: false,
    phone: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.age || parseInt(formData.age) < 1 || parseInt(formData.age) > 120) {
      newErrors.age = 'Valid age required';
    }
    if (!formData.phone.trim()) newErrors.phone = 'Phone number required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      const created = await memberService.create({
        name: formData.name,
        age: parseInt(formData.age),
        role: formData.role,
        language: formData.language,
        phone: formData.phone,
        elderMode: formData.elderMode,
        householdId: household?.id || 'household-demo-1',
      });
      // Store the new member ID so medicines get associated with this member
      if (created && (created.medicineId || created.id || created.memberId)) {
        localStorage.setItem(
          'dawai_selected_member',
          created.medicineId || created.id || created.memberId
        );
      }
      navigate('/upload');
    } catch (err) {
      setError(err.message || 'Failed to add member. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-2 mb-8">
        <Link to="/family" className="p-2 text-gray-500 hover:text-gray-700">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-3xl font-bold text-gray-900">Add Family Member</h1>
      </div>

      <div className="medical-card p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Full Name</label>
              <input
                type="text"
                className={`input-field ${errors.name ? 'border-red-500 focus:ring-red-500' : ''}`}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Aarav Sharma"
              />
              {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Age</label>
              <input
                type="number"
                className={`input-field ${errors.age ? 'border-red-500 focus:ring-red-500' : ''}`}
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                placeholder="Age"
                min="1"
                max="120"
              />
              {errors.age && <p className="text-xs text-red-600">{errors.age}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">Role</label>
            <div className="grid grid-cols-3 gap-3">
              {MEMBER_ROLES.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, role: role.value })}
                  className={`p-4 rounded-lg border flex flex-col items-center gap-2 transition-all ${
                    formData.role === role.value
                      ? 'bg-dawa-50 border-dawa-200 text-dawa-600'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-dawa-200'
                  }`}
                >
                  <span className="text-xl">{role.icon}</span>
                  <span className="text-sm font-medium">{role.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Preferred Language</label>
              <select
                className="input-field"
                value={formData.language}
                onChange={(e) => setFormData({ ...formData, language: e.target.value })}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.flag} {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="tel"
                  className="input-field pl-10"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>
              {errors.phone && <p className="text-xs text-red-600">{errors.phone}</p>}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 mb-4">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="elderMode"
              checked={formData.elderMode}
              onChange={(e) => setFormData({ ...formData, elderMode: e.target.checked })}
              className="w-4 h-4 text-dawa-600 border-gray-300 rounded focus:ring-dawa-500 focus:ring-2"
            />
            <label htmlFor="elderMode" className="text-sm font-medium text-gray-700">
              Enable Elder Mode (large text + read-aloud)
            </label>
            {formData.elderMode && (
              <span className="ml-2 text-xs text-dawa-600 bg-dawa-100 px-2 py-1 rounded">
                Polly enabled
              </span>
            )}
          </div>

          <div className="pt-6 flex justify-end">
            <Link to="/family" className="mr-4 text-sm text-gray-600 hover:text-gray-900">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary disabled:opacity-60 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add Member
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="mt-8 p-6 bg-gray-50 rounded-xl border border-gray-200">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">What happens next?</h3>
        <div className="space-y-3 text-sm text-gray-600">
          <div className="flex items-start gap-3">
            <span className="text-dawa-600">1</span>
            <span>Member profile created and added to household</span>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-dawa-600">2</span>
            <span>Scan medicine strips or prescriptions using the <strong>Scan Prescription</strong> button</span>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-dawa-600">3</span>
            <span>Confirm extracted details — AI never guesses a dose</span>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-dawa-600">4</span>
            <span>Reminders scheduled automatically via email</span>
          </div>
        </div>
      </div>
    </div>
  );
}
