import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Receipt,
  Users,
  UserCheck,
  Bell,
  Sparkles,
  LogOut,
  Menu,
  X,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/format';
import api from '../api/axios';
import AICopilotDrawer from './AICopilotDrawer';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner', 'manager', 'cashier'] },
  { to: '/pos', label: 'POS Billing', icon: ShoppingCart, roles: ['owner', 'manager', 'cashier'] },
  { to: '/inventory', label: 'Inventory', icon: Package, roles: ['owner', 'manager', 'cashier'] },
  { to: '/expenses', label: 'Expenses', icon: Receipt, roles: ['owner', 'manager'] },
  { to: '/employees', label: 'Employees', icon: UserCheck, roles: ['owner', 'manager'] },
  { to: '/customers', label: 'Customers', icon: Users, roles: ['owner', 'manager', 'cashier'] },
  { to: '/alerts', label: 'Alerts', icon: Bell, roles: ['owner', 'manager', 'cashier'], badge: true },
];

const Layout = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const fetchAlertCount = async () => {
      try {
        const { data } = await api.get('/alerts');
        setAlertCount(data.activeCount || 0);
      } catch {
        // silent fail for header badge
      }
    };
    fetchAlertCount();
    const interval = setInterval(fetchAlertCount, 60000);
    return () => clearInterval(interval);
  }, [location.pathname]);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-slate-900 flex items-center justify-center shadow-sm">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-slate-900 tracking-tight text-base">
                MartPulse <span className="text-indigo-600">AI</span>
              </span>
              <p className="text-[10px] font-medium text-slate-400 -mt-0.5">Smart Retail OS</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-sm shadow-indigo-100/60'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </span>
              {badge && alertCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 text-rose-700">
                  {alertCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Ask AI sidebar promo */}
        <div className="p-3">
          <button
            onClick={() => setCopilotOpen(true)}
            className="w-full p-3.5 rounded-2xl bg-gradient-to-br from-indigo-600 to-slate-900 text-white text-left hover:opacity-95 transition-opacity shadow-md shadow-indigo-200"
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Sparkles className="w-4 h-4 text-amber-300" />
              Ask MartPulse AI
            </div>
            <p className="text-[11px] text-indigo-100 mt-1 leading-snug">
              Instant answers from live store sales, stock & expenses.
            </p>
          </button>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
              <p className="text-[11px] capitalize font-medium text-indigo-600">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-20 px-4 lg:px-8 flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-400">Supermarket Operations Suite</p>
              <p className="text-sm font-bold text-slate-800 -mt-0.5">
                Welcome back, {user?.name?.split(' ')[0]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setCopilotOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">AI Copilot</span>
            </button>
            <NavLink
              to="/alerts"
              className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors"
              title="Active Alerts"
            >
              <Bell className="w-4 h-4" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        {/* Page view */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet context={{ openCopilot: () => setCopilotOpen(true) }} />
        </main>
      </div>

      {/* Floating AI Copilot button (bottom right) */}
      <button
        onClick={() => setCopilotOpen(true)}
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-indigo-600 to-slate-900 text-white font-semibold text-sm shadow-xl shadow-indigo-300/60 hover:scale-105 active:scale-95 transition-transform no-print"
      >
        <Sparkles className="w-4 h-4 text-amber-300" />
        <span>Ask AI</span>
      </button>

      {/* AI Copilot Drawer */}
      <AICopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  );
};

export default Layout;
