import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Plus, Loader2, Bell, BellOff } from 'lucide-react';
import { api } from '../lib/api.js';

const CATEGORIES = ['general', 'wordpress', 'ecommerce', 'api', 'saas', 'static'];

export function AddSiteModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', url: '', category: 'general', notify: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      let url = form.url.trim();
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      await api.createSite({ ...form, url });
      onCreated();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 8 }}
        className="panel relative w-full max-w-md p-5 corner-bracket"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute right-3 top-3 text-ink-300 hover:text-ink-100">
          <X className="h-4 w-4" />
        </button>
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-accent-cyan/30 bg-accent-cyan/10">
            <Plus className="h-4 w-4 text-accent-cyan" />
          </div>
          <div>
            <h2 className="font-mono text-sm uppercase tracking-widest text-ink-100">Add monitored site</h2>
            <p className="text-xs text-ink-300">Sentinel will start checking immediately.</p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Display name</label>
            <input autoFocus required className="input" placeholder="My blog"
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">URL</label>
            <input required className="input" placeholder="https://example.com"
              value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          </div>
          <div>
            <label className="label">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button type="button" key={c} onClick={() => setForm({ ...form, category: c })}
                  className={'rounded-full border px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition ' + (
                    form.category === c
                      ? 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan'
                      : 'border-line text-ink-300 hover:border-line-strong'
                  )}>{c}</button>
              ))}
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-200">
            <input type="checkbox" checked={form.notify}
              onChange={(e) => setForm({ ...form, notify: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-line bg-bg-800 accent-accent-cyan" />
            {form.notify ? <Bell className="h-3.5 w-3.5 text-accent-cyan" /> : <BellOff className="h-3.5 w-3.5 text-ink-300" />}
            <span>Send Telegram alerts on incidents</span>
          </label>

          {err && (
            <div className="rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 text-sm text-accent-red">{err}</div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Add site
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
