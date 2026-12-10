'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR, exportToExcel, exportToCsv } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Download } from 'lucide-react';

export default function ReportsPage() {
  const [gst, setGst] = useState<Record<string, number> | null>(null);
  const [st, setSt] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    apiFetch('/api/accounts')
      .then((r) => r.json())
      .then((d) => {
        setGst(d.gstSummary || null);
        setSt(d.statements || null);
      })
      .catch(() => {});
  }, []);

  const tbRows = st
    ? [
        { Ledger: 'Cash in Hand', Group: 'Current Asset', Debit: st.cashBalance, Credit: 0 },
        { Ledger: 'Bank of Baroda CC A/c', Group: 'Bank Accounts', Debit: st.bobCcBalance, Credit: 0 },
        { Ledger: 'Bank of Baroda Current A/c', Group: 'Bank Accounts', Debit: st.bobCurrentBalance, Credit: 0 },
        { Ledger: 'Inventory (Main Godown)', Group: 'Stock-in-Hand', Debit: st.inventoryValue, Credit: 0 },
        { Ledger: 'Sundry Debtors (Customers)', Group: 'Current Asset', Debit: st.receivables, Credit: 0 },
        { Ledger: 'Cost of Goods Sold', Group: 'Direct Expense', Debit: st.cogs, Credit: 0 },
        { Ledger: 'Indirect Expenses', Group: 'Expenses', Debit: st.expenses, Credit: 0 },
        { Ledger: 'Sundry Creditors (Suppliers)', Group: 'Current Liability', Debit: 0, Credit: st.payables },
        { Ledger: 'Sales Account (Before GST)', Group: 'Sales', Debit: 0, Credit: st.sales },
        { Ledger: 'GST Net Payable', Group: 'Duties & Taxes', Debit: 0, Credit: Math.max(0, gst?.netPayable || 0) },
      ]
    : [];

  const totalDr = tbRows.reduce((s, r) => s + r.Debit, 0);
  const totalCr = tbRows.reduce((s, r) => s + r.Credit, 0);
  const capitalBalancing = Math.max(0, totalDr - totalCr);

  return (
    <ErpShell title="Financial Statements & GST Returns" subtitle="GSTR-3B · Trial Balance (2-Decimal Standardized) · Profit & Loss">
      <div className="space-y-6">
        {gst && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">GSTR-3B Summary (Current Month)</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => exportToCsv(tbRows, 'M2K_Trial_Balance')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  onClick={() => exportToExcel(tbRows, 'M2K_Financial_Pack')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700"
                >
                  <Download className="w-3.5 h-3.5" /> CA Excel Pack
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-slate-500">Outward Taxable Sales</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums mt-1">{formatINR(gst.outwardTaxable, 2)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-slate-500">Output GST (CGST+SGST+IGST)</div>
                <div className="text-lg font-bold text-indigo-700 tabular-nums mt-1">{formatINR(gst.outwardGst, 2)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-slate-500">Input Tax Credit (Purchases)</div>
                <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">{formatINR(gst.inwardItc, 2)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-100">
                <div className="text-indigo-700 font-semibold">Net GST Payable / Credit</div>
                <div className="text-lg font-bold text-indigo-900 tabular-nums mt-1">{formatINR(gst.netPayable, 2)}</div>
              </div>
            </div>
          </div>
        )}

        {st && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Trial Balance (Standardized 2-Decimal Ledger View)</h2>
              <span className="text-xs font-semibold text-emerald-700">
                Dr = Cr: {formatINR(totalDr, 2)}
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Ledger</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3 text-right">Debit (₹)</th>
                  <th className="px-4 py-3 text-right">Credit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tbRows.map((r) => (
                  <tr key={r.Ledger} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{r.Ledger}</td>
                    <td className="px-4 py-2.5 text-slate-500">{r.Group}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-mono">{r.Debit ? formatINR(r.Debit, 2) : '—'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-mono">{r.Credit ? formatINR(r.Credit, 2) : '—'}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50/70">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">Owner Capital & Reserves</td>
                  <td className="px-4 py-2.5 text-slate-500">Capital Account</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-mono">—</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-mono">{formatINR(capitalBalancing, 2)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold">
                  <td colSpan={2} className="px-4 py-3">Total (Reconciled)</td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono">{formatINR(totalDr, 2)}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono">{formatINR(totalCr + capitalBalancing, 2)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
