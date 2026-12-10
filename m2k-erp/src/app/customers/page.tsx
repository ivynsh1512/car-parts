'use client';

import React, { useEffect, useState } from 'react';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Users, ShieldCheck, Plus, X, AlertCircle } from 'lucide-react';

export default function CustomersPage() {
  const [tab, setTab] = useState<'customers' | 'outstanding' | 'warranty'>('customers');
  const [customers, setCustomers] = useState<Array<Record<string, unknown>>>([]);
  const [claims, setClaims] = useState<Array<Record<string, unknown>>>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', city: 'Ahmedabad', gstin: '', customer_type: 'Dealer', credit_limit: 100000, owner_whatsapp: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  function load() {
    apiFetch('/api/customers')
      .then((r) => r.json())
      .then((d) => {
        setCustomers(d.customers || []);
        setClaims(d.warrantyClaims || []);
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const res = await apiFetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_customer', ...form }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || 'Failed');
      return;
    }
    setAddOpen(false);
    setForm({ name: '', city: 'Ahmedabad', gstin: '', customer_type: 'Dealer', credit_limit: 100000, owner_whatsapp: '' });
    setMsg(`Customer ${form.name} (${d.partyCode}) added.`);
    load();
  }

  async function advanceWarranty(id: string, stage: string) {
    await apiFetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'warranty_transition', claim_id: id, stage }),
    });
    setMsg(`Warranty claim updated to ${stage}.`);
    load();
  }

  return (
    <ErpShell title="Customers, Outstanding & Warranty" subtitle="Dealer Credit Limits · Brand Discounts · 4-Stage Warranty Claims">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
            {[
              { k: 'customers', label: `Customers (${customers.length})` },
              { k: 'outstanding', label: 'Outstanding & Ageing' },
              { k: 'warranty', label: `Warranty Claims (${claims.length})` },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k as 'customers' | 'outstanding' | 'warranty')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === t.k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> New Customer
          </button>
        </div>

        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{msg}</div>}

        {tab === 'customers' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {customers.map((c) => (
              <div key={String(c.id)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600" /> {String(c.name)}
                    </div>
                    <div className="text-xs text-slate-500">{String(c.city)} · {String(c.customer_type)} · {String(c.party_code)}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                    {String(c.salesperson_name || 'Admin')}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500">GSTIN: {String(c.gstin || 'Unregistered')}</div>
                <div className="pt-2 border-t border-slate-100 flex justify-between text-xs">
                  <span>Balance: <strong>{formatINR(Number(c.balance))}</strong></span>
                  <span className={Number(c.overdue) > 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                    Overdue: {formatINR(Number(c.overdue))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'outstanding' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Salesperson</th>
                  <th className="px-3 py-3 text-right">Not Due</th>
                  <th className="px-3 py-3 text-right">Overdue</th>
                  <th className="px-3 py-3 text-right">Total Balance</th>
                  <th className="px-4 py-3 text-right">Credit Limit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers
                  .filter((c) => Number(c.balance) > 0)
                  .map((c) => (
                    <tr key={String(c.id)}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{String(c.name)} ({String(c.city)})</td>
                      <td className="px-4 py-3">{String(c.salesperson_name || 'Admin')}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatINR(Math.max(0, Number(c.balance) - Number(c.overdue)))}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-rose-600 font-bold">{formatINR(Number(c.overdue))}</td>
                      <td className="px-3 py-3 text-right tabular-nums font-bold">{formatINR(Number(c.balance))}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-500">{formatINR(Number(c.credit_limit))}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'warranty' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Claim No</th>
                  <th className="px-4 py-3">Customer / Part</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {claims.map((w) => (
                  <tr key={String(w.id)}>
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">{String(w.claim_no)}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{String(w.customer_name)} — {String(w.part_no)}</div>
                      <div className="text-slate-500">{String(w.issue)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                        {String(w.stage)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {w.stage === 'NEW' && (
                        <button
                          onClick={() => advanceWarranty(String(w.id), 'TO_SEND')}
                          className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg font-semibold"
                        >
                          Replace & Send
                        </button>
                      )}
                      {w.stage === 'TO_SEND' && (
                        <button
                          onClick={() => advanceWarranty(String(w.id), 'WITH_SUPPLIER')}
                          className="px-2.5 py-1 bg-amber-600 text-white rounded-lg font-semibold"
                        >
                          Send to Supplier
                        </button>
                      )}
                      {w.stage === 'WITH_SUPPLIER' && (
                        <button
                          onClick={() => advanceWarranty(String(w.id), 'CLOSED')}
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-semibold"
                        >
                          Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {addOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" /> Register New Customer / Dealer
                </h3>
                <button onClick={() => setAddOpen(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={createCustomer} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Business Name *</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="e.g. Patel Auto Spares"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">City</label>
                    <input
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">GSTIN (Optional)</label>
                    <input
                      value={form.gstin}
                      onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                      placeholder="24ABCDE1234F1Z5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Type</label>
                    <select
                      value={form.customer_type}
                      onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option>Dealer</option>
                      <option>Retailer</option>
                      <option>Workshop</option>
                      <option>Distributor</option>
                      <option>Fleet</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Credit Limit (₹)</label>
                    <input
                      type="number"
                      value={form.credit_limit}
                      onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
                {err && (
                  <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> {err}
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg font-semibold">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold">
                    Save Customer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
