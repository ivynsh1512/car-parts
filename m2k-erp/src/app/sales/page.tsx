'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ErpShell from '@/components/ErpShell';
import { formatINR } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Plus, PackageCheck, FileCheck2 } from 'lucide-react';

export default function SalesFulfillmentPage() {
  const [tab, setTab] = useState<'orders' | 'challans' | 'quotes'>('orders');
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [challans, setChallans] = useState<Array<Record<string, unknown>>>([]);
  const [challanItems, setChallanItems] = useState<Array<Record<string, unknown>>>([]);
  const [msg, setMsg] = useState('');

  function load() {
    apiFetch('/api/sales')
      .then((r) => r.json())
      .then((d) => {
        setOrders(d.orders || []);
        setChallans(d.challans || []);
        setChallanItems(d.challanItems || []);
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  async function markPicked(challanId: string) {
    setMsg('');
    const res = await apiFetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'pick_challan', challan_id: challanId, picker_name: 'Ramesh', cartons: 2 }),
    });
    if (res.ok) {
      setMsg('Challan marked Picked by Ramesh (2 cartons). Ready to invoice!');
      load();
    }
  }

  async function convertToInvoice(challanId: string) {
    setMsg('');
    const res = await apiFetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'convert_challan_invoice', challan_id: challanId }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || 'Cannot convert to invoice');
      return;
    }
    setMsg(`Converted to GST Invoice ${d.invoiceNo} (stock deducted & ledger updated).`);
    load();
  }

  const soList = orders.filter((o) => o.doc_type === 'SO');
  const qtList = orders.filter((o) => o.doc_type === 'QUOTE');

  return (
    <ErpShell title="Orders, Challans & Picking" subtitle="Order-to-Cash Fulfillment & Rack-Ordered Picking">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
            {[
              { k: 'orders', label: `Sales Orders (${soList.length})` },
              { k: 'challans', label: `Challans & Picking (${challans.length})` },
              { k: 'quotes', label: `Quotations (${qtList.length})` },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k as 'orders' | 'challans' | 'quotes')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === t.k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link
            href="/sales/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> New Sales Order / Bill
          </Link>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
            {msg}
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Order No</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Salesperson</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {soList.map((o) => (
                  <tr key={String(o.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-700">{String(o.doc_no)}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{String(o.customer_name)}</div>
                      <div className="text-slate-500">{String(o.customer_city)}</div>
                    </td>
                    <td className="px-4 py-3">{String(o.salesperson_name)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold text-[11px] ${
                          o.status === 'WAITING_APPROVAL'
                            ? 'bg-rose-100 text-rose-700'
                            : o.status === 'OPEN'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {String(o.status)}
                      </span>
                      {Boolean(o.hold_reason) && (
                        <div className="text-[11px] text-rose-600 mt-0.5">{String(o.hold_reason)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatINR(Number(o.grand_total))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'challans' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {challans.map((ch) => {
              const items = challanItems.filter((i) => i.challan_id === ch.id);
              return (
                <div key={String(ch.id)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-mono text-sm font-bold text-indigo-700">{String(ch.challan_no)}</div>
                      <div className="text-xs font-semibold text-slate-900">{String(ch.customer_name)} ({String(ch.customer_city)})</div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        ch.status === 'TO_PICK'
                          ? 'bg-amber-100 text-amber-800'
                          : ch.status === 'PICKED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {String(ch.status)}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 text-xs border-t border-b border-slate-100 py-1">
                    {items.map((it) => (
                      <div key={String(it.id)} className="py-2 flex items-center justify-between">
                        <div>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-700 mr-2">
                            Rack {String(it.rack_code)}-{String(it.rack_row)}
                          </span>
                          <span className="font-mono font-semibold">{String(it.part_no)}</span>
                          <div className="text-slate-500 mt-0.5">{String(it.part_name)}</div>
                        </div>
                        <div className="font-bold text-slate-900">{String(it.qty)} pc</div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="text-[11px] text-slate-500">
                      {ch.picker_name ? `Picker: ${ch.picker_name} · ${ch.cartons} cartons` : 'Unassigned'}
                    </div>
                    {ch.status === 'TO_PICK' && (
                      <button
                        onClick={() => markPicked(String(ch.id))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700"
                      >
                        <PackageCheck className="w-3.5 h-3.5" /> Complete Picking
                      </button>
                    )}
                    {ch.status === 'PICKED' && (
                      <button
                        onClick={() => convertToInvoice(String(ch.id))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" /> Make GST Invoice
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'quotes' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="px-4 py-3">Quote No</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {qtList.map((q) => (
                  <tr key={String(q.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-700">{String(q.doc_no)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{String(q.customer_name)}</td>
                    <td className="px-4 py-3">{String(q.status)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatINR(Number(q.grand_total))}</td>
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
