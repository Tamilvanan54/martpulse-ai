import React, { useEffect, useState } from 'react';
import { Plus, Clock, CheckCircle2, XCircle, AlertCircle, Phone } from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatINR, getInitials } from '../utils/format';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  designation: 'Floor Staff',
  monthlySalary: 15000,
  shift: 'Morning (7AM-3PM)',
};

const Employees = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [markingId, setMarkingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const fetchEmployees = async () => {
    try {
      const { data } = await api.get('/employees');
      setEmployees(data.employees || []);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Failed to load staff.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const markAttendance = async (empId, status) => {
    setMarkingId(`${empId}-${status}`);
    try {
      await api.post(`/employees/${empId}/attendance`, {
        status,
        date: new Date().toISOString().slice(0, 10),
      });
      setFeedback({ type: 'success', msg: `Marked today's attendance as ${status}. Performance score updated.` });
      await fetchEmployees();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Attendance update failed.' });
    } finally {
      setMarkingId(null);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/employees', {
        ...form,
        monthlySalary: Number(form.monthlySalary),
      });
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setFeedback({ type: 'success', msg: 'New staff member added successfully.' });
      await fetchEmployees();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Could not add employee.' });
    } finally {
      setSaving(false);
    }
  };

  const scoreColor = (score) => {
    if (score >= 85) return 'bg-emerald-500';
    if (score >= 70) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  const todayKey = new Date().toISOString().slice(0, 10);

  if (loading) return <LoadingSpinner label="Loading team roster..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Employees & Attendance</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {employees.length} active staff · Payroll:{' '}
            <span className="font-semibold text-slate-700">
              {formatINR(employees.reduce((s, e) => s + (e.monthlySalary || 0), 0))}/month
            </span>
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Employee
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

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {employees.map((emp) => {
          const name = emp.userId?.name || emp.designation;
          const todayLog = (emp.attendanceLogs || []).find(
            (l) => new Date(l.date).toISOString().slice(0, 10) === todayKey
          );
          const { present = 0, late = 0, absent = 0 } = emp.summary || {};

          return (
            <div
              key={emp._id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 font-bold text-sm flex items-center justify-center shrink-0">
                      {getInitials(name)}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{name}</h3>
                      <p className="text-xs text-slate-500">{emp.designation}</p>
                    </div>
                  </div>
                  <Badge variant={emp.performanceScore >= 85 ? 'emerald' : emp.performanceScore >= 70 ? 'amber' : 'rose'}>
                    {emp.performanceScore}/100
                  </Badge>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{emp.shift}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {emp.userId?.phone || '—'}
                    </span>
                    <span className="font-bold text-slate-800">{formatINR(emp.monthlySalary)}/mo</span>
                  </div>
                </div>

                {/* Performance bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] font-semibold mb-1">
                    <span className="text-slate-500">Performance Score</span>
                    <span className="text-slate-800">{emp.performanceScore}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${scoreColor(emp.performanceScore)}`}
                      style={{ width: `${emp.performanceScore}%` }}
                    />
                  </div>
                </div>

                {/* Attendance pills */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="bg-emerald-50 rounded-xl py-1.5">
                    <p className="text-sm font-bold text-emerald-700">{present}</p>
                    <p className="text-[10px] font-medium text-emerald-600">Present</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl py-1.5">
                    <p className="text-sm font-bold text-amber-700">{late}</p>
                    <p className="text-[10px] font-medium text-amber-600">Late</p>
                  </div>
                  <div className="bg-rose-50 rounded-xl py-1.5">
                    <p className="text-sm font-bold text-rose-700">{absent}</p>
                    <p className="text-[10px] font-medium text-rose-600">Absent</p>
                  </div>
                </div>
              </div>

              {/* Mark today's attendance */}
              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-400 mb-2">
                  Mark Today ({todayLog ? `Currently: ${todayLog.status}` : 'Not marked'})
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { status: 'Present', icon: CheckCircle2, active: 'bg-emerald-600 text-white border-emerald-600' },
                    { status: 'Late', icon: AlertCircle, active: 'bg-amber-500 text-white border-amber-500' },
                    { status: 'Absent', icon: XCircle, active: 'bg-rose-600 text-white border-rose-600' },
                  ].map(({ status, icon: Icon, active }) => {
                    const isActive = todayLog?.status === status;
                    return (
                      <button
                        key={status}
                        onClick={() => markAttendance(emp._id, status)}
                        disabled={Boolean(markingId)}
                        className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                          isActive
                            ? active
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Employee Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New Staff Member"
        subtitle="Creates a linked login account automatically"
        size="sm"
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Designation</label>
              <select
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Cashier">Cashier</option>
                <option value="Floor Staff">Floor Staff</option>
                <option value="Delivery">Delivery</option>
                <option value="Store Manager">Store Manager</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Monthly Salary (₹)</label>
              <input
                required
                type="number"
                min="0"
                value={form.monthlySalary}
                onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Shift</label>
            <select
              value={form.shift}
              onChange={(e) => setForm({ ...form, shift: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Morning (7AM-3PM)">Morning (7AM-3PM)</option>
              <option value="Evening (3PM-11PM)">Evening (3PM-11PM)</option>
              <option value="General (9AM-6PM)">General (9AM-6PM)</option>
            </select>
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
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
            >
              {saving ? 'Adding...' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Employees;
