import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  PackageX,
  Clock,
  TrendingUp,
  UserX,
  RefreshCw,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatDateTime } from '../utils/format';

const TYPE_META = {
  LOW_STOCK: { label: 'Low Stock', icon: PackageX, variant: 'rose' },
  EXPIRY_SOON: { label: 'Expiry Soon', icon: Clock, variant: 'amber' },
  EXPENSE_SPIKE: { label: 'Expense Spike', icon: TrendingUp, variant: 'indigo' },
  STAFF_ISSUE: { label: 'Staff Issue', icon: UserX, variant: 'sky' },
};

const Alerts = () => {
  const { isManagerOrOwner } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [typeFilter, setTypeFilter] = useState('All');
  const [scanning, setScanning] = useState(false);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/alerts', {
        params: {
          includeResolved: includeResolved ? 'true' : 'false',
          type: typeFilter,
        },
      });
      setAlerts(data.alerts || []);
    } catch (err) {
      console.error('Failed to load alerts', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [includeResolved, typeFilter]);

  const handleResolve = async (id) => {
    try {
      await api.patch(`/alerts/${id}/resolve`);
      await fetchAlerts();
    } catch (err) {
      console.error('Resolve error', err);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    try {
      await api.post('/alerts/scan');
      await fetchAlerts();
    } catch (err) {
      console.error('Scan error', err);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Operational Alerts Center</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Automated monitoring for low stock, upcoming expiry, expense spikes & attendance issues
          </p>
        </div>
        {isManagerOrOwner && (
          <button
            onClick={handleScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning Store...' : 'Run Live Health Scan'}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {['All', 'LOW_STOCK', 'EXPIRY_SOON', 'EXPENSE_SPIKE', 'STAFF_ISSUE'].map((type) => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                typeFilter === type
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {type === 'All' ? 'All Alerts' : TYPE_META[type]?.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={includeResolved}
            onChange={(e) => setIncludeResolved(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Show resolved alerts
        </label>
      </div>

      {/* Alerts List */}
      {loading ? (
        <LoadingSpinner label="Checking alerts..." />
      ) : alerts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">All clear!</h3>
          <p className="text-sm text-slate-500 mt-1">No unresolved operational alerts match this filter.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const meta = TYPE_META[alert.type] || { label: alert.type, icon: Bell, variant: 'slate' };
            const Icon = meta.icon;
            return (
              <div
                key={alert._id}
                className={`bg-white rounded-2xl border p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  alert.isResolved
                    ? 'opacity-65 border-slate-200'
                    : alert.severity === 'high'
                      ? 'border-rose-200 bg-rose-50/20'
                      : 'border-amber-200/80'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      alert.isResolved
                        ? 'bg-slate-100 text-slate-400'
                        : alert.severity === 'high'
                          ? 'bg-rose-100 text-rose-600'
                          : 'bg-amber-100 text-amber-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <Badge variant={alert.severity === 'high' ? 'rose' : 'amber'}>
                        {alert.severity.toUpperCase()}
                      </Badge>
                      {alert.isResolved && <Badge variant="emerald">Resolved</Badge>}
                      <span className="text-[11px] text-slate-400">{formatDateTime(alert.createdAt)}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-800 mt-1.5">{alert.message}</p>
                  </div>
                </div>

                {!alert.isResolved && isManagerOrOwner && (
                  <button
                    onClick={() => handleResolve(alert._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold shrink-0 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Resolved
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Alerts;
