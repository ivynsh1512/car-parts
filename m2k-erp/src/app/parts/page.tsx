'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ErpShell from '@/components/ErpShell';
import { formatINR, exportToExcel, exportToCsv } from '@/lib/format';
import { apiFetch } from '@/lib/api';
import { Plus, Download, Tag, Ban, X } from 'lucide-react';

function PartsContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [parts, setParts] = useState<Array<Record<string, unknown>>>([]);
  const [brands, setBrands] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [vehicles, setVehicles] = useState<Array<Record<string, unknown>>>([]);
  const [brandFilter, setBrandFilter] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [q, setQ] = useState(initialQ);
  const [customerDisc, setCustomerDisc] = useState(0);

  // Add part modal
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ part_no: '', name: '', brand_id: 'B_FORCE', category_id: 'CAT_ENG', mrp: '', purchase_rate: '', rack_code: '1', stock_good: '0' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() {
    const params = new URLSearchParams();
    if (brandFilter) params.set('brand', brandFilter);
    if (vehicleFilter) params.set('vehicle', vehicleFilter);
    if (stockFilter) params.set('stock', stockFilter);
    if (q) params.set('q', q);

    apiFetch(`/api/parts?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setParts(d.parts || []);
        setBrands(d.brands || []);
        setCategories(d.categories || []);
        setVehicles(d.vehicles || []);
      })
      .catch(() => {});
  }

  useEffect(() => {
    setQ(initialQ);
  }, [initialQ]);

  useEffect(() => {
    load();
  }, [brandFilter, vehicleFilter, stockFilter, q]);

  async function handleCreatePart(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await apiFetch('/api/parts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        mrp: Number(form.mrp),
        purchase_rate: Number(form.purchase_rate),
        stock_good: Number(form.stock_good),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || 'Failed to add part');
      return;
    }
    setAddOpen(false);
    setForm({ part_no: '', name: '', brand_id: 'B_FORCE', category_id: 'CAT_ENG', mrp: '', purchase_rate: '', rack_code: '1', stock_good: '0' });
    setMsg('Part added to catalogue.');
    load();
  }

  async function deactivatePart(id: string, partNo: string) {
    if (!confirm(`Stop using part ${partNo}? It stays in old bills but will be hidden from search.`)) return;
    const res = await apiFetch('/api/parts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'deactivate' }),
    });
    if (res.ok) {
      setMsg(`Part ${partNo} deactivated.`);
      load();
    }
  }

  function handleExport(kind: 'xlsx' | 'csv') {
    const rows = parts.map((p) => ({
      PartNo: p.part_no,
      Brand: p.brand_code,
      Name: p.name,
      HSN: p.hsn,
      GST_Pct: p.gst_pct,
      MRP: p.mrp,
      NetRate: Number((Number(p.mrp) * (1 - customerDisc / 100)).toFixed(2)),
      Rack: `${p.rack_code}-${p.rack_row}`,
      GoodStock: p.stock_good,
    }));
    if (kind === 'xlsx') exportToExcel(rows, 'M2K_Parts_Price_List');
    else exportToCsv(rows, 'M2K_Parts_Price_List');
  }

  return (
    <ErpShell title="Parts Catalogue & Price Lists" subtitle="Vehicle Fitment · OEM Cross-Reference · Barcode & Rack Mapping">
      <div className="space-y-5">
        {/* Filters & Actions */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter part no, OEM, name..."
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-52 outline-none focus:border-indigo-500"
            />
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={String(b.id)} value={String(b.code)}>
                  {String(b.code)}
                </option>
              ))}
            </select>
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Vehicles</option>
              {vehicles.map((v) => (
                <option key={String(v.id)} value={String(v.id)}>
                  {String(v.model)}
                </option>
              ))}
            </select>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Any Stock</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>
            <select
              value={customerDisc}
              onChange={(e) => setCustomerDisc(Number(e.target.value))}
              className="px-3 py-1.5 text-xs border border-indigo-200 bg-indigo-50 text-indigo-800 font-semibold rounded-lg"
            >
              <option value={0}>Price List: MRP Only</option>
              <option value={10}>Gujarat Fleet Spares (10% off)</option>
              <option value={15}>Baroda Transport Co. (15% off)</option>
              <option value={18}>Surat Commercial Motors (18% off)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => handleExport('xlsx')}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
            <button
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" /> Add Part
            </button>
          </div>
        </div>

        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{msg}</div>}

        {/* Parts Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="px-4 py-3">Part No / OEM</th>
                <th className="px-4 py-3">Name / Category</th>
                <th className="px-3 py-3">Rack</th>
                <th className="px-3 py-3 text-right">Stock</th>
                <th className="px-3 py-3 text-right">MRP</th>
                {customerDisc > 0 && <th className="px-3 py-3 text-right">Net ({customerDisc}% off)</th>}
                <th className="px-3 py-3 text-right">Avg Cost</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {parts.map((p) => (
                <tr key={String(p.id)} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-indigo-700">{String(p.part_no)}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{String(p.brand_code)} · HSN {String(p.hsn)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{String(p.name)}</div>
                    <div className="text-[11px] text-slate-500">{String(p.category_name)}</div>
                  </td>
                  <td className="px-3 py-3 font-mono font-semibold text-slate-700">
                    <span className="px-2 py-0.5 rounded bg-slate-100">
                      {String(p.rack_code)}-{String(p.rack_row)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span
                      className={`font-bold tabular-nums ${
                        Number(p.stock_good) === 0
                          ? 'text-rose-600'
                          : Number(p.stock_good) <= Number(p.min_stock)
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {String(p.stock_good)} {String(p.unit)}
                    </span>
                    {Number(p.stock_transit) > 0 && (
                      <div className="text-[10px] text-indigo-600">+{String(p.stock_transit)} transit</div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-bold tabular-nums">{formatINR(Number(p.mrp))}</td>
                  {customerDisc > 0 && (
                    <td className="px-3 py-3 text-right font-bold text-indigo-700 tabular-nums">
                      {formatINR(Number(p.mrp) * (1 - customerDisc / 100), 2)}
                    </td>
                  )}
                  <td className="px-3 py-3 text-right tabular-nums text-slate-600">
                    {p.avg_cost !== null ? formatINR(Number(p.avg_cost), 2) : 'Hidden'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => deactivatePart(String(p.id), String(p.part_no))}
                      title="Stop using this part"
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Part Modal */}
        {addOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-indigo-600" /> Add New Spare Part
                </h3>
                <button onClick={() => setAddOpen(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleCreatePart} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Brand Part No *</label>
                    <input
                      value={form.part_no}
                      onChange={(e) => setForm({ ...form, part_no: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      placeholder="e.g. A000099990001"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Brand</label>
                    <select
                      value={form.brand_id}
                      onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      {brands.map((b) => (
                        <option key={String(b.id)} value={String(b.id)}>
                          {String(b.code)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Part Description *</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="e.g. FORCE WATER PUMP ASSY"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">MRP (Incl GST) *</label>
                    <input
                      type="number"
                      value={form.mrp}
                      onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Purchase Rate</label>
                    <input
                      type="number"
                      value={form.purchase_rate}
                      onChange={(e) => setForm({ ...form, purchase_rate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Opening Stock</label>
                    <input
                      type="number"
                      value={form.stock_good}
                      onChange={(e) => setForm({ ...form, stock_good: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
                {err && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold">{err}</div>}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg font-semibold">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold">
                    Save Part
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

export default function PartsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading catalogue...</div>}>
      <PartsContent />
    </Suspense>
  );
}
