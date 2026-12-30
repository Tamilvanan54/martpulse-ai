import React from 'react';
import { Loader2 } from 'lucide-react';

const LoadingSpinner = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-14 text-slate-500 gap-3">
    <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
    <span className="text-sm font-medium">{label}</span>
  </div>
);

export default LoadingSpinner;
