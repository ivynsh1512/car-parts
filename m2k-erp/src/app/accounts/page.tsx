'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Landmark, CheckCircle2, AlertCircle } from 'lucide-react';

export default function AccountsPage() {
  const [vouchers, setVouchers] = useState<Array<Record<string, unknown>>>([]);
  const [statements, setStatements] = useState<Record<string, number> | null>(null);
  const [form, setForm] = useState({
    voucher_type: 'RC',
    party_name: '',
    account_name: 'Bank of Baroda CC A/c',
    to_account: 'Cash',
    amount: '',
    voucher_date: '2026-12-10',
    ref_no: '',
    note: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() {
    apiFetch('/api/accounts')
      .then((r) => r.json())
      .then((d) => {
        setVouchers(d.vouchers || []);
        setStatements(d.statements || null);
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function postVoucher(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await apiFetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_voucher',
        ...form,
        amount: Number(form.amount),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || 'Failed to post voucher');
      return;
    }
    setMsg(`Voucher ${d.voucherNo} posted successfully.`);
    setForm((f) => ({ ...f, party_name: '', amount: '', ref_no: '', note: '' }));
    load();
  }

  async function markReconciled(id: string) {
    await apiFetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reconcile_voucher', id }),
    });
    load();
  }

  return (
    <ErpShell title="Accounts, Vouchers & Bank Reconciliation" subtitle="Cash & Bank Books · Double-Entry Vouchers · Book Lock Guard">
      <div className="space-y-6">
        {statements && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <div className="text-xs font-semibold text-slate-500">Cash in Hand</div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{formatINR(statements.cashBalance)}</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-indigo-600" /> Bank of Baroda CC A/c
              </div>
              <div className="text-2xl font-bold text-indigo-700 tabular-nums mt-1">{formatINR(statements.bobCcBalance)}</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-emerald-600" /> Bank of Baroda Current A/c
              </div>
              <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{formatINR(statements.bobCurrentBalance)}</div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={postVoucher} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-900">Record Accounting Voucher</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Voucher Type</label>
                <select
                  value={form.voucher_type}
                  onChange={(e) => setForm({ ...form, voucher_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="RC">Receipt (RC)</option>
                  <option value="PY">Payment (PY)</option>
                  <option value="EX">Expense (EX)</option>
                  <option value="CT">Contra (CT)</option>
                  <option value="JV">Journal (JV)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  value={form.voucher_date}
                  onChange={(e) => setForm({ ...form, voucher_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            {form.voucher_type !== 'CT' && (
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Party / Expense Head *</label>
                <input
                  value={form.party_name}
                  onChange={(e) => setForm({ ...form, party_name: e.target.value })}
                  placeholder="e.g. Sorath Auto Traders or Godown Rent"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  {form.voucher_type === 'CT' ? 'From Account' : 'Account'}
                </label>
                <select
                  value={form.account_name}
                  onChange={(e) => setForm({ ...form, account_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option>Bank of Baroda CC A/c</option>
                  <option>Bank of Baroda Current A/c</option>
                  <option>Cash</option>
                </select>
              </div>
              {form.voucher_type === 'CT' ? (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">To Account</label>
                  <select
                    value={form.to_account}
                    onChange={(e) => setForm({ ...form, to_account: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option>Cash</option>
                    <option>Bank of Baroda CC A/c</option>
                    <option>Bank of Baroda Current A/c</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              )}
            </div>

            {form.voucher_type === 'CT' && (
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            {err && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> {err}
              </div>
            )}
            {msg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> {msg}
              </div>
            )}
            <button type="submit" className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700">
              Post Voucher
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Voucher</th>
                  <th className="px-4 py-3">Party / Account</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Bank Reco</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vouchers.map((v) => (
                  <tr key={String(v.id)}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-indigo-700">{String(v.voucher_no)}</div>
                      <div className="text-[11px] text-slate-500">{String(v.voucher_date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{String(v.party_name)}</div>
                      <div className="text-[11px] text-slate-500">{String(v.account_name)}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">{formatINR(Number(v.amount))}</td>
                    <td className="px-4 py-3 text-right">
                      {v.reconciled ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Cleared
                        </span>
                      ) : (
                        <button
                          onClick={() => markReconciled(String(v.id))}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                        >
                          Mark Cleared
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ErpShell>
  );
}
