import { useState, useEffect, useRef } from 'react';
import { Clock, CheckCircle, AlertTriangle, Bell, MoreVertical } from 'lucide-react';
import { doseService } from '../services/doseService';
import { memberService } from '../services/memberService';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const ROLE_COLORS = {
  child: 'text-blue-600 bg-blue-100',
  adult: 'text-dawa-600 bg-dawa-50',
  elder: 'text-purple-600 bg-purple-100',
};

export default function Schedule() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const mountedRef = useRef(true);
  const [view, setView] = useState('today');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedDose, setSelectedDose] = useState(null);
  const [doses, setDoses] = useState([]);
  const [members, setMembers] = useState([]);
  const [dosesLoading, setDosesLoading] = useState(true);
  const [error, setError] = useState(null);

  const householdId = household?.id || household?.householdId;

  const timeOfDayLabel = (scheduledTime) => {
    if (!scheduledTime) return { label: 'Morning', time: '' };
    const date = new Date(scheduledTime);
    const hour = date.getHours();
    const label = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Night';
    const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return { label, time };
  };

  const loadDoses = async () => {
    if (!householdId) {
      setDosesLoading(false);
      return;
    }
    setDosesLoading(true);
    setError(null);
    try {
      const [dResult, mResult] = await Promise.all([
        doseService.list({ householdId }),
        memberService.list(householdId),
      ]);
      if (!mountedRef.current) return;

      const memberList = mResult?.items || [];
      const memberMap = {};
      const emailMap = {};
      memberList.forEach((m) => {
        memberMap[m.memberId || m.id] = m.name || 'Member';
        if (m.email) emailMap[m.email.toLowerCase()] = m.name || 'Member';
      });
      setMembers(memberList);

      const doseList = dResult?.items?.map((d) => {
        let memberName = '';
        let memberAge = null;
        let memberRole = 'adult';

        // Try memberId match against member list (most reliable for doses)
        const memberById = memberList.find(m => m.memberId === d.memberId || m.id === d.memberId);
        if (memberById) {
          memberName = memberById.name || memberById.memberName || '';
          memberAge = memberById.age || null;
          memberRole = memberById.role || 'adult';
        }

        // Fallback: try name stored directly on dose
        if (!memberName) memberName = d.memberName || d.member || '';

        // Fallback: match by current user's email
        if (!memberName && user?.email) {
          const memberByEmail = memberList.find(m => m.email && m.email.toLowerCase() === user.email.toLowerCase());
          if (memberByEmail) {
            memberName = memberByEmail.name || memberByEmail.memberName || '';
            memberAge = memberByEmail.age || null;
            memberRole = memberByEmail.role || 'adult';
          }
        }

        // Fallback: user.name from AuthContext (set from real member lookup on login)
        if (!memberName) memberName = user?.name || '';

        // Final fallback
        if (!memberName) memberName = 'Member';

        const timeInfo = timeOfDayLabel(d.scheduledTime);

        return {
          id: d.doseId || d.id,
          timeOfDay: timeInfo.label,
          time: timeInfo.time,
          medicine: d.medicineName || d.name || 'Medicine',
          strength: d.strength || '',
          member: memberName,
          memberAge: memberAge,
          memberRole: memberRole,
          status: d.status || 'scheduled',
          takenAt: d.takenAt,
        };
      }) || [];

      if (!mountedRef.current) return;
      setDoses(doseList);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err.message || 'Failed to load doses');
    } finally {
      if (!mountedRef.current) return;
      setDosesLoading(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    loadDoses();
    return () => { mountedRef.current = false; };
  }, [householdId]);

  const filteredDoses = doses.filter((d) => {
    if (filterStatus === 'all') return true;
    return d.status === filterStatus;
  });

  const stats = {
    total: doses.length,
    taken: doses.filter((d) => d.status === 'taken').length,
    pending: doses.filter((d) => d.status === 'scheduled' || d.status === 'pending').length,
    missed: doses.filter((d) => d.status === 'missed').length,
  };

  if (dosesLoading && doses.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading doses...</p>
        </div>
      </div>
    );
  }

  if (error && doses.length === 0) {
    return (
      <div className="max-w-md mx-auto py-12 text-center">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to load doses</h2>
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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-1">Medicine Schedule</h1>
          <p className="text-gray-600">Manage and track all family medicine doses</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setView('today')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'today' ? 'bg-dawa-600 text-white' : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'}`}
          >
            Today
          </button>
          <button
            onClick={() => setView('upcoming')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'upcoming' ? 'bg-dawa-600 text-white' : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'}`}
          >
            Upcoming
          </button>
        </div>
      </div>

      {doses.length === 0 && (
        <div className="text-center py-20">
          <Clock className="w-16 h-16 text-gray-300 mx-auto mb-6" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">No doses scheduled</h2>
          <p className="text-gray-600 mb-8 max-w-md mx-auto">Add a medicine and confirm it to start scheduling doses.</p>
        </div>
      )}

      {doses.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCardSchedule label="Total Doses" value={stats.total} icon={Clock} color="text-gray-600" />
            <StatCardSchedule label="Taken" value={stats.taken} icon={CheckCircle} color="text-green-600" />
            <StatCardSchedule label="Pending" value={stats.pending} icon={Bell} color="text-orange-600" />
            <StatCardSchedule label="Missed" value={stats.missed} icon={AlertTriangle} color="text-red-600" />
          </div>

          <div className="flex gap-2">
            {[
              { value: 'all', label: 'All' },
              { value: 'taken', label: 'Taken' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'missed', label: 'Missed' },
            ].map((item) => (
              <button
                key={item.value}
                onClick={() => setFilterStatus(item.value)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${filterStatus === item.value ? 'bg-dawa-600 text-white border-dawa-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="border-b border-gray-200 bg-gray-50 px-6 py-4">
              <div className="grid grid-cols-12 gap-4 text-sm font-medium text-gray-500 uppercase tracking-wider">
                <div className="col-span-3">Member</div>
                <div className="col-span-4">Medicine</div>
                <div className="col-span-2">Timing</div>
                <div className="col-span-2 text-right">Status</div>
                <div className="col-span-1 text-right">Action</div>
              </div>
            </div>
            <div className="divide-y divide-gray-100">
              {filteredDoses.length === 0 ? (
                <div className="p-8 text-center">
                  <AlertTriangle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No doses found</p>
                </div>
              ) : (
                filteredDoses.map((dose) => (
                  <div key={dose.id} className="px-6 py-4 flex items-center justify-between group hover:bg-gray-50">
                    <div className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-full ${ROLE_COLORS[dose.memberRole]} flex items-center justify-center text-xs font-bold`}>
                        {dose.member.charAt(0)}
                      </div>
                      <div>
                        <span className="text-sm text-gray-700 font-medium">{dose.member}</span>
                        {dose.memberAge && (
                          <span className="text-xs text-gray-500 block">{dose.memberAge} years • {dose.memberRole}</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{dose.medicine}</p>
                      <p className="text-xs text-gray-500">{dose.strength}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-600">{dose.timeOfDay}</span>
                      {dose.time && <span className="text-xs font-mono text-gray-500">{dose.time}</span>}
                    </div>
                    <div className="hidden md:flex items-center gap-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${dose.status === 'taken' ? 'bg-green-100 text-green-700' : dose.status === 'scheduled' || dose.status === 'pending' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'}`}>
                        {dose.status === 'taken' ? '✓ Given' : dose.status === 'missed' ? '⚠ Missed' : '⏰ Pending'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {(dose.status === 'scheduled' || dose.status === 'pending') && (
                        <button onClick={() => setSelectedDose(dose)} className="text-dawa-600 hover:text-dawa-800 text-sm font-medium">
                          Mark Taken
                        </button>
                      )}
                      {dose.status === 'taken' && (
                        <span className="text-green-600 text-sm font-medium">Given</span>
                      )}
                      <button className="text-gray-400 hover:text-gray-600 p-2">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {selectedDose && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" onClick={() => setSelectedDose(null)}>
              <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
                <h2 className="text-xl font-bold text-gray-900 mb-2">Mark Dose as Taken</h2>
                <p className="text-gray-600 mb-6">Did {selectedDose.member} take <strong>{selectedDose.medicine}</strong> at {selectedDose.timeOfDay}?</p>
                <div className="flex gap-3">
                  <button onClick={() => setSelectedDose(null)} className="btn-secondary flex-1">Cancel</button>
                  <button
                    onClick={async () => {
                      try {
                        await doseService.markTaken(selectedDose.id);
                        await loadDoses();
                      } catch (err) {
                        setError(err.message || 'Failed to mark dose as taken');
                      }
                      setSelectedDose(null);
                    }}
                    className="btn-primary flex-1 flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" /> Yes, Taken
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function LinkToUpload({ children, className }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate('/upload')} className={className}>
      {children}
    </button>
  );
}

function StatCardSchedule({ label, value, icon: Icon, color }) {
  return (
    <div className="p-4 bg-white rounded-xl border border-gray-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{label}</p>
          <span className="text-2xl font-bold text-gray-900">{value}</span>
        </div>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${color.replace('text', 'bg') + '-100'} ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
