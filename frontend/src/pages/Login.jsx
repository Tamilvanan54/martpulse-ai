import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Sparkles, ArrowRight, ShieldCheck, BarChart3, Zap, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { role: 'Owner', email: 'owner@martpulse.in', password: 'password123', desc: 'Full access & analytics' },
  { role: 'Manager', email: 'manager@martpulse.in', password: 'password123', desc: 'Inventory, staff & expenses' },
  { role: 'Cashier', email: 'cashier@martpulse.in', password: 'password123', desc: 'POS billing & customers' },
];

const Login = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('owner@martpulse.in');
  const [password, setPassword] = useState('password123');
  const [role, setRole] = useState('owner');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, password, role });
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please check backend server & credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const autofill = (acc) => {
    setMode('login');
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center">
            <Store className="w-6 h-6 text-indigo-300" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">MartPulse AI</h1>
            <p className="text-xs text-indigo-200">Intelligent Retail Operations System</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-indigo-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Built for Modern Supermarkets
          </div>
          <h2 className="text-4xl font-extrabold leading-tight">
            Turn daily billing & stock data into sharper decisions.
          </h2>
          <p className="text-indigo-200/90 text-sm leading-relaxed">
            Monitor real-time profit, spot expiring batches before they become wastage, automate low-stock alerts, and ask an AI Business Copilot grounded strictly in your live store numbers.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            {[
              { icon: BarChart3, label: 'MongoDB Aggregation Analytics & 30-Day MoM Trends' },
              { icon: Zap, label: 'Fast GST-Ready POS with Auto Stock & Alert Updates' },
              { icon: ShieldCheck, label: 'Role-Based Access (Owner, Manager, Cashier)' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3 text-sm text-indigo-100">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-amber-300" />
                </div>
                {label}
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-indigo-300/80">
          MartPulse AI · MERN Stack + Context-Aware Retail Copilot
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-slate-900 flex items-center justify-center">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                MartPulse <span className="text-indigo-600">AI</span>
              </h1>
              <p className="text-xs text-slate-500">Intelligent Retail Operations</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/60 p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {mode === 'login' ? 'Access your supermarket command center' : 'Set up a new MartPulse AI user'}
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@martpulse.in"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm bg-white"
                  >
                    <option value="owner">Owner</option>
                    <option value="manager">Manager</option>
                    <option value="cashier">Cashier</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-md shadow-indigo-200"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    {mode === 'login' ? 'Sign In to Dashboard' : 'Create Account'}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                }}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {mode === 'login' ? 'Need an account? Register here' : 'Already have an account? Sign in'}
              </button>
            </div>

            {/* Demo credential cards */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Quick Demo Credentials (Click to fill)
              </p>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => autofill(acc)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors text-left"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{acc.role}</p>
                      <p className="text-[11px] text-slate-500">{acc.email}</p>
                    </div>
                    <span className="text-[11px] font-medium text-indigo-600">{acc.desc}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 mt-2 text-center">
                Password for all demo accounts: <code className="font-mono text-slate-600">password123</code>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
