import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Users, Plus, Search, Menu, MoreHorizontal, Edit2, Phone, ShieldAlert } from 'lucide-react';
import { memberService } from '../services/memberService';

const ROLE_CONFIG = {
  child: { label: 'Child', color: 'bg-blue-100 text-blue-700', icon: '👶' },
  adult: { label: 'Adult', color: 'bg-dawa-100 text-dawa-700', icon: '👨' },
  elder: { label: 'Elder', color: 'bg-purple-100 text-purple-700', icon: '👵' },
};

export default function FamilyMembers() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [error, setError] = useState(null);

  const householdId = household?.id || household?.householdId;

  useEffect(() => {
    let mounted = true;
    const loadMembers = async () => {
      if (!householdId) return;
      setMembersLoading(true);
      setError(null);
      try {
        const result = await memberService.list(householdId);
        if (mounted && result && Array.isArray(result.items)) {
          setMembers(result.items.map((m) => ({
            id: m.memberId || m.id,
            name: m.name || 'Member',
            role: m.role || 'adult',
            age: m.age,
            avatar: (m.name || 'U').split(' ').map(n => n[0]).join('') || 'U',
            language: m.language || 'en',
            elderMode: m.elderMode || false,
            medicines: m.medicines?.length || 0,
            lastSeen: m.createdAt ? new Date(m.createdAt).toLocaleDateString() : 'Today',
            avatarColor: m.role === 'child' ? 'bg-blue-500' : m.role === 'elder' ? 'bg-purple-500' : 'bg-dawa-500',
          })));
        }
      } catch (err) {
        setError(err.message || 'Failed to load members');
      } finally {
        if (mounted) setMembersLoading(false);
      }
    };
    loadMembers();
    return () => { mounted = false; };
  }, [householdId]);

  const filteredMembers = members.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  if (membersLoading && members.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading family members...</p>
        </div>
      </div>
    );
  }

  if (error && members.length === 0) {
    return (
      <div className="max-w-md mx-auto py-12 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to load members</h2>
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
          <h1 className="text-3xl font-bold text-gray-900 mb-1">Family Members</h1>
          <p className="text-gray-600">
            Manage profiles and medicines for {members.length} family members
          </p>
        </div>
        <Link to="/family/add" className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add Member
        </Link>
      </div>

      {members.length === 0 && (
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
          {/* Search & Filter */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <input
                type="text"
                className="input-field pl-10"
                placeholder="Search by name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <button
                className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                  viewMode === 'grid' ? 'bg-dawa-600 text-white border-dawa-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
                onClick={() => setViewMode('grid')}
              >
                <Menu className="w-4 h-4 mr-2" />
                Grid
              </button>
              <button
                className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                  viewMode === 'list' ? 'bg-dawa-600 text-white border-dawa-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
                onClick={() => setViewMode('list')}
              >
                <ShieldAlert className="w-4 h-4 mr-2" />
                List
              </button>
            </div>
          </div>

          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMembers.map((member) => {
                const role = ROLE_CONFIG[member.role];
                return (
                  <div key={member.id} className="medical-card p-5 hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex flex-col items-center text-center mb-4">
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-3 ${member.avatarColor} text-white text-xl font-bold shadow-lg`}>
                        {member.avatar}
                      </div>
                      <h3 className="font-bold text-gray-900">{member.name}</h3>
                      <p className="text-sm text-gray-500">{member.age} years • {role.label}</p>
                    </div>
                    <div className="space-y-3 mb-4">
                      <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                        <span className="text-sm text-gray-600">Languages</span>
                        <span className="text-sm font-medium">{member.language === 'hi' ? 'हिन्दी + English' : 'English'}</span>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                        <span className="text-sm text-gray-600">Elder Mode</span>
                        <span className={`text-xs font-medium px-2 py-1 rounded ${
                          member.elderMode ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {member.elderMode ? 'On' : 'Off'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                        <span className="text-sm text-gray-600">Medicines</span>
                        <span className="text-sm font-medium">{member.medicines}</span>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                        <span className="text-sm text-gray-600">Last Active</span>
                        <span className="text-sm font-medium text-gray-500">{member.lastSeen}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${role.color}`}>
                        {role.icon} {role.label}
                      </span>
                      <Link to="/schedule" className="text-xs text-dawa-600 font-medium hover:underline flex items-center gap-1">
                        View doses <span className="w-3 h-3">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Member</th>
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Age</th>
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Language</th>
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Medicines</th>
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Elder Mode</th>
                    <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredMembers.map((member) => {
                    const role = ROLE_CONFIG[member.role];
                    return (
                      <tr key={member.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${member.avatarColor} text-white font-medium`}>
                              {member.avatar}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{member.name}</p>
                              <p className="text-xs text-gray-500">{member.lastSeen}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${role.color}`}>
                            {role.icon} {role.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-900">{member.age}</td>
                        <td className="px-6 py-4 text-gray-700">{member.language === 'hi' ? 'हिन्दी + English' : 'English'}</td>
                        <td className="px-6 py-4 font-medium text-gray-900">{member.medicines}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            member.elderMode ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {member.elderMode ? 'On' : 'Off'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center gap-2">
                            <button className="text-gray-400 hover:text-dawa-600 p-2" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button className="text-gray-400 hover:text-red-600 p-2" title="More">
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Household Info */}
      {household && (
        <div className="bg-dawa-50 rounded-xl border border-dawa-100 p-6">
          <h2 className="text-lg font-bold text-dawa-900 mb-3">Household: {household.name}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-white rounded-lg border border-dawa-100">
              <p className="text-xs font-medium text-dawa-600 uppercase tracking-wider mb-1">Owner</p>
              <p className="text-sm font-medium text-gray-900">{user?.name || 'You'}</p>
            </div>
            <div className="p-4 bg-white rounded-lg border border-dawa-100">
              <p className="text-xs font-medium text-dawa-600 uppercase tracking-wider mb-1">Language</p>
              <p className="text-sm font-medium text-gray-900">{household.settings?.language === 'hi' ? 'हिन्दी + English' : 'English'}</p>
            </div>
            <div className="p-4 bg-white rounded-lg border border-dawa-100">
              <p className="text-xs font-medium text-dawa-600 uppercase tracking-wider mb-1">Timezone</p>
              <p className="text-sm font-medium text-gray-900">{household.settings?.timezone || 'Asia/Kolkata'}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
