import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AlertCircle, Bell, Phone, CheckCircle, ShieldAlert, Clock, Mail } from 'lucide-react';
import { alertService } from '../services/alertService';

const TYPE_CONFIG = {
  missed_dose: { label: 'Missed Dose', icon: AlertCircle, color: 'text-red-600 bg-red-50' },
  duplicate_ingredient: { label: 'Duplicate Ingredient', icon: ShieldAlert, color: 'text-orange-600 bg-orange-50' },
  low_confidence: { label: 'Low Confidence', icon: Clock, color: 'text-amber-600 bg-amber-50' },
  ocr_failure: { label: 'OCR Failure', icon: AlertCircle, color: 'text-red-600 bg-red-50' },
};

const DEFAULT_TYPE_CONFIG = { label: 'Alert', icon: AlertCircle, color: 'text-gray-600 bg-gray-100' };
const DEFAULT_STATUS_CONFIG = { label: 'Sent', color: 'bg-blue-100 text-blue-700' };

const STATUS_CONFIG = {
  sent: { label: 'Sent', color: 'bg-blue-100 text-blue-700' },
  acknowledged: { label: 'Acknowledged', color: 'bg-green-100 text-green-700' },
  resolved: { label: 'Resolved', color: 'bg-gray-100 text-gray-700' },
};

export default function Alerts() {
  const { household } = useAuth();
  const [filter, setFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [error, setError] = useState(null);

  const householdId = household?.id || household?.householdId;

  useEffect(() => {
    let mounted = true;
    const loadAlerts = async () => {
      if (!householdId) return;
      setAlertsLoading(true);
      setError(null);
      try {
        const result = await alertService.list({ householdId });
        if (mounted && result && Array.isArray(result.items)) {
          setAlerts(
            result.items.map((a) => ({
              id: a.alertId || a.id,
              createdAt: a.createdAt,
              type: a.type || 'missed_dose',
              title: a.title || (TYPE_CONFIG[a.type]?.label || 'Alert'),
              message: a.message || '',
              time: a.time || (a.createdAt ? new Date(a.createdAt).toLocaleString() : ''),
              status: a.status || 'sent',
              channel: a.channel || 'In-app',
              severity: a.severity || (a.type === 'missed_dose' ? 'high' : a.type === 'duplicate_ingredient' ? 'medium' : 'low'),
            }))
          );
        }
      } catch (err) {
        setError(err.message || 'Failed to load alerts');
      } finally {
        if (mounted) setAlertsLoading(false);
      }
    };
    loadAlerts();
    return () => { mounted = false; };
  }, [householdId]);

  const handleAcknowledge = async (alert) => {
    try {
      await alertService.acknowledge(alert.id, { createdAt: alert.createdAt });
    } catch (err) {
      setError(err.message || 'Failed to acknowledge alert');
    }
  };

  const handleResolve = async (alert) => {
    try {
      await alertService.resolve(alert.id, { createdAt: alert.createdAt });
    } catch (err) {
      setError(err.message || 'Failed to resolve alert');
    }
  };

  const filteredAlerts = filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter);

  if (alertsLoading && alerts.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading alerts...</p>
        </div>
      </div>
    );
  }

  if (error && alerts.length === 0) {
    return (
      <div className="max-w-md mx-auto py-12 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to load alerts</h2>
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
          <h1 className="text-3xl font-bold text-gray-900 mb-1">Alerts & Notifications</h1>
          <p className="text-gray-600">Missed doses, duplicate warnings, and system alerts</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg border text-sm font-medium transition-colors ${
              viewMode === 'list' ? 'bg-dawa-600 text-white border-dawa-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            <Bell className="w-4 h-4 mr-2" />
            List
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`p-2 rounded-lg border text-sm font-medium transition-colors ${
              viewMode === 'cards' ? 'bg-dawa-600 text-white border-dawa-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            <ShieldAlert className="w-4 h-4 mr-2" />
            Cards
          </button>
        </div>
      </div>

      {alerts.length === 0 && (
        <div className="text-center py-20">
          <Bell className="w-16 h-16 text-gray-300 mx-auto mb-6" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">No alerts</h2>
          <p className="text-gray-600 mb-8 max-w-md mx-auto">
            All clear! No missed doses or warnings at the moment.
          </p>
        </div>
      )}

      {alerts.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCardAlerts label="Total Alerts" value={alerts.length} color="text-gray-600" />
            <StatCardAlerts label="Unresolved" value={alerts.filter((a) => a.status !== 'resolved').length} color="text-red-600" />
            <StatCardAlerts label="High Priority" value={alerts.filter((a) => a.severity === 'high').length} color="text-orange-600" />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {[
              { value: 'all', label: 'All' },
              { value: 'high', label: 'High Priority' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ].map((item) => (
              <button
                key={item.value}
                onClick={() => setFilter(item.value)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  filter === item.value
                    ? 'bg-dawa-600 text-white border-dawa-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {viewMode === 'list' ? (
              <div className="divide-y divide-gray-200">
                {filteredAlerts.map((alert) => {
                  const typeConfig = TYPE_CONFIG[alert.type] || DEFAULT_TYPE_CONFIG;
                  const statusConfig = STATUS_CONFIG[alert.status] || DEFAULT_STATUS_CONFIG;
                  return (
                    <div key={alert.id} className="px-6 py-4 flex items-center justify-between group hover:bg-gray-50">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${typeConfig.color}`}>
                          <typeConfig.icon className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{alert.title}</p>
                          <p className="text-sm text-gray-600">{alert.message}</p>
                          <div className="flex items-center gap-3 mt-2 text-xs">
                            <span className="text-gray-500">{alert.time}</span>
                            <span className="text-gray-500">•</span>
                            <span className="text-gray-500">{alert.channel}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${statusConfig.color}`}>
                          {statusConfig.label}
                        </span>
                        {alert.status === 'sent' && (
                          <button
                            type="button"
                            onClick={() => handleAcknowledge(alert)}
                            className="text-xs font-medium text-dawa-600 hover:text-dawa-800"
                          >
                            Acknowledge
                          </button>
                        )}
                        {alert.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => handleResolve(alert)}
                            className="text-xs font-medium text-green-600 hover:text-green-800"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
                {filteredAlerts.map((alert) => {
                  const typeConfig = TYPE_CONFIG[alert.type] || DEFAULT_TYPE_CONFIG;
                  const statusConfig = STATUS_CONFIG[alert.status] || DEFAULT_STATUS_CONFIG;
                  return (
                    <div key={alert.id} className="medical-card p-5 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${typeConfig.color}`}>
                          <typeConfig.icon className="w-3 h-3 mr-1" />
                          {typeConfig.label}
                        </span>
                        <span className={`px-2 py-1 rounded text-xs font-medium ${statusConfig.color}`}>
                          {statusConfig.label}
                        </span>
                      </div>
                      <h3 className="font-semibold text-gray-900 mb-1">{alert.title}</h3>
                      <p className="text-sm text-gray-600 mb-3">{alert.message}</p>
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>{alert.time} • {alert.channel}</span>
                        <div className="flex gap-1">
                          <button className="p-1.5 text-gray-400 hover:text-gray-600">
                            <Phone className="w-3 h-3" />
                          </button>
                          <button className="p-1.5 text-gray-400 hover:text-gray-600">
                            <Mail className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Escalation Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <h3 className="font-medium text-blue-900 mb-1">How Escalation Works</h3>
                <p className="text-sm text-blue-700 mb-3">
                  When a dose is missed, Dawai Saathi waits 30 minutes for confirmation. If no response, it automatically escalates to the designated family caregiver via email or SMS.
                </p>
                <ul className="text-sm text-blue-700 space-y-1 list-disc pl-5">
                  <li>Step 1: Reminder sent at scheduled time</li>
                  <li>Step 2: 30-minute confirmation window</li>
                  <li>Step 3: Escalation to caregiver if unconfirmed</li>
                  <li>Step 4: Caregiver acknowledges and resolves</li>
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCardAlerts({ label, value, color }) {
  return (
    <div className="p-4 bg-white rounded-xl border border-gray-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{label}</p>
          <span className="text-2xl font-bold text-gray-900">{value}</span>
        </div>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${color.replace('text', 'bg') + '-100'} ${color}`}>
          <AlertCircle className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
