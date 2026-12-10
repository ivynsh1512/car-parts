'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ErpShell from '@/components/ErpShell';
import { formatINR, formatLakhs } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import {
  ShoppingCart, ClipboardCheck, Truck, Package, AlertTriangle,
  TrendingUp, ArrowUpRight, Warehouse, Receipt, CheckCircle2, Sparkles
} from 'lucide-react';

interface DashboardData {
  period: string;
  financials: {
    sales: number;
    invoicesCount: number;
    costOfParts: number;
    expenses: number;
    profit: number;
    purchases: number;
    receivables: number;
    overdueReceivables: number;
    payables: number;
    paySuppliersCount: number;
  } | null;
  personalSales: { sales: number; invoices: number; target: number } | null;
  pipeline: {
    waitingApproval: number;
    makeChallan: number;
    toPick: number;
    makeInvoice: number;
    checkPack: number;
    lrPending: number;
  };
  alerts: {
    approvalsWaiting: number | null;
    outOfStock: number;
    belowMinimum: number;
    customersOverdue: number | null;
    warrantyOpen: number;
    inTransitBills: number | null;
    claimsPending: number | null;
    einvPending: number | null;
  };
  godown: { name: string; pieces: number; partsCount: number; costValue: number | null };
  bestParts: Array<{ id: string; part_no: string; name: string; qty: number; amount: number | null }>;
  recentTx: Array<{ doc_no: string; party: string; type: string; dt: string; amount: number }>;
  chartDays: Array<{ day: string; amount: number }>;
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<'d' | 'm' | 'y'>('m');
  const [data, setData] = useState<DashboardData | null>(null);
  const [aiRecs, setAiRecs] = useState<Array<{ priority: string; title: string; detail: string; href: string; cta: string }>>([]);

  useEffect(() => {
    apiFetch(`/api/dashboard?p=${period}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, [period]);

  useEffect(() => {
    apiFetch('/api/ai')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.recommendations) setAiRecs(d.recommendations);
      })
      .catch(() => {});
  }, []);

  const maxChart = data?.chartDays?.length ? Math.max(...data.chartDays.map((c) => c.amount), 1) : 1;

  return (
    <ErpShell title="Enterprise Dashboard" subtitle="M2K ENTERPRISES · Force Motors Spare Parts · Thursday, 10 Dec">
      {!data ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading dashboard metrics...</div>
      ) : (
        <div className="space-y-6">
          {/* Financial KPI Card (Admin & Accountant) */}
          {data.financials && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                  {[
                    { k: 'd', label: 'Today' },
                    { k: 'm', label: 'This month' },
                    { k: 'y', label: 'This year' },
                  ].map((tab) => (
                    <button
                      key={tab.k}
                      onClick={() => setPeriod(tab.k as 'd' | 'm' | 'y')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        period === tab.k
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="text-xs text-slate-500 font-medium">
                  {data.financials.invoicesCount} active invoices · before GST
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
                <div className="col-span-2 lg:col-span-1">
                  <div className="text-xs font-medium text-slate-500">Sales</div>
                  <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-1">
                    {formatINR(data.financials.sales)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Cost of parts</div>
                  <div className="text-lg font-bold text-slate-800 tabular-nums mt-1">
                    {formatLakhs(data.financials.costOfParts)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Expenses</div>
                  <div className="text-lg font-bold text-amber-600 tabular-nums mt-1">
                    {formatINR(data.financials.expenses)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Net Profit</div>
                  <div
                    className={`text-lg font-bold tabular-nums mt-1 ${
                      data.financials.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {formatINR(data.financials.profit)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Purchases</div>
                  <div className="text-lg font-bold text-indigo-700 tabular-nums mt-1">
                    {formatLakhs(data.financials.purchases)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Salesperson Personal Target Card */}
          {data.personalSales && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">Your Monthly Sales</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                    {formatINR(data.personalSales.sales)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Monthly Target</div>
                  <div className="text-sm font-bold text-slate-800 tabular-nums">
                    {formatINR(data.personalSales.target)}
                  </div>
                </div>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((data.personalSales.sales / (data.personalSales.target || 1)) * 100)
                    )}%`,
                  }}
                />
              </div>
              <div className="text-xs text-slate-500 mt-2">
                {data.personalSales.invoices} invoices billed ·{' '}
                {Math.round((data.personalSales.sales / (data.personalSales.target || 1)) * 100)}% of target achieved
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/sales/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-sm hover:bg-indigo-700"
            >
              <ShoppingCart className="w-4 h-4" /> New Sales Order / Bill
            </Link>
            <Link
              href="/sales"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <ClipboardCheck className="w-4 h-4 text-indigo-600" /> Make Challan & Picking
            </Link>
            <Link
              href="/purchase"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <Truck className="w-4 h-4 text-emerald-600" /> Purchase & Inward GRN
            </Link>
            <Link
              href="/parts"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <Package className="w-4 h-4 text-amber-600" /> Parts Catalogue
            </Link>
            {data.financials && (
              <Link
                href="/accounts"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <Receipt className="w-4 h-4 text-violet-600" /> Record Receipt / Voucher
              </Link>
            )}
          </div>

          {/* AI Today's Recommended Actions */}
          {aiRecs.length > 0 && (
            <div className="bg-gradient-to-r from-sky-50 via-white to-indigo-50/70 rounded-2xl border border-sky-200/80 p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-600" /> AI Today&apos;s Recommended Actions
                </h2>
                <span className="text-[11px] font-semibold text-sky-700 bg-white px-2.5 py-0.5 rounded-full border border-sky-200">
                  Live Priority Brief
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {aiRecs.slice(0, 3).map((rec) => (
                  <Link
                    key={rec.title}
                    href={rec.href}
                    className="bg-white rounded-xl border border-slate-200/90 p-3.5 hover:border-sky-400 hover:shadow-xs transition-all flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            rec.priority === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rec.priority}
                        </span>
                        <span className="text-[11px] font-semibold text-sky-700 flex items-center gap-0.5">
                          {rec.cta} <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900">{rec.title}</div>
                      <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">{rec.detail}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Orders Moving Pipeline */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Orders Moving Pipeline</h2>
              <Link href="/sales" className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
                Open Fulfillment <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Waiting Approval', val: data.pipeline.waitingApproval, href: '/admin', tone: 'rose' },
                { label: 'Make Challan', val: data.pipeline.makeChallan, href: '/sales', tone: 'indigo' },
                { label: 'To Pick', val: data.pipeline.toPick, href: '/sales', tone: 'amber' },
                { label: 'Make Invoice', val: data.pipeline.makeInvoice, href: '/sales', tone: 'emerald' },
                { label: 'Check & Pack', val: data.pipeline.checkPack, href: '/invoices', tone: 'slate' },
                { label: 'LR Pending', val: data.pipeline.lrPending, href: '/invoices', tone: 'violet' },
              ].map((s) => (
                <Link
                  key={s.label}
                  href={s.href}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-indigo-300 transition-all"
                >
                  <div className="text-xl font-bold text-slate-900 tabular-nums">{s.val}</div>
                  <div className="text-xs font-medium text-slate-600 mt-0.5">{s.label}</div>
                </Link>
              ))}
            </div>
          </div>

          {/* Middle 2-Column Grid: Alerts + Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Needs Attention */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Needs Attention
              </h2>
              <div className="divide-y divide-slate-100">
                {data.alerts.approvalsWaiting !== null && (
                  <Link href="/admin" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                    <span className="text-xs font-medium text-slate-700">Approvals waiting</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                      {data.alerts.approvalsWaiting}
                    </span>
                  </Link>
                )}
                <Link href="/stock" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                  <span className="text-xs font-medium text-slate-700">Out of stock parts</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                    {data.alerts.outOfStock}
                  </span>
                </Link>
                <Link href="/stock" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                  <span className="text-xs font-medium text-slate-700">Below minimum stock</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">
                    {data.alerts.belowMinimum}
                  </span>
                </Link>
                {data.alerts.customersOverdue !== null && (
                  <Link href="/customers" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                    <span className="text-xs font-medium text-slate-700">Customers overdue</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">
                      {data.alerts.customersOverdue}
                    </span>
                  </Link>
                )}
                <Link href="/customers" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                  <span className="text-xs font-medium text-slate-700">Warranty claims open</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                    {data.alerts.warrantyOpen}
                  </span>
                </Link>
                {data.alerts.inTransitBills !== null && (
                  <Link href="/purchase" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                    <span className="text-xs font-medium text-slate-700">Purchase bills in transit</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">
                      {data.alerts.inTransitBills}
                    </span>
                  </Link>
                )}
                {data.alerts.einvPending !== null && (
                  <Link href="/reports" className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg">
                    <span className="text-xs font-medium text-slate-700">E-invoice IRN pending</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">
                      {data.alerts.einvPending}
                    </span>
                  </Link>
                )}
              </div>
            </div>

            {/* Right Column: Godown + 14-Day Sales Chart */}
            <div className="lg:col-span-7 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Link href="/stock" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:border-indigo-300 transition-all">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Godown Stock</span>
                    <Warehouse className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-lg font-bold text-slate-900">{data.godown.name}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {data.godown.pieces.toLocaleString('en-IN')} pcs · {data.godown.partsCount} active parts
                  </div>
                  {data.godown.costValue !== null && (
                    <div className="text-sm font-bold text-emerald-700 mt-2 tabular-nums">
                      {formatLakhs(data.godown.costValue)} at cost
                    </div>
                  )}
                </Link>

                {data.financials ? (
                  <Link href="/customers" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:border-indigo-300 transition-all">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Receivables & Payables</span>
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-slate-600">To receive</span>
                      <span className="text-base font-bold text-slate-900 tabular-nums">{formatLakhs(data.financials.receivables)}</span>
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-xs text-rose-600">Overdue</span>
                      <span className="text-xs font-bold text-rose-600 tabular-nums">{formatLakhs(data.financials.overdueReceivables)}</span>
                    </div>
                    <div className="flex items-baseline justify-between mt-2 pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-600">To pay ({data.financials.paySuppliersCount} sups)</span>
                      <span className="text-sm font-bold text-indigo-700 tabular-nums">{formatLakhs(data.financials.payables)}</span>
                    </div>
                  </Link>
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-center">
                    <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                      <CheckCircle2 className="w-4 h-4" /> Role-Scoped View Active
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Financial balances and P&L metrics are restricted to Admin & Accountant roles.
                    </p>
                  </div>
                )}
              </div>

              {data.chartDays.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-bold text-slate-900">Sales Trend (Last 14 Days)</h2>
                    <span className="text-xs font-semibold text-slate-500">Daily Billing</span>
                  </div>
                  <div className="h-32 flex items-end gap-1.5">
                    {data.chartDays.map((c) => {
                      const pct = Math.max(4, Math.round((c.amount / maxChart) * 100));
                      return (
                        <div key={c.day} className="flex-1 flex flex-col items-center group">
                          <div className="w-full flex items-end justify-center h-24">
                            <div
                              title={`${c.day}: ${formatINR(c.amount)}`}
                              className={`w-full rounded-t-md transition-all ${
                                c.amount === 0
                                  ? 'bg-slate-100 h-1'
                                  : 'bg-indigo-500 group-hover:bg-indigo-700'
                              }`}
                              style={{ height: c.amount === 0 ? '4px' : `${pct}%` }}
                            />
                          </div>
                          <span className="text-[9px] text-slate-400 mt-1.5 truncate w-full text-center">
                            {c.day.split(' ')[0]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Grid: Best Selling Parts + Recent Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Best Moving Parts</h2>
              <div className="divide-y divide-slate-100">
                {data.bestParts.map((bp) => (
                  <Link
                    key={bp.id}
                    href={`/parts?q=${encodeURIComponent(bp.part_no)}`}
                    className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-xs font-mono font-semibold text-indigo-700">{bp.part_no}</div>
                      <div className="text-xs text-slate-700 truncate">{bp.name}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold text-slate-900">{bp.qty} pc</div>
                      {bp.amount !== null && (
                        <div className="text-[11px] text-slate-500 tabular-nums">{formatINR(bp.amount)}</div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {data.recentTx.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Recent Vouchers & Transactions</h2>
                <div className="divide-y divide-slate-100">
                  {data.recentTx.map((tx) => (
                    <div key={tx.doc_no} className="py-2.5 flex items-center justify-between px-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{tx.party}</div>
                        <div className="text-[11px] text-slate-500">
                          {tx.doc_no} · {tx.dt}
                        </div>
                      </div>
                      <div
                        className={`text-xs font-bold tabular-nums ${
                          tx.type === 'PY' || tx.type === 'EX' ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {tx.type === 'PY' || tx.type === 'EX' ? `−${formatINR(tx.amount)}` : formatINR(tx.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </ErpShell>
  );
}
