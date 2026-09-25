import React from 'react';
import { cn } from '../utils/cn';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  trendUp?: boolean;
  subtitle?: string;
  accentColor?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  trend,
  trendUp,
  subtitle,
  accentColor = '#8B0000',
}) => {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-zinc-100 flex flex-col gap-3 hover:shadow-md hover:border-zinc-200/80 transition-all duration-300 group">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">{title}</p>
          <p className="text-3xl font-bold text-zinc-900 mt-1 tracking-tight">{value}</p>
        </div>
        {/* Interactive icon with rich hover effects */}
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 cursor-pointer transition-all duration-300 ease-out hover:scale-110 hover:-translate-y-1 hover:rotate-3 active:scale-95 group/icon"
          style={{
            backgroundColor: accentColor + '18',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = accentColor + '28';
            e.currentTarget.style.boxShadow = `0 10px 20px -4px ${accentColor}45`;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = accentColor + '18';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <span
            className="transition-transform duration-300 group-hover/icon:scale-115 group-hover:scale-105"
            style={{ color: accentColor }}
          >
            {icon}
          </span>
        </div>
      </div>
      {(trend || subtitle) && (
        <div className="flex items-center gap-1.5">
          {trend && (
            <span
              className={cn(
                'text-xs font-semibold px-1.5 py-0.5 rounded-md transition-transform group-hover:scale-105',
                trendUp
                  ? 'bg-green-50 text-green-600'
                  : 'bg-red-50 text-red-600'
              )}
            >
              {trendUp ? '↑' : '↓'} {trend}
            </span>
          )}
          {subtitle && <span className="text-xs text-zinc-400">{subtitle}</span>}
        </div>
      )}
    </div>
  );
};
