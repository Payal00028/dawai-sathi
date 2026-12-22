import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Users, Plus, Search, Clock, Pill, AlertTriangle, Bell, Phone,
  ShieldCheck, Upload, Activity, CheckCircle, AlertCircle, Mail,
  Stethoscope, FileText, Calendar, HeartPulse, TrendingUp, BarChart3
} from 'lucide-react';
import { memberService } from '../services/memberService';
import { medicineService } from '../services/medicineService';
import { doseService } from '../services/doseService';
import { alertService } from '../services/alertService';

export default function DoctorDashboard() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [doses, setDoses] = useState([]);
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
          setPatients(mResult?.items?.map((m) => ({
            id: m.memberId || m.id,
            name: m.name || 'Patient',
            role: m.role || 'patient',
            age: m.age,
            avatar: (m.name || 'U').split(' ').map(n => n[0]).join('') || 'U',
            avatarColor: m.role === 'elder' ? 'bg-purple-500' : 'bg-blue-500',
            medicines: m.medicines?.length || 0,
            lastSeen: m.createdAt ? new Date(m.createdAt).toLocaleDateString() : 'Today',
          })) || []);
          setMedicines(medResult?.items || []);
          setDoses(dResult?.items?.map((d) => ({
            id: d.doseId || d.id,
            medicine: d.medicineName || d.name || 'Medicine',
            strength: d.strength || '',
            patient: d.memberName || d.member || 'Patient',
            time: d.scheduledTime ? new Date(d.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
            status: d.status || 'scheduled',
            takenAt: d.takenAt,
          })) || []);
          setAlerts(aResult?.items || []);
        }
      } catch (err) {
        console.error('Doctor dashboard load error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => { mounted = false; };
  }, [householdId]);

  const adherenceRate = doses.length > 0
    ? Math.round((doses.filter(d => d.status === 'taken').length / doses.length) * 100)
    : 0;
  const unresolvedAlerts = alerts.filter(a => a.status !== 'resolved').length;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading doctor dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/dashboard/doctor" className="flex items-center gap-2">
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
                <p className="text-sm font-medium text-gray-900">Dr. {user?.name || 'User'}</p>
                <p className="text-xs text-gray-500">Doctor Account</p>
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
              Hello, Dr. {user?.name?.split(' ')[0]} 👋
            </h1>
            <p className="text-gray-600">
              Manage your patients' medication schedules and adherence
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/family/add" className="btn-primary px-6 py-3 flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Add Patient
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            Icon={Users}
            iconColor="text-blue-600"
            iconBg="bg-blue-50"
            title="Patients"
            value={patients.length}
            subtitle="Under your care"
          />
          <StatCard
            Icon={Pill}
            iconColor="text-dawa-600"
            iconBg="bg-dawa-50"
            title="Prescriptions"
            value={medicines.length}
            subtitle="Active medications"
          />
          <StatCard
            Icon={TrendingUp}
            iconColor="text-green-600"
            iconBg="bg-green-50"
            title="Adherence Rate"
            value={adherenceRate + '%'}
            subtitle="Doses taken vs scheduled"
          />
          <StatCard
            Icon={AlertTriangle}
            iconColor="text-red-600"
            iconBg="bg-red-50"
            title="Alerts"
            value={unresolvedAlerts}
            subtitle={unresolvedAlerts > 0 ? 'Needs follow-up' : 'All clear'}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <QuickActionCard
            icon={<Users className="w-6 h-6 text-blue-600" />}
            title="Patient List"
            subtitle={patients.length + ' patients'}
            onClick={() => navigate('/family')}
            color="bg-blue-50"
          />
          <QuickActionCard
            icon={<FileText className="w-6 h-6 text-dawa-600" />}
            title="Add Prescription"
            subtitle="Review and add"
            onClick={() => navigate('/upload')}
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
            icon={<HeartPulse className="w-6 h-6 text-purple-600" />}
            title="Adherence Overview"
            subtitle={adherenceRate + '% compliance'}
            onClick={() => navigate('/schedule')}
            color="bg-purple-50"
          />
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Patient List</h2>
              <p className="text-sm text-gray-500">Manage medications for your patients</p>
            </div>
            <Link to="/family/add" className="btn-secondary text-sm flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Add Patient
            </Link>
          </div>

          {patients.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-16 h-16 text-gray-300 mx-auto mb-6" />
              <h3 className="text-lg font-bold text-gray-900 mb-2">No patients yet</h3>
              <p className="text-gray-600 mb-6">Add your first patient to start managing their medications.</p>
              <Link to="/family/add" className="btn-primary px-8 py-3">
                Add Patient
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Medicines</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Last Seen</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((patient) => (
                    <tr key={patient.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${patient.avatarColor} text-white text-sm font-bold shadow-lg`}>
                            {patient.avatar}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{patient.name}</p>
                            <p className="text-xs text-gray-500">{patient.age} years old</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium bg-purple-50 text-purple-700`}>
                          {patient.role.charAt(0).toUpperCase() + patient.role.slice(1)}
                        </span>
                      </td>
                      <td className="py-4 font-medium text-gray-900">{patient.medicines}</td>
                      <td className="py-4 text-gray-500">{patient.lastSeen}</td>
                      <td className="py-4 text-right">
                        <Link to={`/schedule`} className="text-dawa-600 text-sm font-medium hover:underline flex items-center gap-1">
                          View Record <span className="w-3 h-3">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {unresolvedAlerts > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <h3 className="font-bold text-amber-900">Patient Alerts Requiring Follow-up</h3>
            </div>
            <p className="text-sm text-amber-700 mb-4">
              {unresolvedAlerts} alert(s) need your attention. Review patient adherence and missed doses.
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
