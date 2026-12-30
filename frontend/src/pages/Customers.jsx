import React, { useEffect, useState } from 'react';
import { Plus, Search, IndianRupee, Users, Award, Wallet } from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatINR, formatDate, getInitials } from '../utils/format';

const Customers = () => {
  const [data, setData] = useState({ customers: [], totalPendingDue: 0, repeatBuyers: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [duesOnly, setDuesOnly] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', pendingDue: 0 });
  const [settleCustomer, setSettleCustomer] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [feedback, setFeedback] = useState(null);

  const fetchCustomers = async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (duesOnly) params.duesOnly = 'true';
      const res = await api.get('/customers', { params });
      setData(res.data);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Failed to load customers.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [duesOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCustomers();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/customers', {
        name: form.name,
        phone: form.phone,
        pendingDue: Number(form.pendingDue) || 0,
      });
      setAddOpen(false);
      setForm({ name: '', phone: '', pendingDue: 0 });
      setFeedback({ type: 'success', msg: 'Customer added successfully.' });
      await fetchCustomers();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Failed to add customer.' });
    }
  };

  const handleSettle = async (e) => {
    e.preventDefault();
    if (!settleCustomer) return;
    try {
      await api.put(`/customers/${settleCustomer._id}`, {
        paymentAmount: Number(paymentAmount),
      });
      setSettleCustomer(null);
      setPaymentAmount('');
      setFeedback({ type: 'success', msg: 'Payment recorded and pending due updated.' });
      await fetchCustomers();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Settlement failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Customers & Dues</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track loyal repeat shoppers, lifetime spend & pending credit balances
          </p>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <span>{feedback.msg}</span>
          <button onClick={() => setFeedback(null)} className="font-bold">×</button>
        </div>
      )}

      {/* Mini KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Customers</p>
            <p className="text-xl font-extrabold text-slate-900">{data.customers.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Repeat Buyers (3+ visits)</p>
            <p className="text-xl font-extrabold text-slate-900">{data.repeatBuyers}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Pending Dues</p>
            <p className="text-xl font-extrabold text-rose-600">{formatINR(data.totalPendingDue)}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center"
      >
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name or phone..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer">
          <input
            type="checkbox"
            checked={duesOnly}
            onChange={(e) => setDuesOnly(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Show pending dues only
        </label>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
        >
          Search
        </button>
      </form>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading customers..." />
        ) : data.customers.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">No customers found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-3">Phone</th>
                  <th className="py-3 px-3 text-right">Visits</th>
                  <th className="py-3 px-3 text-right">Total Spent</th>
                  <th className="py-3 px-3 text-right">Pending Due</th>
                  <th className="py-3 px-3">Last Visit</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.customers.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(c.name)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{c.name}</p>
                          {c.visitCount >= 8 && <Badge variant="emerald">VIP</Badge>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600">{c.phone}</td>
                    <td className="py-3 px-3 text-right font-semibold text-slate-700">{c.visitCount}</td>
                    <td className="py-3 px-3 text-right font-bold text-slate-900">{formatINR(c.totalSpent)}</td>
                    <td className="py-3 px-3 text-right">
                      {c.pendingDue > 0 ? (
                        <Badge variant="rose">{formatINR(c.pendingDue)}</Badge>
                      ) : (
                        <Badge variant="emerald">Cleared</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500">{formatDate(c.lastVisit)}</td>
                    <td className="py-3 px-4 text-right">
                      {c.pendingDue > 0 ? (
                        <button
                          onClick={() => {
                            setSettleCustomer(c);
                            setPaymentAmount(String(c.pendingDue));
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                        >
                          <IndianRupee className="w-3 h-3" /> Collect
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add New Customer" size="sm">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number *</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Opening Pending Due (₹)</label>
            <input
              type="number"
              min="0"
              value={form.pendingDue}
              onChange={(e) => setForm({ ...form, pendingDue: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Settle Due Modal */}
      <Modal
        open={Boolean(settleCustomer)}
        onClose={() => setSettleCustomer(null)}
        title="Collect Pending Due"
        subtitle={settleCustomer ? `${settleCustomer.name} · Current Due: ${formatINR(settleCustomer.pendingDue)}` : ''}
        size="sm"
      >
        <form onSubmit={handleSettle} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Received (₹)</label>
            <input
              required
              type="number"
              min="1"
              max={settleCustomer?.pendingDue || 100000}
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSettleCustomer(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold">
              Record Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Customers;
