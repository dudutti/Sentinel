import React, { useMemo } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from "recharts";
import { formatRelative } from "../lib/format.js";

export function ResponseChart({ data }) {
  const series = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.map((d, i) => ({
      i, ms: d.response_time ?? 0, status: d.status, t: d.checked_at,
    }));
  }, [data]);

  if (series.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border border-dashed border-line text-xs text-ink-300">
        No samples in this range yet.
      </div>
    );
  }

  const max = Math.max(...series.map((s) => s.ms), 100);
  const avg = series.reduce((a, b) => a + b.ms, 0) / series.length;

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 8, right: 4, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="respGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.6} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
          <XAxis
            dataKey="i"
            tick={{ fontSize: 9, fill: "#525d6b", fontFamily: "JetBrains Mono" }}
            tickLine={false} axisLine={false}
            tickFormatter={(i) => {
              const s = series[i];
              if (!s) return "";
              const diff = Date.now() - s.t;
              const m = Math.floor(diff / 60000);
              if (m < 60) return m + "m";
              const h = Math.floor(m / 60);
              if (h < 24) return h + "h";
              return Math.floor(h / 24) + "d";
            }}
            minTickGap={32}
          />
          <YAxis
            tick={{ fontSize: 9, fill: "#525d6b", fontFamily: "JetBrains Mono" }}
            tickLine={false} axisLine={false} width={36}
            domain={[0, Math.ceil(max * 1.15)]}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#22d3ee", strokeOpacity: 0.3 }} />
          <ReferenceLine y={avg} stroke="#a78bfa" strokeDasharray="3 3" strokeOpacity={0.6} label={{ value: "avg", position: "right", fill: "#a78bfa", fontSize: 9, fontFamily: "JetBrains Mono" }} />
          <Area type="monotone" dataKey="ms" stroke="#22d3ee" strokeWidth={1.5} fill="url(#respGrad)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload || !payload[0]) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-line-strong bg-bg-800/95 px-2 py-1 font-mono text-[10px] text-ink-100 shadow-lg backdrop-blur">
      <div className="text-accent-cyan">{p.ms} ms</div>
      <div className="text-ink-300">{p.status} · {formatRelative(p.t)}</div>
    </div>
  );
}
