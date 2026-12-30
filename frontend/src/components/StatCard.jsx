import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

const ICON_STYLES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
};

const StatCard = ({ title, value, icon: Icon, color = 'indigo', trendPct, trendLabel, subtext, invertTrend = false }) => {
  const hasTrend = trendPct !== undefined && trendPct !== null;
  const isPositive = hasTrend && trendPct >= 0;
  const isGood = invertTrend ? !isPositive : isPositive;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tracking-tight">{value}</p>
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${ICON_STYLES[color] || ICON_STYLES.indigo}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center flex-wrap gap-2">
        {hasTrend && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
              isGood ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {isPositive ? '+' : ''}
            {trendPct}%
          </span>
        )}
        <span className="text-xs text-slate-500">{trendLabel || subtext}</span>
      </div>
    </div>
  );
};

export default StatCard;
