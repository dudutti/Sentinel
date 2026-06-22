import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X, RefreshCw, ExternalLink, Clock, AlertTriangle, CheckCircle2, Power, Trash2, ShieldCheck, ShieldAlert } from "lucide-react";
import { api } from "../lib/api.js";
import { formatMs, formatRelative, formatDuration, durationMs, formatExact, statusHex } from "../lib/format.js";
import { ResponseChart } from "./ResponseChart.jsx";

export function SiteDetailPanel({ row, onClose }) {
  const { site, last_check, ongoing_incident } = row;
  const [range, setRange] = useState("24h");
  const [history, setHistory] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.history(site.id, range).then(setHistory).catch(() => setHistory([]));
    api.incidents(site.id).then(setIncidents).catch(() => setIncidents([]));
  }, [site.id, range]);

  const checkNow = async () => { setBusy(true); try { await api.checkNow(site.id); } finally { setBusy(false); } };
  const toggle = async () => { await api.updateSite(site.id, { enabled: site.enabled ? 0 : 1 }); };
  const del = async () => { if (!confirm("Delete this site permanently?")) return; await api.deleteSite(site.id); onClose(); };

  const status = last_check && last_check.status;
  const ssl = last_check && last_check.ssl_days_remaining;
  const sslWarn = ssl != null && ssl <= 7;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <motion.aside initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }}
        transition={{ type: "spring", damping: 24, stiffness: 220 }}
        className="relative flex h-full w-full max-w-xl flex-col border-l border-line bg-bg-800"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full" style={{ background: statusHex(status), boxShadow: "0 0 12px " + statusHex(status) }} />
              <h2 className="truncate font-mono text-base font-semibold text-ink-100">{site.name}</h2>
              <span className="rounded border border-line px-1.5 py-px text-[10px] font-mono uppercase text-ink-300">{site.category}</span>
            </div>
            <a href={site.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-ink-300 hover:text-accent-cyan">
              <ExternalLink className="h-3 w-3" />{site.url}
            </a>
          </div>
          <button onClick={onClose} className="text-ink-300 hover:text-ink-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-auto">
          <div className={"p-5 " + (status === "down" ? "bg-accent-red/5" : "")}>
            <div className="flex items-end gap-3">
              <div className="font-mono text-3xl font-semibold" style={{ color: statusHex(status) }}>
                {status ? status.toUpperCase() : "PENDING"}
              </div>
              {ongoing_incident && (
                <span className="pill border-accent-red/40 text-accent-red">
                  <AlertTriangle className="h-3 w-3" />ongoing for {formatDuration(durationMs(ongoing_incident.started_at))}
                </span>
              )}
            </div>
            {last_check && last_check.reason && status !== "up" && (
              <p className="mt-2 text-sm text-ink-200">{last_check.reason}</p>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Stat label="Response" value={formatMs(last_check && last_check.response_time)} />
              <Stat label="HTTP" value={last_check && last_check.http_code != null ? last_check.http_code : "—"} />
              <Stat label="Last check" value={formatRelative(last_check && last_check.checked_at)} />
            </div>
            {ssl != null && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-line bg-bg-700/60 px-2 py-1 text-xs">
                {sslWarn ? <ShieldAlert className="h-3.5 w-3.5 text-accent-red" /> : <ShieldCheck className="h-3.5 w-3.5 text-accent-green" />}
                <span className="text-ink-200">SSL certificate</span>
                <span className={"font-mono " + (sslWarn ? "text-accent-red" : "text-ink-100")}>{ssl} days</span>
              </div>
            )}
          </div>

          <div className="border-t border-line px-5 py-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-mono text-xs uppercase tracking-widest text-ink-300">Response time</h3>
              <div className="flex items-center gap-1 rounded-md border border-line bg-bg-700 p-0.5">
                {["1h", "24h", "7d", "30d"].map((r) => (
                  <button key={r} onClick={() => setRange(r)}
                    className={"rounded px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider transition " + (range === r ? "bg-bg-600 text-ink-100" : "text-ink-300 hover:text-ink-100")}>{r}</button>
                ))}
              </div>
            </div>
            <ResponseChart data={history} />
          </div>
          <div className="border-t border-line px-5 py-4">
            <h3 className="mb-2 font-mono text-xs uppercase tracking-widest text-ink-300">Recent incidents ({incidents.length})</h3>
            {incidents.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-ink-300">
                <CheckCircle2 className="h-4 w-4 text-accent-green" />No incidents on record.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {incidents.slice(0, 8).map((inc) => {
                  const ongoing = inc.ended_at == null;
                  return (
                    <li key={inc.id} className="flex items-center justify-between rounded-md border border-line bg-bg-700/40 px-3 py-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={"h-1.5 w-1.5 rounded-full " + (ongoing ? "bg-accent-red animate-pulseDot" : "bg-ink-400")} />
                        <span className="font-mono text-ink-100">{inc.reason || "—"}</span>
                        <span className="text-ink-400">peak {inc.peak_response_time ?? "—"} ms</span>
                      </div>
                      <span className="text-ink-300">{formatExact(inc.started_at)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-line px-5 py-3">
          <button onClick={checkNow} disabled={busy} className="btn-primary flex-1 justify-center">
            <RefreshCw className={"h-3.5 w-3.5 " + (busy ? "animate-spin" : "")} />Check now
          </button>
          <button onClick={toggle} className="btn" title={site.enabled ? "Pause" : "Resume"}><Power className="h-3.5 w-3.5" /></button>
          <button onClick={del} className="btn-danger" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </motion.aside>
    </motion.div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-md border border-line bg-bg-700/60 px-2 py-1.5">
      <div className="text-[9px] font-mono uppercase tracking-widest text-ink-400">{label}</div>
      <div className="mt-0.5 font-mono text-sm text-ink-100">{value}</div>
    </div>
  );
}
