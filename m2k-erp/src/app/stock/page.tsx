'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Warehouse, ArrowLeftRight, AlertTriangle } from 'lucide-react';

export default function StockPage() {
  const [tab, setTab] = useState<'overview' | 'racks' | 'adjust' | 'moves'>('overview');
  const [racks, setRacks] = useState<Array<Record<string, unknown>>>([]);
  const [parts, setParts] = useState<Array<Record<string, unknown>>>([]);
  const [movements, setMovements] = useState<Array<Record<string, unknown>>>([]);
  const [adjustments, setAdjustments] = useState<Array<Record<string, unknown>>>([]);
  const [adjForm, setAdjForm] = useState({ part_id: '', adj_type: 'STOCK_LESS', qty: 1, reason: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() {
    apiFetch('/api/stock')
      .then((r) => r.json())
      .then((d) => {
        setRacks(d.racks || []);
        setParts(d.parts || []);
        setMovements(d.movements || []);
        setAdjustments(d.adjustments || []);
        if (d.parts?.length && !adjForm.part_id) {
          setAdjForm((f) => ({ ...f, part_id: d.parts[0].id }));
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function submitAdjustment(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await apiFetch('/api/stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'adjustment', ...adjForm }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || 'Failed');
      return;
    }
    setMsg(`Saved ${d.adjNo} (${d.status}).`);
    setAdjForm((f) => ({ ...f, qty: 1, reason: '' }));
    load();
  }

  return (
    <ErpShell title="Stock, Racks & Movements" subtitle="Main Godown · Rack Bin Map · Adjustments & Audit Ledger">
      <div className="space-y-5">
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
          {[
            { k: 'overview', label: 'Stock Overview' },
            { k: 'racks', label: `Godown Racks (${racks.length})` },
            { k: 'adjust', label: 'Adjustments & Damage' },
            { k: 'moves', label: `Movement History (${movements.length})` },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k as 'overview' | 'racks' | 'adjust' | 'moves')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t.k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Part</th>
                  <th className="px-3 py-3">Rack</th>
                  <th className="px-3 py-3 text-right">Good</th>
                  <th className="px-3 py-3 text-right">Reserved</th>
                  <th className="px-3 py-3 text-right">In Transit</th>
                  <th className="px-3 py-3 text-right">Damaged</th>
                  <th className="px-4 py-3 text-right">Stock Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parts.map((p) => (
                  <tr key={String(p.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-indigo-700">{String(p.part_no)}</div>
                      <div className="text-slate-700">{String(p.name)}</div>
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold">{String(p.rack_code)}-{String(p.rack_row)}</td>
                    <td className="px-3 py-3 text-right font-bold">{String(p.stock_good)}</td>
                    <td className="px-3 py-3 text-right text-amber-700">{String(p.stock_reserved)}</td>
                    <td className="px-3 py-3 text-right text-indigo-700">{String(p.stock_transit)}</td>
                    <td className="px-3 py-3 text-right text-rose-600">{String(p.stock_damaged)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {p.stock_value !== null ? formatINR(Number(p.stock_value)) : 'Hidden'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'racks' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {racks.map((r) => {
              const rackParts = parts.filter((p) => p.rack_code === r.code);
              const pcs = rackParts.reduce((s, p) => s + Number(p.stock_good), 0);
              return (
                <div key={String(r.id)} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                      <Warehouse className="w-4 h-4 text-indigo-600" /> Rack {String(r.code)}
                    </div>
                    <span className="text-xs font-bold text-indigo-700">{pcs} pc</span>
                  </div>
                  <div className="text-xs text-slate-500">{String(r.label)}</div>
                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                    {rackParts.slice(0, 3).map((rp) => (
                      <div key={String(rp.id)} className="flex justify-between">
                        <span className="font-mono">{String(rp.part_no)}</span>
                        <span className="font-semibold">{String(rp.stock_good)} pc</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'adjust' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitAdjustment} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> New Stock Adjustment
              </h3>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Mode</label>
                <select
                  value={adjForm.adj_type}
                  onChange={(e) => setAdjForm({ ...adjForm, adj_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="STOCK_LESS">Stock less (shortage)</option>
                  <option value="STOCK_MORE">Stock more (excess)</option>
                  <option value="MARK_DAMAGED">Mark damaged</option>
                  <option value="DAMAGED_TO_GOOD">Damaged to good</option>
                  <option value="SCRAP_DAMAGED">Scrap damaged</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Part</label>
                <select
                  value={adjForm.part_id}
                  onChange={(e) => setAdjForm({ ...adjForm, part_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {parts.map((p) => (
                    <option key={String(p.id)} value={String(p.id)}>
                      {String(p.part_no)} — {String(p.name)} (Good: {String(p.stock_good)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Quantity</label>
                <input
                  type="number"
                  value={adjForm.qty}
                  onChange={(e) => setAdjForm({ ...adjForm, qty: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Reason *</label>
                <input
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                  placeholder="Why is this adjustment needed?"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              {err && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold">{err}</div>}
              {msg && <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">{msg}</div>}
              <button type="submit" className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700">
                Save Adjustment
              </button>
            </form>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                    <th className="px-4 py-3">Adj No</th>
                    <th className="px-4 py-3">Part / Reason</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adjustments.map((a) => (
                    <tr key={String(a.id)}>
                      <td className="px-4 py-3 font-mono font-bold">{String(a.adj_no)}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{String(a.part_no)} ({String(a.adj_type)})</div>
                        <div className="text-slate-500">{String(a.reason)}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-bold">{String(a.qty)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            a.status === 'WAITING_APPROVAL'
                              ? 'bg-amber-100 text-amber-800'
                              : a.status === 'POSTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {String(a.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'moves' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Type / Doc</th>
                  <th className="px-4 py-3">Part</th>
                  <th className="px-3 py-3">Rack</th>
                  <th className="px-3 py-3 text-right">In</th>
                  <th className="px-3 py-3 text-right">Out</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={String(m.id)}>
                    <td className="px-4 py-3">
                      <div className="font-semibold flex items-center gap-1">
                        <ArrowLeftRight className="w-3 h-3 text-indigo-500" /> {String(m.move_type)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">{String(m.doc_no)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-indigo-700">{String(m.part_no)}</span>
                      <div className="text-slate-500">{String(m.part_name)}</div>
                    </td>
                    <td className="px-3 py-3 font-mono">{String(m.rack_loc)}</td>
                    <td className="px-3 py-3 text-right text-emerald-700 font-bold">{Number(m.qty_in) || '—'}</td>
                    <td className="px-3 py-3 text-right text-rose-600 font-bold">{Number(m.qty_out) || '—'}</td>
                    <td className="px-4 py-3 text-right font-bold">{String(m.balance_after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
