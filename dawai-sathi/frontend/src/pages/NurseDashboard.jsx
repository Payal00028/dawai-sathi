import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Users, Plus, Search, Clock, Pill, AlertTriangle, Bell, Phone,
  ShieldCheck, Upload, Activity, CheckCircle, AlertCircle, Mail,
  Stethoscope, FileText, Calendar, HeartPulse, CheckSquare, ClipboardList
} from 'lucide-react';
import { memberService } from '../services/memberService';
import { medicineService } from '../services/medicineService';
import { doseService } from '../services/doseService';
import { alertService } from '../services/alertService';

export default function NurseDashboard() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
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
        const [mResult, dResult, aResult] = await Promise.all([
          memberService.list(householdId),
          doseService.list({ householdId }),
          alertService.list({ householdId }),
        ]);
        if (mounted) {
          setPatients(mResult?.items?.map((m) => ({
            id: m.memberId || m.id,
            name: m.name || 'Patient',
            role: m.role || 'patient',
            age: m.age,
            avatar: (m.name || 'U').split(' ').map(n => n[0]).join('') || 'U',
            avatarColor: m.role === 'elder' ? 'bg-purple-500' : 'bg-blue-500',
            elderMode: m.elderMode || false,
          })) || []);
          setDoses(dResult?.items?.map((d) => ({
            id: d.doseId || d.id,
            medicine: d.medicineName || d.name || 'Medicine',
            strength: d.strength || '',
            patient: d.memberName || d.member || 'Patient',
            time: d.scheduledTime ? new Date(d.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
            status: d.status || 'scheduled',
            takenAt: d.takenAt,
            doseId: d.doseId || d.id,
          })) || []);
          setAlerts(aResult?.items || []);
        }
      } catch (err) {
        console.error('Nurse dashboard load error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => { mounted = false; };
  }, [householdId]);

  const pendingDoses = doses.filter(d => d.status === 'scheduled' || d.status === 'pending').length;
  const missedDoses = doses.filter(d => d.status === 'missed').length;
  const administeredToday = doses.filter(d => d.status === 'taken').length;
  const unresolvedAlerts = alerts.filter(a => a.status !== 'resolved').length;

  const markDoseTaken = async (doseId) => {
    try {
      await doseService.markTaken(doseId);
      setDoses(prev => prev.map(d => d.id === doseId ? { ...d, status: 'taken', takenAt: new Date().toISOString() } : d));
    } catch (err) {
      alert('Failed to mark dose as administered: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading nurse dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/dashboard/nurse" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center text-white font-bold">
                DS
              </div>
              <span className="font-bold text-dawa-900 text-lg tracking-tight">Dawai Saathi</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/alerts')}
              className="p-2 text-gray-500 hover:text-dawa-600 relative"
            >
              <Bell className="w-5 h-5" />
              {unresolvedAlerts > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
              )}
            </button>
            <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-gray-900">Nurse {user?.name || 'User'}</p>
                <p className="text-xs text-gray-500">Nurse Account</p>
              </div>
              <button
                onClick={() => {
                  localStorage.clear();
                  window.location.reload();
                }}
                className="mt-1 text-xs text-red-600 hover:text-red-800 font-medium"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-1">
              Hello, Nurse {user?.name?.split(' ')[0]} 👋
            </h1>
            <p className="text-gray-600">
              Manage your assigned patients' medication administration
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/schedule')}
              className="btn-primary px-6 py-3 flex items-center gap-2"
            >
              <ClipboardList className="w-4 h-4" />
              Administration Schedule
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            Icon={Users}
            iconColor="text-blue-600"
            iconBg="bg-blue-50"
            title="Assigned Patients"
            value={patients.length}
            subtitle="Under your care"
          />
          <StatCard
            Icon={ClipboardList}
            iconColor="text-dawa-600"
            iconBg="bg-dawa-50"
            title="Doses Today"
            value={doses.length}
            subtitle={`${pendingDoses} pending`}
          />
          <StatCard
            Icon={CheckSquare}
            iconColor="text-green-600"
            iconBg="bg-green-50"
            title="Administered"
            value={administeredToday}
            subtitle="Doses given today"
          />
          <StatCard
            Icon={AlertTriangle}
            iconColor="text-red-600"
            iconBg="bg-red-50"
            title="Missed Doses"
            value={missedDoses}
            subtitle={missedDoses > 0 ? 'Needs attention' : 'None'}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <QuickActionCard
            icon={<Users className="w-6 h-6 text-blue-600" />}
            title="Assigned Patients"
            subtitle={patients.length + ' patients'}
            onClick={() => navigate('/family')}
            color="bg-blue-50"
          />
          <QuickActionCard
            icon={<Clock className="w-6 h-6 text-dawa-600" />}
            title="Administration Schedule"
            subtitle="Mark doses given"
            onClick={() => navigate('/schedule')}
            color="bg-dawa-50"
          />
          <QuickActionCard
            icon={<AlertTriangle className="w-6 h-6 text-red-600" />}
            title="Patient Alerts"
            subtitle={unresolvedAlerts + ' unresolved'}
            onClick={() => navigate('/alerts')}
            color="bg-red-50"
          />
          <QuickActionCard
            icon={<Mail className="w-6 h-6 text-purple-600" />}
            title="Report to Doctor"
            subtitle="Submit adherence report"
            onClick={() => navigate('/alerts')}
            color="bg-purple-50"
          />
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Today's Administration Schedule</h2>
              <p className="text-sm text-gray-500">Mark doses as administered or missed</p>
            </div>
          </div>

          {doses.length === 0 ? (
            <div className="text-center py-12">
              <ClipboardList className="w-16 h-16 text-gray-300 mx-auto mb-6" />
              <h3 className="text-lg font-bold text-gray-900 mb-2">No doses scheduled today</h3>
              <p className="text-gray-600 mb-6">All patients are up to date with their medications.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {doses.map((dose) => (
                <div key={dose.id} className="p-4 flex items-center justify-between group hover:bg-gray-50">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${dose.status === 'taken' ? 'bg-green-100 text-green-700' : dose.status === 'missed' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'} text-sm font-bold`}>
                      {dose.time.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{dose.medicine}</p>
                      <p className="text-xs text-gray-500">{dose.strength} • {dose.patient}</p>
                      <p className="text-xs text-gray-500">{dose.time}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      dose.status === 'taken' ? 'bg-green-100 text-green-700' :
                      dose.status === 'missed' ? 'bg-red-100 text-red-700' :
                      'bg-orange-100 text-orange-700'
                    }`}>
                      {dose.status === 'taken' ? '✓ Administered' : dose.status === 'missed' ? '⚠ Missed' : '⏰ Pending'}
                    </span>
                    {dose.status === 'scheduled' || dose.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => markDoseTaken(dose.doseId)}
                          className="bg-dawa-600 hover:bg-dawa-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                        >
                          Mark Administered
                        </button>
                        <button
                          onClick={() => {
                            setDoses(prev => prev.map(d => d.id === dose.id ? { ...d, status: 'missed' } : d));
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                        >
                          Mark Missed
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {unresolvedAlerts > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <h3 className="font-bold text-amber-900">Patient Alerts</h3>
            </div>
            <p className="text-sm text-amber-700 mb-4">
              {unresolvedAlerts} alert(s) require your attention. Report to the doctor after review.
            </p>
            <Link to="/alerts" className="text-dawa-600 font-medium text-sm hover:underline">
              View All Alerts →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ Icon, iconColor, iconBg, title, value, subtitle }) {
  return (
    <div className="p-5 bg-white rounded-xl border border-gray-200">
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
