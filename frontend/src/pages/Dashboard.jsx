import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  IndianRupee,
  TrendingUp,
  PackageX,
  BellRing,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  RefreshCw,
  ShoppingCart,
  TrendingDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../api/axios';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatINR } from '../utils/format';

const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'];

const Dashboard = () => {
  const { openCopilot } = useOutletContext() || {};
  const [analytics, setAnalytics] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [analyticsRes, alertsRes] = await Promise.all([
        api.get('/analytics'),
        api.get('/alerts'),
      ]);
      setAnalytics(analyticsRes.data);
      setAlerts(alertsRes.data.alerts || []);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) return <LoadingSpinner label="Aggregating live store analytics..." />;

  const kpis = analytics?.kpis || {};
  const highAlerts = alerts.filter((a) => a.severity === 'high');
  const topProducts = (analytics?.topProducts || []).map((p) => ({
    ...p,
    shortName: p.name.length > 18 ? `${p.name.slice(0, 18)}…` : p.name,
  }));
  const expensePie = analytics?.expenseBreakdown || [];
  const dailyTrend = analytics?.dailyTrend || [];
  const slowMoving = analytics?.slowMovingProducts || [];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Executive Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {analytics?.period || 'Live store performance snapshot'} · {kpis.totalOrders || 0} invoices billed
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/pos"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            New Sale (POS)
          </Link>
        </div>
      </div>

      {/* Immediate Attention Banner */}
      {alerts.length > 0 && (
        <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-orange-50 border border-amber-200/90 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900">Immediate Attention Required</h2>
                <Badge variant="rose">{highAlerts.length} high priority</Badge>
                <Badge variant="amber">{alerts.length} total active</Badge>
              </div>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                {highAlerts[0]?.message || alerts[0]?.message}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {openCopilot && (
              <button
                onClick={openCopilot}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ask AI Why
              </button>
            )}
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              View Alerts
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="30-Day Revenue"
          value={formatINR(kpis.totalRevenue)}
          icon={IndianRupee}
          color="indigo"
          trendPct={kpis.revenueGrowthPct}
          trendLabel="vs prev 30d"
        />
        <StatCard
          title="Net Profit"
          value={formatINR(kpis.netProfit)}
          icon={TrendingUp}
          color="emerald"
          trendPct={kpis.profitGrowthPct}
          trendLabel={`${kpis.profitMarginPct || 0}% margin`}
        />
        <StatCard
          title="Low Stock Items"
          value={kpis.lowStockCount || 0}
          icon={PackageX}
          color="amber"
          subtext={`${kpis.expiringSoonCount || 0} expiring in 14d`}
        />
        <StatCard
          title="Active Alerts"
          value={kpis.activeAlertsCount || 0}
          icon={BellRing}
          color="rose"
          subtext={`${formatINR(kpis.totalPendingDue)} pending dues`}
        />
      </div>

      {/* Main Chart Row: 30-day Revenue vs Expense */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Revenue vs Expenses (Last 30 Days)</h2>
            <p className="text-xs text-slate-500">
              Daily billing totals compared against recorded operational expenses
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Revenue
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Expense
            </span>
          </div>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dailyTrend} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                interval={4}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <Tooltip
                formatter={(value, name) => [formatINR(value), name === 'revenue' ? 'Revenue' : 'Expense']}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#4f46e5"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="expense"
                stroke="#f43f5e"
                strokeWidth={2}
                dot={false}
                strokeDasharray="4 4"
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary Charts: Top Products Bar + Expense Breakdown Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Top 5 Revenue Products</h2>
            <p className="text-xs text-slate-500">Highest grossing SKUs in the last 30 days</p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(value) => [formatINR(value), 'Revenue']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="revenue" fill="#4f46e5" radius={[0, 8, 8, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Expense Breakdown by Category</h2>
            <p className="text-xs text-slate-500">
              Total recorded: <span className="font-semibold text-slate-700">{formatINR(kpis.totalExpenses)}</span>
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={expensePie}
                  dataKey="total"
                  nameKey="category"
                  cx="50%"
                  cy="48%"
                  innerRadius={58}
                  outerRadius={96}
                  paddingAngle={3}
                >
                  {expensePie.map((entry, index) => (
                    <Cell key={entry.category} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatINR(value)}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  formatter={(value) => <span className="text-xs text-slate-700 font-medium">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom row: Slow-moving products & quick payment summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-amber-500" />
                Slow-Moving Products
              </h2>
              <p className="text-xs text-slate-500">Consider promos or bundling to unlock working capital</p>
            </div>
            <Link to="/inventory" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              Manage Stock →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2.5 pr-4">Product</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Units Sold</th>
                  <th className="py-2.5 px-3 text-right">In Stock</th>
                  <th className="py-2.5 pl-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slowMoving.map((p) => (
                  <tr key={p.productId} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-800">{p.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono">{p.sku}</p>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="slate">{p.category}</Badge>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-amber-600">{p.unitsSold}</td>
                    <td className="py-3 px-3 text-right text-slate-600">{p.stockQty}</td>
                    <td className="py-3 pl-3 text-right font-medium text-slate-800">{formatINR(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Payment Mode Mix</h2>
            <p className="text-xs text-slate-500 mb-4">Last 30 days billing split</p>
            <div className="space-y-3">
              {(analytics?.paymentModes || []).map((pm) => {
                const share =
                  kpis.totalRevenue > 0 ? Math.round((pm.total / kpis.totalRevenue) * 100) : 0;
                return (
                  <div key={pm.mode}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700">
                        {pm.mode} <span className="text-slate-400 font-normal">({pm.count} bills)</span>
                      </span>
                      <span className="font-bold text-slate-900">{formatINR(pm.total)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Avg. Order Value</span>
              <span className="font-bold text-slate-900">{formatINR(kpis.avgOrderValue)}</span>
            </div>
            <div className="flex items-center justify-between text-xs mt-1.5">
              <span className="text-slate-500">Active SKUs</span>
              <span className="font-bold text-slate-900">{kpis.totalProducts}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
