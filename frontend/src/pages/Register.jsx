import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Mail, Lock, Phone, User, Users, ArrowRight, CheckCircle, Loader2, Stethoscope, Building2, Shield, Briefcase, Calendar, Send, FileText } from 'lucide-react';

const STEPS_FAMILY = [
  { label: 'Account', key: 'account' },
  { label: 'Family Profile', key: 'family' },
  { label: 'Add Members', key: 'members' },
  { label: 'Verify', key: 'verify' },
  { label: 'Done', key: 'done' },
];

const STEPS_HEALTHCARE = [
  { label: 'Account', key: 'account' },
  { label: 'Professional Details', key: 'professional' },
  { label: 'Verification', key: 'verify' },
  { label: 'Done', key: 'done' },
];

export default function Register() {
  const [stepIndex, setStepIndex] = useState(0);
  const [userType, setUserType] = useState('household');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  const { register } = useAuth();
  const navigate = useNavigate();

  // Form state - Family
  const [familyForm, setFamilyForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    familyName: '',
    members: [{ name: '', age: '', role: 'adult', relationship: 'self' }],
    emailVerified: false,
    verificationCode: '',
  });

  // Form state - Healthcare
  const [healthForm, setHealthForm] = useState({
    role: 'doctor',
    fullName: '',
    workEmail: '',
    phone: '',
    hospitalName: '',
    department: '',
    professionalRegNo: '',
    verificationDocs: '',
    password: '',
    confirmPassword: '',
    emailVerified: false,
    verificationCode: '',
  });

  const steps = userType === 'household' ? STEPS_FAMILY : STEPS_HEALTHCARE;
  const currentStep = steps[stepIndex];

  // Pre-select from URL
  useEffect(() => {
    const type = searchParams.get('type');
    if (type && ['household', 'doctor', 'nurse'].includes(type)) {
      setUserType(type);
      if (type === 'doctor') setHealthForm({ ...healthForm, role: 'doctor' });
      if (type === 'nurse') setHealthForm({ ...healthForm, role: 'nurse' });
    }
  }, [searchParams]);

  const isFamily = userType === 'household';

  const nextStep = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex(stepIndex + 1);
      setError('');
    }
  };

  const prevStep = () => {
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1);
      setError('');
    }
  };

  const validateStep = () => {
    if (isFamily) {
      switch (currentStep.key) {
        case 'account':
          if (!familyForm.fullName.trim()) return 'Full name is required';
          if (!familyForm.email.trim()) return 'Email is required';
          if (!familyForm.phone.trim()) return 'Phone number is required';
          if (!familyForm.password) return 'Password is required';
          if (familyForm.password !== familyForm.confirmPassword) return 'Passwords do not match';
          if (familyForm.password.length < 6) return 'Password must be at least 6 characters';
          return null;
        case 'family':
          if (!familyForm.familyName.trim()) return 'Family name is required';
          return null;
        case 'members':
          const self = familyForm.members[0];
          if (!self.name.trim()) return 'Please enter your name';
          if (!self.age) return 'Please enter your age';
          return null;
        case 'verify':
          // Demo mode: accept any input, just click verify
          return null;
        default:
          return null;
      }
    } else {
      switch (currentStep.key) {
        case 'account':
          if (!healthForm.fullName.trim()) return 'Full name is required';
          if (!healthForm.workEmail.trim()) return 'Work email is required';
          if (!healthForm.phone.trim()) return 'Phone number is required';
          if (!healthForm.password) return 'Password is required';
          if (healthForm.password !== healthForm.confirmPassword) return 'Passwords do not match';
          if (healthForm.password.length < 6) return 'Password must be at least 6 characters';
          return null;
        case 'professional':
          if (!healthForm.role) return 'Please select a role';
          if (!healthForm.hospitalName.trim()) return 'Hospital or clinic name is required';
          if (!healthForm.department.trim()) return 'Department is required';
          return null;
        case 'verify':
          // Demo mode: accept any input, just click verify
          return null;
        default:
          return null;
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }

    if (currentStep.key === 'verify') {
      // Simulate verification success
      setFamilyForm(prev => ({ ...prev, emailVerified: true }));
      setHealthForm(prev => ({ ...prev, emailVerified: true }));
      nextStep();
      return;
    }

    if (currentStep.key === 'done') {
      // Final registration
      setLoading(true);
      try {
        if (isFamily) {
          const payload = {
            email: familyForm.email,
            password: familyForm.password,
            name: familyForm.fullName,
            userType: 'household',
            familyMembers: familyForm.members.filter(m => m.name.trim()),
            familyName: familyForm.familyName,
            phone: familyForm.phone,
          };
          const result = await register(
            payload.email,
            payload.password,
            payload.name,
            payload.userType,
            payload.familyMembers
          );
        } else {
          const payload = {
            email: healthForm.workEmail,
            password: healthForm.password,
            name: healthForm.fullName,
            userType: healthForm.role,
            phone: healthForm.phone,
            hospitalName: healthForm.hospitalName,
            department: healthForm.department,
            professionalRegNo: healthForm.professionalRegNo,
          };
          // Call backend register for healthcare
          await register(
            payload.email,
            payload.password,
            payload.name,
            payload.userType,
            []
          );
        }
        setLoading(false);
        setStepIndex(steps.length - 1);
      } catch (err) {
        setLoading(false);
        setError(err.message || 'Registration failed. Please try again.');
      }
      return;
    }

    nextStep();
  };

  const addMember = () => {
    setFamilyForm(prev => ({
      ...prev,
      members: [...prev.members, { name: '', age: '', role: 'adult', relationship: 'other' }],
    }));
  };

  const removeMember = (index) => {
    if (familyForm.members.length === 1) return;
    setFamilyForm(prev => ({
      ...prev,
      members: prev.members.filter((_, i) => i !== index),
    }));
  };

  const verifyEmail = () => {
    if (isFamily) {
      if (!familyForm.email.trim()) {
        setError('Please enter an email first');
        return;
      }
    } else {
      if (!healthForm.workEmail.trim()) {
        setError('Please enter an email first');
        return;
      }
    }
    // Simulate sending verification code
    setError('Verification code sent to your email. Enter it below.');
  };

  const renderProgress = () => {
    return (
      <div className="flex w-full justify-between mb-6 px-2">
        {steps.map((s, i) => (
          <div key={s.label} className="flex flex-col items-center gap-2 relative">
            {i > 0 && (
              <div className={`absolute left-1/2 top-4 -translate-x-1/2 h-px w-full ${stepIndex > i ? 'bg-dawa-600' : 'bg-gray-200'}`} />
            )}
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold z-10 ${
                stepIndex > i ? 'bg-dawa-600 text-white' : stepIndex === i ? 'bg-white border-2 border-dawa-600 text-dawa-600' : 'bg-gray-200 text-gray-500 border border-gray-300'
              }`}
            >
              {stepIndex > i ? '✓' : i + 1}
            </div>
            <span className={`text-xs font-medium ${stepIndex > i ? 'text-dawa-600' : 'text-gray-500'}`}>{s.label}</span>
          </div>
        ))}
      </div>
    );
  };

  // ============ STEP CONTENT ============

  if (currentStep.key === 'account') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-dawa-600 rounded-xl flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl">
              DS
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Create Account</h1>
            <p className="text-gray-600 mt-2 text-sm">
              {isFamily ? 'Set up your family account' : 'Set up your healthcare account'}
            </p>
          </div>

          {renderProgress()}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  className="input-field pl-10"
                  value={isFamily ? familyForm.fullName : healthForm.fullName}
                  onChange={(e) => {
                    if (isFamily) setFamilyForm(prev => ({ ...prev, fullName: e.target.value }));
                    else setHealthForm(prev => ({ ...prev, fullName: e.target.value }));
                  }}
                  placeholder={isFamily ? 'Rajesh Sharma' : 'Dr. Priya Sharma'}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="email"
                  className="input-field pl-10"
                  value={isFamily ? familyForm.email : healthForm.workEmail}
                  onChange={(e) => {
                    if (isFamily) setFamilyForm(prev => ({ ...prev, email: e.target.value }));
                    else setHealthForm(prev => ({ ...prev, workEmail: e.target.value }));
                  }}
                  placeholder="name@example.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="tel"
                  className="input-field pl-10"
                  value={isFamily ? familyForm.phone : healthForm.phone}
                  onChange={(e) => {
                    if (isFamily) setFamilyForm(prev => ({ ...prev, phone: e.target.value }));
                    else setHealthForm(prev => ({ ...prev, phone: e.target.value }));
                  }}
                  placeholder="+91 98765 43210"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  className="input-field pl-10"
                  value={isFamily ? familyForm.password : healthForm.password}
                  onChange={(e) => {
                    if (isFamily) setFamilyForm(prev => ({ ...prev, password: e.target.value }));
                    else setHealthForm(prev => ({ ...prev, password: e.target.value }));
                  }}
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  className="input-field pl-10"
                  value={isFamily ? familyForm.confirmPassword : healthForm.confirmPassword}
                  onChange={(e) => {
                    if (isFamily) setFamilyForm(prev => ({ ...prev, confirmPassword: e.target.value }));
                    else setHealthForm(prev => ({ ...prev, confirmPassword: e.target.value }));
                  }}
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={prevStep}
                disabled={stepIndex === 0}
                className="flex-1 btn-secondary disabled:opacity-60"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 btn-primary disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4" />
                    Next
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" /> Next
                  </>
                )}
              </button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="text-dawa-600 font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }

  // ============ FAMILY PROFILE STEP ============
  if (isFamily && currentStep.key === 'family') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-dawa-600 rounded-xl flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl">
              <Users className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Create Family Profile</h1>
            <p className="text-gray-600 mt-2 text-sm">
              Give your family a name and set up your care circle
            </p>
          </div>

          {renderProgress()}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Family Name
              </label>
              <div className="relative">
                <Users className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  className="input-field pl-10"
                  value={familyForm.familyName}
                  onChange={(e) => setFamilyForm(prev => ({ ...prev, familyName: e.target.value }))}
                  placeholder="Sharma Family"
                  required
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                e.g., "Sharma Family", "Patel Household"
              </p>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
              <h3 className="font-bold text-gray-900 mb-3">You'll be able to add:</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Mother, Father</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  <span>Grandmother, Grandfather</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-500" />
                  <span>Children</span>
                </div>
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-dawa-600" />
                  <span>Yourself</span>
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 btn-secondary"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 btn-primary disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4" />
                    Next
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" /> Next: Add Members
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ============ FAMILY MEMBERS STEP ============
  if (isFamily && currentStep.key === 'members') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-dawa-600 rounded-xl flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl">
              <Users className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Add Family Members</h1>
            <p className="text-gray-600 mt-2 text-sm">
              Add family members you want to manage medicines for
            </p>
          </div>

          {renderProgress()}

          <form onSubmit={handleSubmit} className="space-y-5">
            <p className="text-sm font-medium text-gray-600 mb-4">
              Add mother, father, grandmother, grandfather, children, or other family members.
            </p>

            {familyForm.members.map((member, idx) => (
              <div key={idx} className="space-y-3 p-4 border border-gray-200 rounded-xl bg-gray-50">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-semibold text-gray-500 uppercase">
                    Member {idx + 1}
                  </span>
                  {familyForm.members.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMember(idx)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      <span className="w-4 h-4">−</span> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Name</label>
                    <input
                      type="text"
                      className="input-field"
                      value={member.name}
                      onChange={(e) => {
                        const next = [...familyForm.members];
                        next[idx].name = e.target.value;
                        setFamilyForm(prev => ({ ...prev, members: next }));
                      }}
                      placeholder={idx === 0 ? 'Your name' : 'Family member name'}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Age</label>
                    <input
                      type="number"
                      className="input-field"
                      value={member.age}
                      onChange={(e) => {
                        const next = [...familyForm.members];
                        next[idx].age = e.target.value;
                        setFamilyForm(prev => ({ ...prev, members: next }));
                      }}
                      placeholder="Age"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Role</label>
                    <select
                      className="input-field"
                      value={member.role}
                      onChange={(e) => {
                        const next = [...familyForm.members];
                        next[idx].role = e.target.value;
                        setFamilyForm(prev => ({ ...prev, members: next }));
                      }}
                    >
                      {['father', 'mother', 'grandmother', 'grandfather', 'child', 'adult', 'elder'].map((r) => (
                        <option key={r} value={r}>
                          {r.charAt(0).toUpperCase() + r.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Relationship to you</label>
                    <select
                      className="input-field"
                      value={member.relationship}
                      onChange={(e) => {
                        const next = [...familyForm.members];
                        next[idx].relationship = e.target.value;
                        setFamilyForm(prev => ({ ...prev, members: next }));
                      }}
                    >
                      <option value="self">Myself</option>
                      <option value="father">Father</option>
                      <option value="mother">Mother</option>
                      <option value="grandmother">Grandmother</option>
                      <option value="grandfather">Grandfather</option>
                      <option value="child">Child</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addMember}
              className="w-full py-3 border border-dashed border-dawa-300 rounded-lg text-dawa-600 text-sm font-medium hover:bg-dawa-50 transition-colors flex items-center justify-center gap-2"
            >
              <span className="w-4 h-4">+</span> Add another family member
            </button>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 btn-secondary"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 btn-primary disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4" />
                    Next
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" /> Next: Verify Email
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ============ HEALTHCARE PROFESSIONAL DETAILS STEP ============
  if (!isFamily && currentStep.key === 'professional') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-purple-600 rounded-xl flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl">
              <Briefcase className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Professional Details</h1>
            <p className="text-gray-600 mt-2 text-sm">
              Tell us about your healthcare role
            </p>
          </div>

          {renderProgress()}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Your Role
              </label>
              <div className="grid grid-cols-3 gap-3">
                {['doctor', 'nurse', 'hospital_administrator'].map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setHealthForm(prev => ({ ...prev, role }))}
                    className={`p-4 rounded-xl border transition-colors text-sm font-medium flex flex-col items-center gap-2 ${
                      healthForm.role === role
                        ? 'bg-purple-50 border-purple-600 text-purple-600 shadow-sm'
                        : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="text-2xl">
                      {role === 'doctor' ? '👨‍⚕️' : role === 'nurse' ? '👩‍⚕️' : '🏥'}
                    </div>
                    <span>{role === 'hospital_administrator' ? 'Hospital Admin' : role.charAt(0).toUpperCase() + role.slice(1)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Hospital or Clinic Name
              </label>
              <div className="relative">
                <Building2 className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  className="input-field pl-10"
                  value={healthForm.hospitalName}
                  onChange={(e) => setHealthForm(prev => ({ ...prev, hospitalName: e.target.value }))}
                  placeholder="City General Hospital"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Department
              </label>
              <input
                type="text"
                className="input-field"
                value={healthForm.department}
                onChange={(e) => setHealthForm(prev => ({ ...prev, department: e.target.value }))}
                placeholder="Cardiology, Pediatrics, etc."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Professional Registration Number (where applicable)
              </label>
              <input
                type="text"
                className="input-field"
                value={healthForm.professionalRegNo}
                onChange={(e) => setHealthForm(prev => ({ ...prev, professionalRegNo: e.target.value }))}
                placeholder="e.g., MCI Reg #12345"
              />
              <p className="text-xs text-gray-500 mt-1">
                Optional for nurses and hospital administrators
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 btn-secondary"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 btn-primary disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4" />
                    Next
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" /> Next: Verify Email
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ============ VERIFY EMAIL STEP ============
  if (currentStep.key === 'verify') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 border border-gray-200 text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-flex flex items-center justify-center mx-auto mb-6 text-blue-600">
            <Send className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Verify Email</h2>
          <p className="text-gray-600 mb-6">
            We've sent a verification code to your email. Please enter it below.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center justify-center">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <input
                  key={i}
                  type="text"
                  maxLength={1}
                  className="w-8 h-8 text-center border border-gray-300 rounded-lg focus:ring-2 focus:ring-dawa-500 focus:border-dawa-500 text-gray-900 font-medium"
                  value={isFamily ? familyForm.verificationCode : healthForm.verificationCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isFamily) setFamilyForm(prev => ({ ...prev, verificationCode: val }));
                    else setHealthForm(prev => ({ ...prev, verificationCode: val }));
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={verifyEmail}
              className="text-xs text-dawa-600 font-medium hover:underline mb-4"
            >
              Resend code
            </button>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 btn-secondary"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 btn-primary disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4" />
                    Verifying
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Verify Email
                  </>
                )}
              </button>
            </div>
          </form>

          <p className="mt-6 text-xs text-gray-500">
            Didn't receive a code? Check your spam folder or resend.
          </p>
        </div>
      </div>
    );
  }

  // ============ DONE STEP ============
  if (currentStep.key === 'done') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 border border-gray-200 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 text-green-600">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Account Created! 🎉</h2>
          <p className="text-gray-600 mb-8">
            {isFamily
              ? `Welcome to ${familyForm.familyName}! Your family care circle is ready.`
              : `Welcome, ${healthForm.fullName}! Your healthcare account is ready for approval.`}
          </p>

          <button
            onClick={() => navigate('/login')}
            className="btn-primary w-full flex items-center justify-center gap-2 mb-6"
          >
            <ArrowRight className="w-4 h-4" />
            Go to Login
          </button>

          {isFamily && (
            <p className="mt-4 text-xs text-gray-500">
              You can now log in and start adding medicines for your family members.
            </p>
          )}

          {!isFamily && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-xs text-blue-700">
                Your healthcare account is pending verification. You'll be notified once approved.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
