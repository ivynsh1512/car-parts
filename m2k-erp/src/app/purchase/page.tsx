'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { PackageCheck, Truck, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function PurchasePage() {
  const [tab, setTab] = useState<'bills' | 'new' | 'claims' | 'reorder' | 'suppliers'>('bills');
  const [suppliers, setSuppliers] = useState<Array<Record<string, unknown>>>([]);
  const [bills, setBills] = useState<Array<Record<string, unknown>>>([]);
  const [claims, setClaims] = useState<Array<Record<string, unknown>>>([]);
  const [reorder, setReorder] = useState<Array<Record<string, unknown>>>([]);
  const [parts, setParts] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ supplier_id: 'S1', supplier_bill_no: '', disc_pct: 30, part_id: '', qty: 10 });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() {
    Promise.all([apiFetch('/api/purchase').then((r) => r.json()), apiFetch('/api/parts').then((r) => r.json())])
      .then(([pData, catData]) => {
        setSuppliers(pData.suppliers || []);
        setBills(pData.bills || []);
        setClaims(pData.claims || []);
        setReorder(pData.reorderParts || []);
        setParts(catData.parts || []);
        if (catData.parts?.length && !form.part_id) {
          setForm((f) => ({ ...f, part_id: catData.parts[0].id }));
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function createPurchase(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await apiFetch('/api/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_purchase',
        supplier_id: form.supplier_id,
        supplier_bill_no: form.supplier_bill_no,
        disc_pct: form.disc_pct,
        items: [{ part_id: form.part_id, qty: form.qty }],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || 'Failed');
      return;
    }
    setMsg(`Purchase Bill ${d.ourNo} entered → Stock moved to In Transit.`);
    setForm((f) => ({ ...f, supplier_bill_no: '' }));
    setTab('bills');
    load();
  }

  async function inwardBill(billId: string) {
    setMsg('');
    const res = await apiFetch('/api/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'inward_grn', bill_id: billId, freight_cost: 850 }),
    });
    if (res.ok) {
      setMsg('GRN Inwarded! Freight ₹850 allocated by value to Landed Cost & stock updated.');
      load();
    }
  }

  async function settleClaim(claimId: string) {
    const res = await apiFetch('/api/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'settle_claim', claim_id: claimId }),
    });
    if (res.ok) {
      setMsg('Company claim settled & pieces added to good stock.');
      load();
    }
  }

  return (
    <ErpShell title="Purchase, Inward GRN & Reorder" subtitle="In-Transit Tracking · Freight Landed-Cost Allocation · Company Claims">
      <div className="space-y-5">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-slate-200 gap-1">
          {[
            { k: 'bills', label: `Purchase Bills & Inward (${bills.length})` },
            { k: 'new', label: '+ Purchase Entry' },
            { k: 'claims', label: `Claims to Company (${claims.filter((c) => c.status === 'PENDING').length})` },
            { k: 'reorder', label: `Reorder Sheet (${reorder.length})` },
            { k: 'suppliers', label: `Suppliers (${suppliers.length})` },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k as 'bills' | 'new' | 'claims' | 'reorder' | 'suppliers')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t.k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}

        {tab === 'bills' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Our No / Supplier Bill</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.map((b) => (
                  <tr key={String(b.id)}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-indigo-700">{String(b.our_no)}</div>
                      <div className="text-[11px] text-slate-500">Bill #{String(b.supplier_bill_no)} · {String(b.bill_date)}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{String(b.supplier_name)}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.status === 'IN_TRANSIT' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {String(b.status)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">{formatINR(Number(b.grand_total))}</td>
                    <td className="px-4 py-3 text-right">
                      {b.status === 'IN_TRANSIT' ? (
                        <button
                          onClick={() => inwardBill(String(b.id))}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700"
                        >
                          <PackageCheck className="w-3.5 h-3.5" /> Inward GRN
                        </button>
                      ) : (
                        <span className="text-slate-400">Inwarded (Freight {formatINR(Number(b.freight_cost))})</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'new' && (
          <form onSubmit={createPurchase} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-xl space-y-4 text-xs">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-indigo-600" /> Enter Supplier Company Bill (Goes to In Transit)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Supplier</label>
                <select
                  value={form.supplier_id}
                  onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {suppliers.map((s) => (
                    <option key={String(s.id)} value={String(s.id)}>
                      {String(s.name)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Company Bill No *</label>
                <input
                  value={form.supplier_bill_no}
                  onChange={(e) => setForm({ ...form, supplier_bill_no: e.target.value })}
                  placeholder="e.g. 3251039901"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block font-semibold text-slate-600 mb-1">Part</label>
                <select
                  value={form.part_id}
                  onChange={(e) => setForm({ ...form, part_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {parts.map((p) => (
                    <option key={String(p.id)} value={String(p.id)}>
                      {String(p.part_no)} — {String(p.name)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={form.qty}
                  onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
            {err && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> {err}
              </div>
            )}
            <button type="submit" className="px-5 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700">
              Save Purchase Entry
            </button>
          </form>
        )}

        {tab === 'claims' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Claim No</th>
                  <th className="px-4 py-3">Part / Reason</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-3 py-3 text-right">Value</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {claims.map((c) => (
                  <tr key={String(c.id)}>
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">{String(c.claim_no)}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{String(c.part_no)} — {String(c.part_name)}</div>
                      <div className="text-slate-500">{String(c.reason)}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-bold">{String(c.qty)}</td>
                    <td className="px-3 py-3 text-right font-semibold">{formatINR(Number(c.value_amount))}</td>
                    <td className="px-4 py-3 text-right">
                      {c.status === 'PENDING' ? (
                        <button
                          onClick={() => settleClaim(String(c.id))}
                          className="px-3 py-1 bg-indigo-600 text-white rounded-lg font-semibold"
                        >
                          Piece Came (Settle)
                        </button>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'reorder' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Part</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-3 py-3 text-right">Good</th>
                  <th className="px-3 py-3 text-right">Transit</th>
                  <th className="px-3 py-3 text-right">Min / Max</th>
                  <th className="px-4 py-3 text-right">Suggested Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reorder.map((r) => {
                  const sug = Math.max(0, Number(r.max_stock) - Number(r.stock_good) - Number(r.stock_transit));
                  return (
                    <tr key={String(r.id)}>
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-indigo-700">{String(r.part_no)}</div>
                        <div className="text-slate-700">{String(r.name)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{String(r.supplier_name)}</td>
                      <td className="px-3 py-3 text-right font-bold text-rose-600">{String(r.stock_good)}</td>
                      <td className="px-3 py-3 text-right text-indigo-600">{String(r.stock_transit)}</td>
                      <td className="px-3 py-3 text-right">{String(r.min_stock)} / {String(r.max_stock)}</td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">{sug} pc</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'suppliers' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {suppliers.map((s) => (
              <div key={String(s.id)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-bold text-slate-900">{String(s.name)}</div>
                    <div className="text-xs text-slate-500">{String(s.city)}, {String(s.state)} · GSTIN {String(s.gstin)}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-bold">{String(s.brand_code)}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between text-xs">
                  <span className="text-slate-500">To Pay: <strong className="text-slate-900">{formatINR(Number(s.balance))}</strong></span>
                  <span className="text-rose-600">Overdue: <strong>{formatINR(Number(s.overdue))}</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ErpShell>
  );
}
