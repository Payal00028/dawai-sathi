import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { medicineService } from '../services/medicineService';
import { Pill, Search, Plus, Edit2, Trash2, Clock } from 'lucide-react';

const STATUS_COLORS = {
  pending_review: 'bg-amber-100 text-amber-700 border-amber-200',
  confirmed: 'bg-green-100 text-green-700 border-green-200',
  rejected: 'bg-red-100 text-red-700 border-red-200',
};

export default function Medicines() {
  const { user, household } = useAuth();
  const navigate = useNavigate();
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const householdId = household?.id || household?.householdId;

  useEffect(() => {
    let mounted = true;
    const loadMedicines = async () => {
      if (!householdId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const result = await medicineService.list({ householdId });
        if (mounted && result && Array.isArray(result.items)) {
          setMedicines(result.items.map((m) => ({
            id: m.medicineId || m.id,
            name: m.name || 'Medicine',
            brandName: m.brandName || '',
            strength: m.strength || '',
            dosageForm: m.dosageForm || '',
            frequency: m.frequency || '',
            timesOfDay: m.timesOfDay || [],
            status: m.status || 'confirmed',
            confidence: m.confidenceScores?.overall || 0.9,
            flags: m.fieldFlags || {},
          })));
        }
      } catch (err) {
        console.error('Medicines load error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadMedicines();
    return () => { mounted = false; };
  }, [householdId]);

  const filtered = medicines.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading medicines...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Medicines</h1>
          <p className="text-gray-600">All medicines tracked for your household</p>
        </div>
        <Link to="/upload" className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Medicine
        </Link>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
        <input
          type="text"
          className="input-field pl-10"
          placeholder="Search medicines..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-16">
          <Pill className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">No medicines found</h2>
          <p className="text-gray-600 mb-6">
            Start by scanning a prescription or adding a medicine manually.
          </p>
          <Link to="/upload" className="btn-primary px-8 py-3">
            Add Medicine
          </Link>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Medicine</th>
                <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Strength</th>
                <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Form</th>
                <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Frequency</th>
                <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-sm font-medium text-gray-500 uppercase tracking-wider text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filtered.map((med) => (
                <tr key={med.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">{med.name}</span>
                      {med.brandName && <span className="text-xs text-gray-400 ml-1">({med.brandName})</span>}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">{med.strength || '—'}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">{med.dosageForm || '—'}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">{med.frequency || '—'}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[med.status] || STATUS_COLORS.confirmed}`}>
                      {med.status === 'pending_review' ? 'Needs Review' : med.status === 'confirmed' ? 'Active' : 'Rejected'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link to={`/confirm/${med.id}`} className="text-xs text-dawa-600 hover:underline">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
