import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Users,
  Pill,
  Clock,
  AlertCircle,
  ShieldCheck,
  Activity,
  Phone,
  Upload,
} from 'lucide-react';
import { memberService } from '../services/memberService';
import { medicineService } from '../services/medicineService';
import { doseService } from '../services/doseService';
import { alertService } from '../services/alertService';

export default function Dashboard() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const householdId = household?.id || household?.householdId;

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      if (!householdId) return;
      setLoading(true);
      setError(null);
      try {
        const [mResult, medResult, aResult] = await Promise.all([
          memberService.list(householdId),
          medicineService.list({ householdId }),
          alertService.list({ householdId }),
        ]);
        if (mounted) {
          if (mResult && Array.isArray(mResult.items)) {
            setMembers(mResult.items.map((m) => ({
              id: m.memberId || m.id,
              name: m.name || 'Member',
              role: m.role || 'adult',
              age: m.age,
              avatar: (m.name || 'U').split(' ').map(n => n[0]).join('') || 'U',
              medicines: m.medicines?.length || 0,
              pendingDoses: m.pendingDoses || 0,
            })));
          }
          if (medResult && Array.isArray(medResult.items)) {
            setMedicines(medResult.items.map((m) => ({
              id: m.medicineId || m.id,
              name: m.name || 'Medicine',
              strength: m.strength || '',
              member: m.member || m.memberId || '',
              memberRole: m.memberRole || 'adult',
              times: m.timesOfDay || [],
              status: m.status || 'confirmed',
              confidence: m.confidenceScores?.overall || 0.9,
            })));
          }
          if (aResult && Array.isArray(aResult.items)) {
            setAlerts(aResult.items);
          }
        }
      } catch (err) {
        setError(err.message || 'Failed to load data');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => { mounted = false; };
  }, [householdId]);

  const totalMedicines = medicines.length;
  const pendingReview = medicines.filter((m) => m.status === 'pending_review').length;
  const totalDosesToday = members.reduce((acc, m) => acc + (m.pendingDoses || 0), 0);
  const unresolvedAlerts = alerts.filter((a) => a.status !== 'resolved').length;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading your family's data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto py-12 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to load data</h2>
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
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-1">
            Hello, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-gray-600">
            Here's your family's medicine status for today
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary flex items-center gap-2">
            <Phone className="w-4 h-4" />
            Call Caregiver
          </button>
          <Link to="/upload" className="btn-primary flex items-center gap-2">
            <Pill className="w-4 h-4" />
            Add Medicine
          </Link>
        </div>
      </div>

      {/* Empty state */}
      {members.length === 0 && medicines.length === 0 && (
        <div className="text-center py-20">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-6" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">No family members yet</h2>
          <p className="text-gray-600 mb-8 max-w-md mx-auto">
            Add your first family member to start managing medicines.
          </p>
          <Link to="/family/add" className="btn-primary px-8 py-3">
            Add Family Member
          </Link>
        </div>
      )}

      {members.length > 0 && (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={Users}
              iconBg="bg-blue-50"
              iconColor="text-blue-600"
              title="Family Members"
              value={members.length}
              subtitle="All members active"
              trend="+0 today"
              trendType="neutral"
            />
            <StatCard
              icon={Pill}
              iconBg="bg-dawa-50"
              iconColor="text-dawa-600"
              title="Medicines Tracked"
              value={totalMedicines}
              subtitle={pendingReview > 0 ? `${pendingReview} needs review` : 'All confirmed'}
              trend="+0 this week"
              trendType="neutral"
            />
            <StatCard
              icon={Clock}
              iconBg="bg-green-50"
              iconColor="text-green-600"
              title="Doses Today"
              value={totalDosesToday}
              subtitle={totalDosesToday + ' pending'}
              trend="+0 missed"
              trendType="neutral"
            />
            <StatCard
              icon={AlertCircle}
              iconBg="bg-red-50"
              iconColor="text-red-600"
              title="Alerts"
              value={unresolvedAlerts}
              subtitle={unresolvedAlerts > 0 ? 'Needs attention' : 'All clear'}
              trend={unresolvedAlerts > 0 ? '+1 today' : '0 today'}
              trendType={unresolvedAlerts > 0 ? 'negative' : 'neutral'}
            />
          </div>

          {/* Family Members Overview */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Family Members</h2>
                <p className="text-sm text-gray-500">Manage medicines for each member</p>
              </div>
              <Link to="/family/add" className="btn-secondary text-sm">
                <Users className="w-4 h-4 mr-2" />
                Add Member
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Member</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Medicines</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Pending Doses</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => {
                    const roleConfig = {
                      child: { color: 'text-blue-600', bg: 'bg-blue-100' },
                      adult: { color: 'text-dawa-600', bg: 'bg-dawa-50' },
                      elder: { color: 'text-purple-600', bg: 'bg-purple-100' },
                    }[member.role] || { color: 'text-gray-600', bg: 'bg-gray-100' };
                    return (
                      <tr key={member.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-medium">
                              {member.avatar}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{member.name}</p>
                              <p className="text-xs text-gray-500">{member.age} years old</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${roleConfig.bg} ${roleConfig.color}`}>
                            {member.role}
                          </span>
                        </td>
                        <td className="py-4 font-medium text-gray-900">{member.medicines}</td>
                        <td className="py-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            member.pendingDoses > 0 ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'
                          }`}>
                            {member.pendingDoses}
                          </span>
                        </td>
                        <td className="py-4">
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-green-500"></span>
                            <span className="text-xs text-green-600 font-medium">Active</span>
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <Link to={`/schedule`} className="text-dawa-600 text-sm font-medium hover:underline">
                            View Schedule
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Activity & Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h2>
              {alerts.length > 0 ? (
                <div className="space-y-4">
                  {alerts.slice(0, 4).map((item, idx) => {
                    const typeColor = item.type === 'missed_dose' ? 'bg-orange-100 text-orange-600' : item.type === 'duplicate_ingredient' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600';
                    return (
                      <div key={idx} className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${typeColor}`}>
                          <AlertCircle className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm text-gray-900">{item.message || item.type}</p>
                          <p className="text-xs text-gray-500">{new Date(item.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500 text-sm">No recent activity</p>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3">
                <QuickAction
                  icon={Upload}
                  iconColor="text-dawa-600"
                  title="Scan New Prescription"
                  subtitle="Upload photo of medicine strip"
                  onClick={() => navigate('/upload')}
                />
                <QuickAction
                  icon={Clock}
                  iconColor="text-green-600"
                  title="View Today's Schedule"
                  subtitle="Check pending doses"
                  onClick={() => navigate('/schedule')}
                />
                <QuickAction
                  icon={AlertCircle}
                  iconColor="text-red-600"
                  title="Check Alerts"
                  subtitle="Missed doses & warnings"
                  onClick={() => navigate('/alerts')}
                />
                <QuickAction
                  icon={ShieldCheck}
                  iconColor="text-purple-600"
                  title="Duplicate Check"
                  subtitle="Scan for overlapping ingredients"
                  onClick={() => navigate('/upload')}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, iconBg, iconColor, title, value, subtitle, trend, trendType }) {
  const trendColor = trendType === 'negative' ? 'text-red-600' : 'text-green-600';
  return (
    <div className="medical-card p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{title}</p>
          <div className="flex items-baseline gap-1 mb-1">
            <span className="text-2xl font-bold text-gray-900">{value}</span>
          </div>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <div className={`${iconBg} p-3 rounded-lg`}>
          <Icon className={`w-5 h-5 ${iconColor}`} />
        </div>
      </div>
      <div className={`mt-3 flex items-center gap-1 text-xs font-medium ${trendColor}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${trendType === 'negative' ? 'bg-red-600' : 'bg-green-600'} animate-pulse`}></span>
        {trend}
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, iconColor, title, subtitle, onClick }) {
  return (
    <div className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-dawa-200 transition-colors cursor-pointer" onClick={onClick}>
      <div className={`${iconColor} w-10 h-10 rounded-lg flex items-center justify-center mb-3 bg-gray-50`}>
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-semibold text-gray-900 text-sm mb-1">{title}</h3>
      <p className="text-xs text-gray-500">{subtitle}</p>
    </div>
  );
}
