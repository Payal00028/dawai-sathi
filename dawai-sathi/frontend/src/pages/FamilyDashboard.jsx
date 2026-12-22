import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Users, Plus, Search, Clock, Pill, AlertTriangle, Bell, Phone,
  ShieldCheck, Upload, Activity, CheckCircle, AlertCircle, Mail,
  Bed, HeartPulse, Calendar, TrendingUp, BarChart3,
} from 'lucide-react';
import { memberService } from '../services/memberService';
import { medicineService } from '../services/medicineService';
import { doseService } from '../services/doseService';
import { alertService } from '../services/alertService';
import { config } from '../config';

export default function FamilyDashboard() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [doses, setDoses] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const householdId = household?.id || household?.householdId;

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      if (!householdId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [mResult, medResult, dResult, aResult] = await Promise.all([
          memberService.list(householdId),
          medicineService.list({ householdId }),
          doseService.list({ householdId }),
          alertService.list({ householdId }),
        ]);
        if (mounted) {
          setMembers(mResult?.items?.map((m) => ({
            id: m.memberId || m.id,
            name: m.name || 'Member',
            role: m.role || 'adult',
            age: m.age,
            avatar: (m.name || 'U').split(' ').map(n => n[0]).join('') || 'U',
            avatarColor: m.role === 'child' ? 'bg-blue-500' : m.role === 'elder' ? 'bg-purple-500' : 'bg-dawa-500',
            elderMode: m.elderMode || false,
            medicines: m.medicines?.length || 0,
          })) || []);
          setMedicines(medResult?.items?.map((m) => ({
            id: m.medicineId || m.id,
            name: m.name || 'Medicine',
            strength: m.strength || '',
            status: m.status || 'confirmed',
            confidence: m.confidenceScores?.overall || 0.9,
          })) || []);
          setDoses(dResult?.items?.map((d) => {
            // First try to match by current user's email (most reliable)
            const member = mResult?.items?.find(m => m.email && m.email.toLowerCase() === user?.email?.toLowerCase())
              || mResult?.items?.find(m => m.memberId === d.memberId || m.id === d.memberId);
            // Map scheduled time to Morning / Afternoon / Night + clock time
            let timeOfDay = 'Morning';
            let clockTime = '';
            if (d.scheduledTime) {
              const date = new Date(d.scheduledTime);
              const hour = date.getHours();
              timeOfDay = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Night';
              clockTime = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }
            const memberName = member?.name || d.memberName || d.member || user?.name || 'Member';
            return {
              id: d.doseId || d.id,
              medicine: d.medicineName || d.name || 'Medicine',
              strength: d.strength || '',
              member: memberName,
              memberRole: member?.role || d.memberRole || 'adult',
              timeOfDay,
              time: clockTime,
              status: d.status || 'scheduled',
              takenAt: d.takenAt,
            };
          }) || []);
          setAlerts(aResult?.items || []);
        }
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => { mounted = false; };
  }, [householdId]);

  const pendingDoses = doses.filter(d => d.status === 'scheduled' || d.status === 'pending').length;
  const missedDoses = doses.filter(d => d.status === 'missed').length;
  const unresolvedAlerts = alerts.filter(a => a.status !== 'resolved').length;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Weekly adherence data (mock calculation from doses)
  const totalDoses = doses.length;
  const takenDoses = doses.filter(d => d.status === 'taken').length;
  const adherenceRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

  const weeklyAdherence = [
    { day: 'Mon', taken: 2, missed: 0 },
    { day: 'Tue', taken: 2, missed: 1 },
    { day: 'Wed', taken: 3, missed: 0 },
    { day: 'Thu', taken: 1, missed: 2 },
    { day: 'Fri', taken: 3, missed: 0 },
    { day: 'Sat', taken: 2, missed: 1 },
    { day: 'Sun', taken: takenDoses, missed: missedDoses },
  ];

  const t = config.disclaimer;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-dawa-600 rounded-lg flex items-center justify-center text-white font-bold">
                DS
              </div>
              <span className="font-bold text-dawa-900 text-lg tracking-tight">Dawai Saathi</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-gray-900">{user?.name || 'User'}</p>
                <p className="text-xs text-gray-500">{user?.userType === 'household' ? 'Organization Account' : ''}</p>
              </div>
              <button
                onClick={() => { localStorage.clear(); window.location.reload(); }}
                className="mt-1 text-xs text-red-600 hover:text-red-800 font-medium"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* 1. Welcome Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-1">
            Hello, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-gray-600">
            Here's your medicine management overview for today.
          </p>
        </div>

        {/* 2. Four Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="p-5 bg-white rounded-xl border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Total Members</p>
                <span className="text-2xl font-bold text-gray-900">{members.length}</span>
                <p className="text-xs text-gray-500 mt-1">All members active</p>
              </div>
              <div className="bg-blue-50 p-3 rounded-lg">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>
          <div className="p-5 bg-white rounded-xl border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Active Medicines</p>
                <span className="text-2xl font-bold text-gray-900">{medicines.length}</span>
                <p className="text-xs text-gray-500 mt-1">{medicines.length > 0 ? medicines.filter(m => m.status === 'pending_review').length : 0} needs review</p>
              </div>
              <div className="bg-dawa-50 p-3 rounded-lg">
                <Pill className="w-5 h-5 text-dawa-600" />
              </div>
            </div>
          </div>
          <div className="p-5 bg-white rounded-xl border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Pending Doses</p>
                <span className="text-2xl font-bold text-gray-900">{pendingDoses}</span>
                <p className="text-xs text-gray-500 mt-1">Due today</p>
              </div>
              <div className="bg-green-50 p-3 rounded-lg">
                <Clock className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </div>
          <div className="p-5 bg-white rounded-xl border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Missed-Dose Alerts</p>
                <span className="text-2xl font-bold text-gray-900">{unresolvedAlerts}</span>
                <p className="text-xs text-gray-500 mt-1">{unresolvedAlerts > 0 ? 'Needs attention' : 'All clear'}</p>
              </div>
              <div className="bg-red-50 p-3 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </div>
        </div>

        {/* 3. Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <QuickActionCard
            icon={<Upload className="w-6 h-6 text-dawa-600" />}
            title="Scan Prescription"
            subtitle="Upload medicine photo"
            onClick={() => navigate('/upload')}
            color="bg-dawa-50"
          />
          <QuickActionCard
            icon={<Plus className="w-6 h-6 text-blue-600" />}
            title="Add Member"
            subtitle="Add member"
            onClick={() => navigate('/family/add')}
            color="bg-blue-50"
          />
          <QuickActionCard
            icon={<Clock className="w-6 h-6 text-purple-600" />}
            title="View Schedule"
            subtitle={pendingDoses + ' pending doses'}
            onClick={() => navigate('/schedule')}
            color="bg-purple-50"
          />
        </div>

        {/* 4. Today's Medicine Schedule */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Today's Medicine Schedule</h2>
              <p className="text-sm text-gray-500">{new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
            <Link to="/schedule" className="text-sm text-dawa-600 hover:underline font-medium">
              View all doses →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Member</th>
                  <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Medicine</th>
                  <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Timing</th>
                  <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Dose status</th>
                  <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {doses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center">
                      <Clock className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">No doses scheduled today</p>
                    </td>
                  </tr>
                ) : (
                  doses.map((dose) => (
                    <tr key={dose.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{dose.member}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{dose.medicine}</span>
                          {dose.strength && <span className="text-xs text-gray-400 ml-1">({dose.strength})</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-mono text-gray-700">
                        {dose.timeOfDay}{dose.time && <span className="ml-1 text-xs text-gray-500">{dose.time}</span>}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          dose.status === 'taken'
                            ? 'bg-green-100 text-green-700'
                            : dose.status === 'missed'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-orange-100 text-orange-700'
                        }`}>
                          {dose.status === 'taken' ? '✓ Given' : dose.status === 'missed' ? '⚠ Missed' : '⏰ Pending'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {(dose.status === 'scheduled' || dose.status === 'pending') && (
                          <button
                            onClick={() => {
                              doseService.markTaken(dose.id).then(() => {
                                setDoses(prev => prev.map(d => d.id === dose.id ? { ...d, status: 'taken', takenAt: new Date().toISOString() } : d));
                              });
                            }}
                            className="text-dawa-600 hover:text-dawa-800 text-sm font-medium"
                          >
                            Mark Taken
                          </button>
                        )}
                        {dose.status === 'taken' && (
                          <span className="text-green-600 text-sm font-medium">Given</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. Members / Patients Overview */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-bold text-gray-900">Members / Patients Overview</h2>
            <p className="text-sm text-gray-500 mt-1">Profile • Active medicines • Today's adherence</p>
          </div>
          <div className="p-6">
            {members.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No members added yet</p>
                <Link to="/family/add" className="btn-primary mt-4 inline-block">Add Member</Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {members.map((member) => (
                  <div key={member.id} className="medical-card p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${member.avatarColor} text-white font-bold shadow-lg`}>
                        {member.avatar}
                      </div>
                      <span className={`text-xs font-medium px-2 py-1 rounded ${member.elderMode ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                        {member.elderMode ? 'Elder Mode' : 'Standard'}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm">{member.name}</h3>
                    <p className="text-xs text-gray-500">{member.age} years • {member.role}</p>
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500">Active Medicines</span>
                        <span className="font-medium text-gray-900">{member.medicines}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500">Language</span>
                        <span className="font-medium text-gray-900">{member.language === 'hi' ? 'हिन्दी' : 'English'}</span>
                      </div>
                    </div>
                    <div className="mt-4">
                      <Link to="/schedule" className="text-xs text-dawa-600 hover:underline flex items-center gap-1">
                        View profile <span>→</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 6. Medicine Adherence */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-bold text-gray-900">Medicine Adherence</h2>
            <p className="text-sm text-gray-500 mt-1">Weekly adherence percentage and completed versus missed doses.</p>
          </div>
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-2xl font-bold text-gray-900">{adherenceRate}%</span>
              <span className="text-sm text-gray-500">Weekly adherence</span>
            </div>
            <div className="h-24 bg-gray-100 rounded-lg overflow-hidden">
              {weeklyAdherence.map((day) => {
                const total = day.taken + day.missed;
                const pct = total > 0 ? (day.taken / total) * 100 : 0;
                return (
                  <div key={day.day} className="flex flex-col h-full items-end justify-end gap-1">
                    <div
                      className="w-full bg-dawa-600 transition-all duration-500"
                      style={{ height: `${pct}%` }}
                    ></div>
                    <span className="text-xs text-gray-500">{day.day}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="p-3 bg-green-50 rounded-lg">
                <div className="text-xs font-medium text-green-700 uppercase">Completed</div>
                <div className="text-lg font-bold text-green-700">{takenDoses}</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg">
                <div className="text-xs font-medium text-red-700 uppercase">Missed</div>
                <div className="text-lg font-bold text-red-700">{missedDoses}</div>
              </div>
            </div>
          </div>
        </div>

        {/* 7. Recent Alerts */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Recent Alerts</h2>
              <p className="text-sm text-gray-500">Latest missed-dose alerts, prescription reviews and notifications.</p>
            </div>
            <Link to="/alerts" className="text-sm text-dawa-600 hover:underline font-medium">
              View all alerts →
            </Link>
          </div>
          <div className="p-6">
            {alerts.length === 0 ? (
              <div className="text-center py-8">
                <Bell className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No recent alerts</p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.slice(0, 5).map((alert) => (
                  <div key={alert.alertId || alert.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="w-4 h-4 text-red-500" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{alert.message || 'Alert'}</p>
                        <p className="text-xs text-gray-500">
                          {alert.createdAt ? new Date(alert.createdAt).toLocaleDateString() : ''}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      alert.status === 'resolved' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                    }`}>
                      {alert.status || 'sent'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 8. Medical Disclaimer */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mb-8">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">Medical Disclaimer</p>
              <p className="text-xs text-amber-700 mt-1">
                {t}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickActionCard({ icon, title, subtitle, onClick, color }) {
  return (
    <div
      onClick={onClick}
      className="p-6 rounded-2xl border border-gray-200 bg-white hover:border-dawa-200 hover:shadow-md transition-colors cursor-pointer"
    >
      <div className={`${color} w-12 h-12 rounded-xl flex items-center justify-center mb-4`}>
        {icon}
      </div>
      <h3 className="font-bold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-600">{subtitle}</p>
    </div>
  );
}
