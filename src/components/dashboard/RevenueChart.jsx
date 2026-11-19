import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';

/**
 * 7-Day Demo Revenue Data
 */
const REVENUE_DATA_7D = [
  { day: 'Thu', date: '13 Nov', revenue: 18400, orders: 36 },
  { day: 'Fri', date: '14 Nov', revenue: 24200, orders: 45 },
  { day: 'Sat', date: '15 Nov', revenue: 29800, orders: 58 },
  { day: 'Sun', date: '16 Nov', revenue: 22100, orders: 42 },
  { day: 'Mon', date: '17 Nov', revenue: 21500, orders: 39 },
  { day: 'Tue', date: '18 Nov', revenue: 26900, orders: 51 },
  { day: 'Wed', date: '19 Nov', revenue: 25450, orders: 48 }, // Today
];

/**
 * Enterprise SaaS Revenue Chart Component
 */
export default function RevenueChart() {
  const [activePoint, setActivePoint] = useState(REVENUE_DATA_7D[REVENUE_DATA_7D.length - 1]);
  const [timeRange, setTimeRange] = useState('7d');

  const maxRevenue = Math.max(...REVENUE_DATA_7D.map((d) => d.revenue));
  const minRevenue = Math.min(...REVENUE_DATA_7D.map((d) => d.revenue));

  // SVG Geometry calculations
  const width = 600;
  const height = 180;
  const paddingX = 40;
  const paddingY = 20;

  const points = REVENUE_DATA_7D.map((item, index) => {
    const x = paddingX + (index / (REVENUE_DATA_7D.length - 1)) * (width - paddingX * 2);
    const normalizedY = (item.revenue - minRevenue * 0.7) / (maxRevenue * 1.15 - minRevenue * 0.7);
    const y = height - paddingY - normalizedY * (height - paddingY * 2);
    return { ...item, x, y };
  });

  const pathD = points.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = points[i - 1];
    const cp1x = prev.x + (p.x - prev.x) / 2;
    const cp2x = prev.x + (p.x - prev.x) / 2;
    return `${acc} C ${cp1x} ${prev.y}, ${cp2x} ${p.y}, ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      {/* Chart Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">Revenue Overview</h2>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200/60">
              POS Gross
            </span>
          </div>
          <p className="text-xs text-slate-500">Weekly sales trends and transaction velocity (demo)</p>
        </div>

        {/* Time range selector pills */}
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 self-start sm:self-auto text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTimeRange('7d')}
            className={`rounded-lg px-2.5 py-1 transition-colors ${
              timeRange === '7d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            7 Days
          </button>
          <button
            type="button"
            onClick={() => setTimeRange('30d')}
            className={`rounded-lg px-2.5 py-1 transition-colors ${
              timeRange === '30d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            30 Days
          </button>
        </div>
      </div>

      {/* Metric Callouts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 pb-2 border-b border-slate-100">
        <div>
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Active Hover Date
          </p>
          <p className="text-lg font-bold text-slate-900 mt-0.5">
            {activePoint ? activePoint.date : 'Today'}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Day Gross Revenue
          </p>
          <p className="text-lg font-bold text-blue-600 font-mono mt-0.5">
            ৳{activePoint ? activePoint.revenue.toLocaleString() : '25,450'}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Velocity Trend
          </p>
          <div className="flex items-center gap-1 text-emerald-600 font-bold text-sm mt-1">
            <TrendingUp className="h-4 w-4" />
            <span>+14.2% vs last week</span>
          </div>
        </div>
      </div>

      {/* Responsive SVG Chart */}
      <div className="relative pt-4 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-44 overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid lines */}
          <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3" />
          <line x1={paddingX} y1={height / 2} x2={width - paddingX} y2={height / 2} stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3" />
          <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} stroke="#F1F5F9" strokeWidth="1" />

          {/* Area Fill */}
          <path d={areaD} fill="url(#revenueGradient)" />

          {/* Trend Line */}
          <path
            d={pathD}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {points.map((p, i) => {
            const isSelected = activePoint && activePoint.day === p.day;
            return (
              <g
                key={i}
                className="cursor-pointer group"
                onMouseEnter={() => setActivePoint(p)}
                onClick={() => setActivePoint(p)}
              >
                {/* Vertical guide line on hover */}
                {isSelected && (
                  <line
                    x1={p.x}
                    y1={paddingY}
                    x2={p.x}
                    y2={height - paddingY}
                    stroke="#94A3B8"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                )}
                {/* Outer ring */}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isSelected ? 6 : 4}
                  className={`transition-all duration-150 ${
                    isSelected ? 'fill-blue-600 stroke-white stroke-2' : 'fill-white stroke-blue-600 stroke-2'
                  }`}
                />
              </g>
            );
          })}
        </svg>

        {/* X-Axis Day Labels */}
        <div className="flex justify-between px-6 pt-2 text-[11px] font-semibold text-slate-500">
          {REVENUE_DATA_7D.map((item) => (
            <button
              type="button"
              key={item.day}
              onClick={() => setActivePoint(item)}
              className={`transition-colors ${
                activePoint && activePoint.day === item.day
                  ? 'text-blue-600 font-bold'
                  : 'hover:text-slate-800'
              }`}
            >
              {item.day}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
