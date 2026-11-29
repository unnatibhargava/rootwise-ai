import { useState } from 'react';
import { Complaint, Department, RootCauseCategory } from '../types/rootwise';
import { DEPARTMENTS, ROOT_CAUSE_CATEGORIES } from '../data/seedData';

interface MonthlyPoint {
  month: string;
  total: number;
  repeat: number;
  firstTime: number;
  prevented: number;
}

export function ComplaintTrendChart({ data }: { data: MonthlyPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 560;
  const height = 220;
  const pad = { top: 20, right: 20, bottom: 30, left: 42 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxVal = Math.max(...data.map((d) => d.total), 100) * 1.1;
  const minVal = Math.max(0, Math.min(...data.map((d) => d.total)) * 0.65);

  const getX = (i: number) => pad.left + (i / Math.max(1, data.length - 1)) * innerW;
  const getY = (val: number) =>
    pad.top + innerH - ((val - minVal) / Math.max(1, maxVal - minVal)) * innerH;

  const points = data.map((d, i) => ({ x: getX(i), y: getY(d.total), ...d }));
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1]?.x ?? pad.left} ${
    pad.top + innerH
  } L ${points[0]?.x ?? pad.left} ${pad.top + innerH} Z`;

  const gridTicks = [0, 0.33, 0.66, 1].map((t) => {
    const val = Math.round(minVal + (maxVal - minVal) * (1 - t));
    const y = pad.top + innerH * t;
    return { val, y };
  });

  const active = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 overflow-visible">
        <defs>
          <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {gridTicks.map((g, idx) => (
          <g key={idx}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={g.y}
              y2={g.y}
              stroke="#1E293B"
              strokeDasharray="3 3"
            />
            <text
              x={pad.left - 8}
              y={g.y + 4}
              textAnchor="end"
              className="fill-[#94A3B8] text-[10px] font-mono tabular-nums"
            >
              {g.val}
            </text>
          </g>
        ))}

        <path d={areaPath} fill="url(#trendAreaGrad)" />
        <path d={linePath} fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {points.map((p, i) => (
          <g key={p.month}>
            <text
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-[#94A3B8] text-[11px] font-mono"
            >
              {p.month}
            </text>
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 6 : 4}
              className="transition-all duration-150 cursor-pointer"
              fill={hoverIdx === i ? '#F8FAFC' : '#38BDF8'}
              stroke="#0B1120"
              strokeWidth="2"
            />
            <rect
              x={p.x - innerW / Math.max(2, data.length * 2)}
              y={pad.top}
              width={innerW / Math.max(1, data.length)}
              height={innerH + 20}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          </g>
        ))}

        {active && (
          <g transform={`translate(${Math.min(width - 140, Math.max(pad.left, active.x - 56))}, ${Math.max(4, active.y - 50)})`}>
            <rect width="124" height="40" rx="6" fill="#0B1120" stroke="#334155" />
            <text x="10" y="16" className="fill-[#94A3B8] text-[10px] font-mono">
              {active.month} 2026
            </text>
            <text x="10" y="31" className="fill-[#F8FAFC] text-[11px] font-semibold font-mono tabular-nums">
              {active.total} total · {active.prevented} prev.
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function RepeatVsFirstChart({ data }: { data: MonthlyPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 560;
  const height = 220;
  const pad = { top: 20, right: 20, bottom: 30, left: 42 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxVal = Math.max(...data.map((d) => Math.max(d.firstTime, d.repeat)), 100) * 1.12;
  const getX = (i: number) => pad.left + (i / Math.max(1, data.length - 1)) * innerW;
  const getY = (val: number) => pad.top + innerH - (val / maxVal) * innerH;

  const firstPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.firstTime)}`)
    .join(' ');
  const repeatPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.repeat)}`)
    .join(' ');

  const active = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative w-full">
      <div className="flex items-center justify-end gap-5 mb-1 text-xs text-[#94A3B8]">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 bg-[#38BDF8] inline-block" />
          First-Time Complaints
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 bg-[#F59E0B] inline-block" />
          Repeat Complaints
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const val = Math.round(maxVal * (1 - t));
          const y = pad.top + innerH * t;
          return (
            <g key={idx}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#1E293B" strokeDasharray="3 3" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="fill-[#94A3B8] text-[10px] font-mono tabular-nums">
                {val}
              </text>
            </g>
          );
        })}

        <path d={firstPath} fill="none" stroke="#38BDF8" strokeWidth="2" />
        <path d={repeatPath} fill="none" stroke="#F59E0B" strokeWidth="2.5" />

        {data.map((d, i) => {
          const x = getX(i);
          return (
            <g key={d.month}>
              <text x={x} y={height - 8} textAnchor="middle" className="fill-[#94A3B8] text-[11px] font-mono">
                {d.month}
              </text>
              <circle cx={x} cy={getY(d.firstTime)} r={hoverIdx === i ? 5 : 3.5} fill="#38BDF8" />
              <circle cx={x} cy={getY(d.repeat)} r={hoverIdx === i ? 5.5 : 3.5} fill="#F59E0B" />
              <rect
                x={x - innerW / Math.max(2, data.length * 2)}
                y={pad.top}
                width={innerW / Math.max(1, data.length)}
                height={innerH + 20}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}

        {active && hoverIdx !== null && (
          <g transform={`translate(${Math.min(width - 160, Math.max(pad.left, getX(hoverIdx) - 70))}, 6)`}>
            <rect width="152" height="44" rx="6" fill="#0B1120" stroke="#334155" />
            <text x="10" y="17" className="fill-[#38BDF8] text-[10px] font-mono tabular-nums">
              First-Time: {active.firstTime}
            </text>
            <text x="10" y="33" className="fill-[#F59E0B] text-[10px] font-mono tabular-nums">
              Repeat: {active.repeat} ({((active.repeat / Math.max(1, active.total)) * 100).toFixed(1)}%)
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function RootCauseDonutChart({
  data,
}: {
  data: { category: RootCauseCategory; count: number }[];
}) {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const colors = ['#10B981', '#38BDF8', '#F59E0B', '#EF4444', '#A78BFA', '#FB7185', '#64748B'];
  const total = data.reduce((sum, item) => sum + item.count, 0) || 1;

  const radius = 64;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  const active = data[activeIdx] ?? data[0];

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 180 180" className="w-44 h-44 -rotate-90">
          {data.map((item, idx) => {
            const pct = item.count / total;
            const dashLength = pct * circumference;
            const dashOffset = -cumulativePercent * circumference;
            cumulativePercent += pct;

            return (
              <circle
                key={item.category}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={colors[idx % colors.length]}
                strokeWidth={activeIdx === idx ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-xl font-bold text-[#F8FAFC] font-mono tabular-nums">
            {active ? `${Math.round((active.count / total) * 100)}%` : '0%'}
          </span>
          <span className="text-[11px] text-[#94A3B8] leading-tight mt-0.5 line-clamp-2">
            {active?.category ?? 'None'}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {data.map((item, idx) => {
          const pct = Math.round((item.count / total) * 100);
          return (
            <button
              key={item.category}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              className={`w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-md transition-colors ${
                activeIdx === idx ? 'bg-slate-800/80 text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <span className="flex items-center gap-2 text-xs truncate">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: colors[idx % colors.length] }}
                />
                <span className="truncate">{item.category}</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-[#F8FAFC] ml-3 shrink-0">
                {item.count} <span className="text-[#94A3B8]">({pct}%)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PreventionImpactChart({
  data,
}: {
  data: { area: string; before: number; after: number; status: string }[];
}) {
  const maxVal = Math.max(...data.map((d) => d.before), 10);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
        <span>Monthly Volume Before vs. After Intervention</span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
            Before
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981] inline-block" />
            After
          </span>
        </div>
      </div>

      {data.map((row) => {
        const beforePct = (row.before / maxVal) * 100;
        const afterPct = (row.after / maxVal) * 100;
        const dropPct = Math.round(((row.before - row.after) / Math.max(1, row.before)) * 100);

        return (
          <div key={row.area} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F8FAFC] font-medium truncate">
                {row.area} <span className="text-[#94A3B8] font-normal">· {row.status}</span>
              </span>
              <span className="text-[#10B981] font-mono tabular-nums shrink-0 ml-2">
                -{dropPct}% ({row.before} → {row.after})
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full bg-[#0B1120] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-slate-600 rounded-sm transition-all duration-300"
                  style={{ width: `${beforePct}%` }}
                />
              </div>
              <div className="h-2 w-full bg-[#0B1120] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#10B981] rounded-sm transition-all duration-300"
                  style={{ width: `${afterPct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DepartmentHeatmap({
  complaints,
  mode = 'category',
  onSelectDepartment,
}: {
  complaints: Complaint[];
  mode?: 'category' | 'rootCause';
  onSelectDepartment?: (dept: Department) => void;
}) {
  const shortDeptNames: Record<Department, string> = {
    'Water Supply': 'Water',
    'Electrical Maintenance': 'Electrical',
    'Roads & Infrastructure': 'Roads',
    'Waste Management': 'Waste',
    Education: 'Education',
    Healthcare: 'Healthcare',
    'Public Administration': 'Admin',
  };

  const columns =
    mode === 'rootCause'
      ? ROOT_CAUSE_CATEGORIES
      : [
          'Water Outage & Pressure',
          'Street Lighting',
          'Road Surface & Potholes',
          'Waste Collection',
          'Drainage & Stormwater',
          'Scholarship & Aid Processing',
          'Campus Network & IT',
          'Hospital Queue & Triage',
          'Permit & Civic Records',
        ];

  const shortColLabel = (col: string) => {
    const map: Record<string, string> = {
      'Water Outage & Pressure': 'Water',
      'Street Lighting': 'Lighting',
      'Road Surface & Potholes': 'Potholes',
      'Waste Collection': 'Waste',
      'Drainage & Stormwater': 'Drainage',
      'Scholarship & Aid Processing': 'Scholarships',
      'Campus Network & IT': 'Campus IT',
      'Hospital Queue & Triage': 'OPD Queue',
      'Permit & Civic Records': 'Permits',
      'Infrastructure failure': 'Infra',
      'Process delays': 'Process',
      'Staff shortages': 'Staffing',
      'Communication gaps': 'Comms',
      'Policy confusion': 'Policy',
      'System failure': 'Systems',
      'Maintenance negligence': 'Maint.',
    };
    return map[col] ?? col;
  };

  const matrix = DEPARTMENTS.map((dept) => {
    const deptItems = complaints.filter((c) => c.department === dept);
    return {
      dept,
      cells: columns.map((col) => {
        const count =
          mode === 'rootCause'
            ? deptItems.filter((c) => c.rootCauseTag === col).length
            : deptItems.filter((c) => c.category === col).length;
        return { col, count };
      }),
    };
  });

  const maxCell = Math.max(
    1,
    ...matrix.flatMap((row) => row.cells.map((cell) => cell.count))
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="text-left py-2 pr-3 text-[#94A3B8] font-medium">Department</th>
            {columns.map((col) => (
              <th key={col} className="px-1.5 py-2 text-center text-[#94A3B8] font-medium whitespace-nowrap">
                {shortColLabel(col)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/50">
          {matrix.map((row) => (
            <tr key={row.dept} className="hover:bg-slate-800/25 transition-colors">
              <td className="py-2 pr-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onSelectDepartment?.(row.dept)}
                  className="text-left font-medium text-[#F8FAFC] hover:text-[#38BDF8] transition-colors cursor-pointer"
                >
                  {shortDeptNames[row.dept]}
                </button>
              </td>
              {row.cells.map((cell) => {
                const ratio = cell.count / maxCell;
                const bg =
                  cell.count === 0
                    ? 'bg-[#0B1120]/70 text-slate-600'
                    : ratio >= 0.75
                      ? 'bg-[#EF4444]/30 text-[#F8FAFC] border border-[#EF4444]/40'
                      : ratio >= 0.45
                        ? 'bg-[#F59E0B]/25 text-[#F8FAFC] border border-[#F59E0B]/35'
                        : 'bg-[#10B981]/20 text-[#F8FAFC] border border-[#10B981]/30';
                return (
                  <td key={cell.col} className="p-1 text-center">
                    <button
                      type="button"
                      title={`${row.dept} · ${cell.col}: ${cell.count} complaints`}
                      onClick={() => onSelectDepartment?.(row.dept)}
                      className={`w-full h-8 rounded-md font-mono tabular-nums text-[11px] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${bg}`}
                    >
                      {cell.count > 0 ? cell.count : '—'}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DepartmentComparisonChart({
  stats,
  onSelect,
}: {
  stats: { department: Department; total: number; repeat: number; repeatRate: number }[];
  onSelect: (dept: Department) => void;
}) {
  const maxVal = Math.max(...stats.map((s) => s.total), 1);

  return (
    <div className="space-y-3">
      {stats.map((s) => {
        const totalW = (s.total / maxVal) * 100;
        const repeatW = (s.repeat / maxVal) * 100;
        return (
          <button
            key={s.department}
            type="button"
            onClick={() => onSelect(s.department)}
            className="w-full text-left group space-y-1.5 py-1.5 px-2 rounded-lg hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#F8FAFC] group-hover:text-[#38BDF8] transition-colors">
                {s.department}
              </span>
              <span className="font-mono tabular-nums text-[#94A3B8]">
                <span className="text-[#F8FAFC]">{s.total}</span> total ·{' '}
                <span className={s.repeatRate >= 60 ? 'text-[#F59E0B]' : 'text-[#10B981]'}>
                  {s.repeat} repeat ({s.repeatRate}%)
                </span>
              </span>
            </div>
            <div className="relative h-3 w-full bg-[#0B1120] rounded-sm overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#38BDF8]/35 rounded-sm transition-all duration-300"
                style={{ width: `${totalW}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#F59E0B] rounded-sm transition-all duration-300"
                style={{ width: `${repeatW}%` }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
