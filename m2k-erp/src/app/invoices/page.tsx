'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { ShieldAlert, Printer, Truck, FileCheck, X } from 'lucide-react';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [series, setSeries] = useState<'ALL' | 'M' | 'L'>('ALL');
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [lrInput, setLrInput] = useState('');
  const [msg, setMsg] = useState('');

  function load() {
    apiFetch('/api/sales')
      .then((r) => r.json())
      .then((d) => setInvoices(d.invoices || []))
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function generateIrn(invId: string) {
    setMsg('');
    const res = await apiFetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'generate_irn', invoice_id: invId }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || 'Failed');
      return;
    }
    setMsg(`E-Invoice IRN ${d.irn} generated. Invoice is now permanently locked.`);
    setSelected(null);
    load();
  }

  async function updateDispatch(invId: string, status: string) {
    const res = await apiFetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_lr', invoice_id: invId, lr_no: lrInput, dispatch_status: status }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || 'Error updating dispatch');
      return;
    }
    setMsg(`Dispatch status updated to ${status}.`);
    setLrInput('');
    setSelected(null);
    load();
  }

  const filtered = invoices.filter((i) => series === 'ALL' || i.series === series);

  return (
    <ErpShell title="Invoices, E-Invoice & LR Dispatch" subtitle="Dual-Series GST Billing (M: Out-of-Town · L: Local)">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
            {[
              { k: 'ALL', label: 'Both Series' },
              { k: 'M', label: 'Series M (Out-of-Town)' },
              { k: 'L', label: 'Series L (Local / Counter)' },
            ].map((s) => (
              <button
                key={s.k}
                onClick={() => setSeries(s.k as 'ALL' | 'M' | 'L')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                  series === s.k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
            {msg}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="px-4 py-3">Invoice No</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">E-Invoice IRN</th>
                <th className="px-4 py-3">Dispatch / LR</th>
                <th className="px-4 py-3 text-right">Grand Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((inv) => (
                <tr key={String(inv.id)} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-indigo-700">{String(inv.invoice_no)}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{String(inv.customer_name)}</div>
                    <div className="text-slate-500">{String(inv.customer_city)}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{String(inv.invoice_date)}</td>
                  <td className="px-4 py-3">
                    {inv.irn_locked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                        <ShieldAlert className="w-3 h-3" /> {String(inv.irn_no)}
                      </span>
                    ) : (
                      <span className="text-amber-600 font-semibold">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                      {String(inv.dispatch_status)}
                    </span>
                    {Boolean(inv.lr_no) && <div className="text-[11px] font-mono text-slate-500 mt-0.5">LR: {String(inv.lr_no)}</div>}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{formatINR(Number(inv.grand_total))}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setSelected(inv)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-semibold"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="font-mono font-bold text-indigo-700 text-base">{String(selected.invoice_no)}</div>
                  <div className="text-xs text-slate-500">{String(selected.customer_name)} · GSTIN {String(selected.customer_gstin || 'Unregistered')}</div>
                </div>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl">
                <div>Taxable: <span className="font-bold">{formatINR(Number(selected.taxable_total), 2)}</span></div>
                <div>CGST + SGST: <span className="font-bold">{formatINR(Number(selected.cgst_total) + Number(selected.sgst_total), 2)}</span></div>
                <div>Grand Total: <span className="font-bold text-slate-900">{formatINR(Number(selected.grand_total))}</span></div>
                <div>Paid: <span className="font-bold text-emerald-700">{formatINR(Number(selected.paid_amount))}</span></div>
              </div>

              {selected.irn_locked ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                  IRN Lock Active ({String(selected.irn_no)}): Editing and cancellation are permanently disabled for all roles. Use Sales Return for adjustments.
                </div>
              ) : (
                <button
                  onClick={() => generateIrn(String(selected.id))}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                >
                  <FileCheck className="w-4 h-4" /> Generate E-Invoice IRN (Locks Bill)
                </button>
              )}

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-indigo-600" /> Dispatch & LR Update
                </div>
                <div className="flex gap-2">
                  <input
                    value={lrInput}
                    onChange={(e) => setLrInput(e.target.value)}
                    placeholder="Enter LR Number"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                  <button
                    onClick={() => updateDispatch(String(selected.id), 'ON_THE_WAY')}
                    className="px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                  >
                    Mark Sent
                  </button>
                  <button
                    onClick={() => updateDispatch(String(selected.id), 'DELIVERED')}
                    className="px-3 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                  >
                    Delivered
                  </button>
                </div>
              </div>

              <button
                onClick={() => window.print()}
                className="w-full py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print GST Tax Invoice
              </button>
            </div>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
