'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

interface Customer {
  id: string;
  party_code: string;
  name: string;
  city: string;
  state_code: string;
  credit_limit: number;
  balance: number;
  overdue: number;
  transport: string;
  discounts_json: string;
}

interface Part {
  id: string;
  part_no: string;
  name: string;
  brand_code: string;
  mrp: number;
  gst_pct: number;
  stock_good: number;
  rack_code: string;
  rack_row: number;
}

interface LineItem {
  part_id: string;
  part_no: string;
  name: string;
  brand_code: string;
  mrp: number;
  gst_pct: number;
  stock_good: number;
  qty: number;
  disc_pct: number;
}

export default function NewSalePage() {
  const router = useRouter();
  const [docType, setDocType] = useState<'SO' | 'COUNTER' | 'QUOTE'>('SO');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [selectedPartId, setSelectedPartId] = useState('');
  const [addQty, setAddQty] = useState(1);
  const [lines, setLines] = useState<LineItem[]>([]);
  const [pfCharge, setPfCharge] = useState(0);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([apiFetch('/api/sales').then((r) => r.json()), apiFetch('/api/parts').then((r) => r.json())])
      .then(([sData, pData]) => {
        if (sData.customers) {
          setCustomers(sData.customers);
          if (docType === 'COUNTER') setCustomerId('C01');
        }
        if (pData.parts) {
          setParts(pData.parts);
          if (pData.parts.length > 0) setSelectedPartId(pData.parts[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (docType === 'COUNTER' && !customerId) {
      setCustomerId('C01');
    }
  }, [docType, customerId]);

  const activeCustomer = customers.find((c) => c.id === customerId);
  const custDiscounts: Record<string, number> = activeCustomer
    ? JSON.parse(activeCustomer.discounts_json || '{}')
    : {};

  function addLine() {
    setError('');
    const part = parts.find((p) => p.id === selectedPartId);
    if (!part) {
      setError('Select a part first');
      return;
    }
    if (addQty <= 0) {
      setError('Enter quantity greater than 0');
      return;
    }
    const defaultDisc = custDiscounts[part.brand_code] ?? custDiscounts.general ?? 0;
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.part_id === part.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + addQty };
        return copy;
      }
      return [
        ...prev,
        {
          part_id: part.id,
          part_no: part.part_no,
          name: part.name,
          brand_code: part.brand_code,
          mrp: part.mrp,
          gst_pct: part.gst_pct,
          stock_good: part.stock_good,
          qty: addQty,
          disc_pct: defaultDisc,
        },
      ];
    });
    setAddQty(1);
  }

  const grandTotal = lines.reduce(
    (sum, l) => sum + l.mrp * (1 - l.disc_pct / 100) * l.qty,
    0
  ) + pfCharge;

  const taxableTotal = lines.reduce((sum, l) => {
    const lt = l.mrp * (1 - l.disc_pct / 100) * l.qty;
    return sum + lt / (1 + l.gst_pct / 100);
  }, 0);
  const gstTotal = grandTotal - pfCharge - taxableTotal;

  async function handleSave() {
    setError('');
    setSuccess('');
    if (!customerId) {
      setError('Choose the party first');
      return;
    }
    if (lines.length === 0) {
      setError('Add at least one part');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_order',
          doc_type: docType,
          customer_id: customerId,
          pf_charge: pfCharge,
          note,
          items: lines.map((l) => ({ part_id: l.part_id, qty: l.qty, disc_pct: l.disc_pct })),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || 'Failed to save');
        setBusy(false);
        return;
      }
      setSuccess(
        d.status === 'WAITING_APPROVAL'
          ? `Saved ${d.docNo} — Held for Admin Approval (${d.holdReason})`
          : `Saved ${d.docNo} successfully!`
      );
      setLines([]);
      setTimeout(() => {
        router.push(d.kind === 'INVOICE' ? '/invoices' : '/sales');
      }, 1100);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ErpShell title="New Sales Document" subtitle="Sales Order · Counter Cash Bill (Series L) · Quotation">
      <div className="space-y-5">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            {[
              { k: 'SO', label: 'Sales Order' },
              { k: 'COUNTER', label: 'Counter Bill (Series L)' },
              { k: 'QUOTE', label: 'Quotation' },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => {
                  setDocType(t.k as 'SO' | 'COUNTER' | 'QUOTE');
                  if (t.k === 'COUNTER') setCustomerId('C01');
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  docType === t.k ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 max-w-md">
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white outline-none focus:border-indigo-500"
            >
              <option value="">-- Choose Party / Dealer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city}) — Bal {formatINR(c.balance)}
                  {c.overdue > 0 ? ` [Overdue ${formatINR(c.overdue)}]` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Fast Line Entry Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-bold text-slate-700 mb-2.5">Add Part Line</div>
          <div className="flex flex-wrap gap-2.5">
            <select
              value={selectedPartId}
              onChange={(e) => setSelectedPartId(e.target.value)}
              className="flex-1 min-w-[260px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white outline-none focus:border-indigo-500"
            >
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.part_no} — {p.name} (Stock: {p.stock_good}, Rack {p.rack_code}-{p.rack_row}, MRP {formatINR(p.mrp)})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={addQty}
              onChange={(e) => setAddQty(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono text-center"
              placeholder="Qty"
            />
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800"
            >
              <Plus className="w-4 h-4" /> Add Line
            </button>
          </div>
        </div>

        {/* Lines Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="px-4 py-3">Part</th>
                <th className="px-3 py-3 text-right">Stock</th>
                <th className="px-3 py-3 text-center">Qty</th>
                <th className="px-3 py-3 text-right">MRP</th>
                <th className="px-3 py-3 text-center">Disc %</th>
                <th className="px-3 py-3 text-right">Net Rate</th>
                <th className="px-4 py-3 text-right">Line Total</th>
                <th className="px-3 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No parts added yet. Select a part above and click Add Line.
                  </td>
                </tr>
              ) : (
                lines.map((l, idx) => {
                  const net = l.mrp * (1 - l.disc_pct / 100);
                  return (
                    <tr key={l.part_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-indigo-700">{l.part_no}</div>
                        <div className="text-slate-700">{l.name}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold">{l.stock_good} pc</td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min={1}
                          value={l.qty}
                          onChange={(e) => {
                            const q = Math.max(1, Number(e.target.value));
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: q } : x)));
                          }}
                          className="w-16 px-2 py-1 border border-slate-300 rounded-lg text-center font-mono"
                        />
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatINR(l.mrp)}</td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={l.disc_pct}
                          onChange={(e) => {
                            const d = Math.max(0, Number(e.target.value));
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, disc_pct: d } : x)));
                          }}
                          className="w-16 px-2 py-1 border border-slate-300 rounded-lg text-center font-mono"
                        />
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums font-medium">{formatINR(net, 2)}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-slate-900">
                        {formatINR(net * l.qty, 2)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary + Submit */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">PF / Courier (₹)</label>
              <input
                type="number"
                min={0}
                value={pfCharge}
                onChange={(e) => setPfCharge(Math.max(0, Number(e.target.value)))}
                className="w-32 px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Order Note</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional dispatch or packing instruction"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs text-slate-500">
                Taxable: {formatINR(taxableTotal, 2)} · GST (18%): {formatINR(gstTotal, 2)}
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums">
                {formatINR(Math.round(grandTotal))}
              </div>
            </div>
            <button
              onClick={handleSave}
              disabled={busy}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm rounded-xl shadow-sm disabled:opacity-50"
            >
              {busy ? 'Saving...' : docType === 'COUNTER' ? 'Save Counter Bill' : docType === 'QUOTE' ? 'Save Quotation' : 'Save Sales Order'}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> {error}
          </div>
        )}
        {success && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {success}
          </div>
        )}
      </div>
    </ErpShell>
  );
}
