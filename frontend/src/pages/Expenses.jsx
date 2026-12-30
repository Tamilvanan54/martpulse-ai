import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, Receipt, Filter } from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatINR, formatDate, EXPENSE_CATEGORIES } from '../utils/format';

const EMPTY_FORM = {
  title: '',
  category: 'Electricity',
  amount: '',
  date: new Date().toISOString().slice(0, 10),
  notes: '',
};

const CAT_BADGE = {
  Electricity: 'amber',
  Salary: 'indigo',
  Rent: 'slate',
  Supplier: 'sky',
  Wastage: 'rose',
  Maintenance: 'emerald',
};

const Expenses = () => {
  const [data, setData] = useState({ expenses: [], total: 0, byCategory: {} });
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [month, setMonth] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const params = {};
      if (category !== 'All') params.category = category;
      if (month) params.month = month;
      const res = await api.get('/expenses', { params });
      setData(res.data);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Failed to load expenses.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [category, month]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (exp) => {
    setEditing(exp);
    setForm({
      title: exp.title,
      category: exp.category,
      amount: exp.amount,
      date: new Date(exp.date).toISOString().slice(0, 10),
      notes: exp.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, amount: Number(form.amount) };
      if (editing) {
        await api.put(`/expenses/${editing._id}`, payload);
        setFeedback({ type: 'success', msg: 'Expense updated.' });
      } else {
        await api.post('/expenses', payload);
        setFeedback({ type: 'success', msg: 'Expense recorded. Spike detection checked automatically.' });
      }
      setModalOpen(false);
      await fetchExpenses();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp) => {
    if (!window.confirm(`Delete expense "${exp.title}"?`)) return;
    try {
      await api.delete(`/expenses/${exp._id}`);
      await fetchExpenses();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Delete failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Expenses & Outflows</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track rent, payroll, utilities, supplier restocks, wastage & maintenance
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Expense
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

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="col-span-2 sm:col-span-4 lg:col-span-1 bg-gradient-to-br from-slate-900 to-indigo-900 text-white rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] uppercase tracking-wider text-indigo-200 font-semibold">Total Spend</p>
          <p className="text-xl font-extrabold mt-1">{formatINR(data.total)}</p>
        </div>
        {EXPENSE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(category === cat ? 'All' : cat)}
            className={`text-left rounded-2xl p-3.5 border transition-all bg-white ${
              category === cat
                ? 'border-indigo-500 ring-2 ring-indigo-100'
                : 'border-slate-200/80 hover:border-slate-300'
            }`}
          >
            <p className="text-[11px] font-semibold text-slate-500 truncate">{cat}</p>
            <p className="text-base font-bold text-slate-900 mt-1">{formatINR(data.byCategory?.[cat] || 0)}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center gap-3">
        <Filter className="w-4 h-4 text-slate-400" />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="All">All Categories</option>
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        />
        {(category !== 'All' || month) && (
          <button
            onClick={() => {
              setCategory('All');
              setMonth('');
            }}
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading expenses..." />
        ) : data.expenses.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">
            <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            No expenses found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Expense Title</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.expenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{exp.title}</td>
                    <td className="py-3 px-3">
                      <Badge variant={CAT_BADGE[exp.category] || 'slate'}>{exp.category}</Badge>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">{formatDate(exp.date)}</td>
                    <td className="py-3 px-3 text-xs text-slate-500 max-w-xs truncate">{exp.notes || '—'}</td>
                    <td className="py-3 px-3 text-right font-bold text-slate-900">{formatINR(exp.amount)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(exp)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(exp)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Expense' : 'Record New Expense'}
        subtitle="Sudden category jumps (>25% vs prev month) auto-trigger alerts"
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Monthly Electricity Bill"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹) *</label>
              <input
                required
                type="number"
                min="1"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional description or invoice reference"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Update' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Expenses;
