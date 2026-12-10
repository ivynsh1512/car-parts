'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { ShieldCheck, Check, X, Lock, Activity } from 'lucide-react';

export default function AdminPage() {
  const [approvals, setApprovals] = useState<{
    pendingOrders: Array<Record<string, unknown>>;
    pendingAdjustments: Array<Record<string, unknown>>;
  }>({ pendingOrders: [], pendingAdjustments: [] });
  const [team, setTeam] = useState<Array<Record<string, unknown>>>([]);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [msg, setMsg] = useState('');

  function load() {
    apiFetch('/api/accounts')
      .then((r) => r.json())
      .then((d) => {
        setApprovals(d.approvals || { pendingOrders: [], pendingAdjustments: [] });
        setTeam(d.team || []);
        setLogs(d.auditLogs || []);
        setSettings(d.settings || null);
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(kind: 'order' | 'adjustment', id: string, decision: 'APPROVE' | 'REJECT') {
    const res = await apiFetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'decide_approval', kind, id, decision }),
    });
    if (res.ok) {
      setMsg(`${kind === 'order' ? 'Sales Order' : 'Adjustment'} ${decision.toLowerCase()}d.`);
      load();
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    const res = await apiFetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_settings', ...settings }),
    });
    if (res.ok) {
      setMsg('Company rules & book-lock settings saved.');
      load();
    }
  }

  return (
    <ErpShell title="Approvals, Team, Audit Log & Settings" subtitle="Admin Governance · Book Lock · Immutable Activity Trail">
      <div className="space-y-6">
        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{msg}</div>}

        {/* Approvals Queue */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-rose-600" /> Waiting Approvals (
            {approvals.pendingOrders.length + approvals.pendingAdjustments.length})
          </h2>
          {approvals.pendingOrders.length === 0 && approvals.pendingAdjustments.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">No pending approvals.</div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {approvals.pendingOrders.map((o) => (
                <div key={String(o.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">
                      <span className="font-mono text-indigo-700 mr-2">{String(o.doc_no)}</span>
                      {String(o.customer_name)} · {formatINR(Number(o.grand_total))}
                    </div>
                    <div className="text-rose-600 font-medium mt-0.5">
                      {String(o.salesperson_name)} · {String(o.hold_reason)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => decide('order', String(o.id), 'APPROVE')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => decide('order', String(o.id), 'REJECT')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
              {approvals.pendingAdjustments.map((a) => (
                <div key={String(a.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">
                      <span className="font-mono text-amber-700 mr-2">{String(a.adj_no)}</span>
                      {String(a.part_no)} × {String(a.qty)} ({formatINR(Number(a.value_amount))})
                    </div>
                    <div className="text-slate-600 mt-0.5">{String(a.created_by)} · {String(a.reason)}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => decide('adjustment', String(a.id), 'APPROVE')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => decide('adjustment', String(a.id), 'REJECT')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Settings + Team */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {settings && (
            <form onSubmit={saveSettings} className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-indigo-600" /> Business Rules & Financial Year Lock
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Phone</label>
                  <input
                    value={String(settings.phone || '')}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Email</label>
                  <input
                    value={String(settings.email || '')}
                    onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Min Margin %</label>
                  <input
                    type="number"
                    value={Number(settings.min_margin_pct || 5)}
                    onChange={(e) => setSettings({ ...settings, min_margin_pct: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Books Locked Until</label>
                  <input
                    type="date"
                    value={String(settings.books_locked_until || '')}
                    onChange={(e) => setSettings({ ...settings, books_locked_until: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="pt-2">
                <button type="submit" className="px-5 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700">
                  Save Settings
                </button>
              </div>
            </form>
          )}

          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900">Employees & Roles</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {team.map((u) => (
                <div key={String(u.id)} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{String(u.name)}</div>
                    <div className="text-slate-500">{String(u.role_name)} · Max disc without approval: {String(u.max_discount_pct)}%</div>
                  </div>
                  {Number(u.monthly_target) > 0 && (
                    <span className="font-mono font-semibold text-indigo-700">Target {formatINR(Number(u.monthly_target))}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Audit Log */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 font-bold text-sm text-slate-900">
            <Activity className="w-4 h-4 text-indigo-600" /> Immutable Activity & Audit Log
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {logs.map((l) => (
              <div key={String(l.id)} className="px-5 py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-bold text-slate-900 mr-2">{String(l.actor_name)}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-semibold mr-2">{String(l.action)}</span>
                  <span className="text-slate-600">{String(l.details)}</span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono shrink-0">{String(l.created_at).slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ErpShell>
  );
}
