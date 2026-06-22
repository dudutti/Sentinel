import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Cpu, Database, Eye, EyeOff, Globe, Hash, Layers, Search, Shield, Zap } from "lucide-react";
import { formatMs, formatRelative, statusHex } from "../lib/format.js";

// Lab Mode: a HUD overlay exposing the raw technical state of all sites.
// Toggled from the top bar. Style: dense, monospace, lots of chips.
export function LabMode({ snapshot }) {
  const [filter, setFilter] = useState("");
  const [showRaw, setShowRaw] = useState(false);

  const rows = snapshot
    .filter((r) => !filter || r.site.name.toLowerCase().includes(filter.toLowerCase()) || r.site.url.toLowerCase().includes(filter.toLowerCase()))
    .map((r) => ({
      id: r.site.id,
      name: r.site.name,
      url: r.site.url,
      enabled: !!r.site.enabled,
      notify: !!r.site.notify,
      category: r.site.category,
      last: r.last_check,
      incident: r.ongoing_incident,
    }));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 panel corner-bracket relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-50 [background:radial-gradient(40%_60%_at_20%_20%,rgba(167,139,250,0.12),transparent_60%),radial-gradient(40%_40%_at_80%_80%,rgba(34,211,238,0.10),transparent_60%)]" />
      <div className="relative p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-accent-violet/40 bg-accent-violet/10">
              <Activity className="h-3.5 w-3.5 text-accent-violet" />
            </div>
            <div>
              <h2 className="font-mono text-sm uppercase tracking-widest text-ink-100">Laboratory Mode</h2>
              <p className="text-[10px] font-mono text-ink-400">raw telemetry — internal view</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-400" />
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="filter…" className="input pl-7 w-44" />
            </div>
            <button onClick={() => setShowRaw((v) => !v)} className={"btn " + (showRaw ? "border-accent-violet/40 text-accent-violet" : "")}>
              {showRaw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showRaw ? "Hide raw" : "Show raw"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-bg-800 text-ink-300">
              <tr>
                <Th icon={Database}>id</Th>
                <Th icon={Globe}>site</Th>
                <Th>status</Th>
                <Th>ms</Th>
                <Th>http</Th>
                <Th>ssl</Th>
                <Th>reason</Th>
                <Th>checked</Th>
                <Th icon={Layers}>flags</Th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-ink-400">no data</td></tr>
              )}
              {rows.map((r) => {
                const s = r.last && r.last.status;
                return (
                  <tr key={r.id} className="border-t border-line/60 hover:bg-bg-700/40">
                    <td className="px-3 py-1.5 text-ink-300">#{r.id}</td>
                    <td className="max-w-[260px] truncate px-3 py-1.5 text-ink-100" title={r.url}>{r.name}</td>
                    <td className="px-3 py-1.5"><span className="font-semibold" style={{ color: statusHex(s) }}>{s || "—"}</span></td>
                    <td className="px-3 py-1.5 text-ink-100">{r.last ? r.last.response_time : "—"}</td>
                    <td className="px-3 py-1.5 text-ink-200">{r.last ? r.last.http_code : "—"}</td>
                    <td className="px-3 py-1.5 text-ink-200">{r.last && r.last.ssl_days_remaining != null ? r.last.ssl_days_remaining + "d" : "—"}</td>
                    <td className="max-w-[200px] truncate px-3 py-1.5 text-ink-300" title={r.last && r.last.reason}>{r.last && r.last.reason || "—"}</td>
                    <td className="px-3 py-1.5 text-ink-300">{formatRelative(r.last && r.last.checked_at)}</td>
                    <td className="px-3 py-1.5">
                      <div className="flex flex-wrap gap-1">
                        <Chip on={r.enabled}>enabled</Chip>
                        <Chip on={r.notify}>notify</Chip>
                        <Chip on={!!r.incident}>incident</Chip>
                        <Chip on={r.category === "wordpress"}>wp</Chip>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showRaw && (
          <details className="mt-3 rounded-md border border-line bg-bg-800/60 p-3">
            <summary className="cursor-pointer font-mono text-xs text-ink-300">raw snapshot.json</summary>
            <pre className="mt-2 max-h-80 overflow-auto text-[10px] leading-relaxed text-ink-200">
{JSON.stringify(snapshot, null, 2)}
            </pre>
          </details>
        )}
      </div>
    </motion.div>
  );
}

function Th({ children, icon: Icon }) {
  return (
    <th className="whitespace-nowrap px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-ink-400">
      <span className="inline-flex items-center gap-1.5">
        {Icon && <Icon className="h-3 w-3" />}
        {children}
      </span>
    </th>
  );
}

function Chip({ children, on }) {
  return (
    <span className={"rounded-sm border px-1.5 py-0.5 text-[10px] " + (on ? "border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan" : "border-line text-ink-400")}>
      {children}
    </span>
  );
}
