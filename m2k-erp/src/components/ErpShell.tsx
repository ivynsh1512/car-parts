'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, ShoppingCart, Package, Warehouse, Truck, Users, BookOpen,
  Settings, Search, ScanBarcode, Bell, Sparkles, LogOut, Menu, X, ChevronRight,
  FileText, ClipboardList, Receipt, ShieldCheck, ArrowLeftRight, BarChart3, Send
} from 'lucide-react';
import { formatINR } from '@/lib/format';
import { apiFetch, setStoredToken } from '@/lib/api';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  roleName: string;
  maxDiscountPct: number;
  monthlyTarget: number;
  avatarColor: string;
  permissions: Record<string, boolean>;
}

interface NavGroup {
  label: string;
  items: Array<{ label: string; href: string; icon: React.ReactNode; show: (u: AuthUser) => boolean }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" />, show: () => true },
    ],
  },
  {
    label: 'Sales & Dispatch',
    items: [
      { label: 'New Order / Bill', href: '/sales/new', icon: <ShoppingCart className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' || u.permissions.create_sales },
      { label: 'Orders & Challans', href: '/sales', icon: <ClipboardList className="w-4 h-4" />, show: () => true },
      { label: 'Invoices & LR', href: '/invoices', icon: <FileText className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' || u.permissions.create_sales || u.permissions.manage_accounts },
    ],
  },
  {
    label: 'Parts & Inventory',
    items: [
      { label: 'Parts Catalogue', href: '/parts', icon: <Package className="w-4 h-4" />, show: () => true },
      { label: 'Stock & Racks', href: '/stock', icon: <Warehouse className="w-4 h-4" />, show: () => true },
    ],
  },
  {
    label: 'Purchase & Suppliers',
    items: [
      { label: 'Purchase & Inward', href: '/purchase', icon: <Truck className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' || u.permissions.manage_purchase || u.roleName === 'Warehouse staff' },
    ],
  },
  {
    label: 'Customers & Warranty',
    items: [
      { label: 'Customers & Claims', href: '/customers', icon: <Users className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' || u.permissions.manage_customers || u.roleName === 'Warehouse staff' || u.roleName === 'Purchase manager' },
    ],
  },
  {
    label: 'Accounts & GST',
    items: [
      { label: 'Accounts & Vouchers', href: '/accounts', icon: <BookOpen className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' || u.permissions.manage_accounts },
      { label: 'GST & Statements', href: '/reports', icon: <BarChart3 className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' || u.permissions.manage_gst || u.roleName === 'Purchase manager' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Approvals & Admin', href: '/admin', icon: <ShieldCheck className="w-4 h-4" />, show: (u) => u.roleName === 'Admin' },
    ],
  },
];

export default function ErpShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [approvalsCount, setApprovalsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Search state
  const [searchQ, setSearchQ] = useState('');
  const [searchRes, setSearchRes] = useState<{ parts: Array<Record<string, unknown>>; customers: Array<Record<string, unknown>> } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Barcode modal
  const [scanOpen, setScanOpen] = useState(false);
  const [scanCode, setScanCode] = useState('');

  // AI Copilot drawer
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([
    { role: 'ai', text: 'Hello! I am the M2K AI Business Copilot. Ask me about low stock, reorder quantities, overdue customers, or monthly profit.' },
  ]);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    apiFetch('/api/auth/me')
      .then((r) => {
        if (r.status === 401) {
          setStoredToken('');
          router.replace('/');
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d?.user) {
          setUser(d.user);
          setApprovalsCount(d.approvalsCount || 0);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const q = searchQ.trim();
    if (!q) {
      setSearchRes(null);
      return;
    }
    const t = setTimeout(() => {
      apiFetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setSearchRes(d))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [searchQ]);

  async function handleLogout() {
    setStoredToken('');
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/');
  }

  async function handleAiSubmit(e: React.FormEvent) {
    e.preventDefault();
    const prompt = aiInput.trim();
    if (!prompt || aiBusy) return;
    setAiMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setAiInput('');
    setAiBusy(true);
    try {
      const res = await apiFetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const d = await res.json();
      setAiMessages((prev) => [...prev, { role: 'ai', text: d.reply || 'No response' }]);
    } finally {
      setAiBusy(false);
    }
  }

  async function handleBarcodeFind(e: React.FormEvent) {
    e.preventDefault();
    if (!scanCode.trim()) return;
    setScanOpen(false);
    router.push(`/parts?q=${encodeURIComponent(scanCode.trim())}`);
    setScanCode('');
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-500 text-sm font-medium">
          <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          Loading M2K ENTERPRISES ERP...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <Link href="/dashboard" className="block">
            <div className="text-sm font-bold tracking-wide text-white">M2K ENTERPRISES</div>
            <div className="text-[11px] text-indigo-300 font-medium">Force Motors Spare Parts</div>
          </Link>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((grp) => {
            const visibleItems = grp.items.filter((i) => i.show(user));
            if (visibleItems.length === 0) return null;
            return (
              <div key={grp.label}>
                <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {grp.label}
                </div>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          active
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {item.icon}
                          {item.label}
                        </span>
                        {item.href === '/admin' && approvalsCount > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                            {approvalsCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.name.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{user.roleName}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Switch Login / Logout"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {title || 'M2K ENTERPRISES'}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {subtitle || 'Ahmedabad, Gujarat · GSTIN 24BUSPS1823E1ZI'}
              </p>
            </div>
          </div>

          {/* Search + Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden md:block w-72 lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQ.trim()) {
                    router.push(`/parts?q=${encodeURIComponent(searchQ.trim())}`);
                    setSearchRes(null);
                  }
                }}
                placeholder="Search part, OEM, party... (Ctrl+K)"
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-100 border border-transparent focus:bg-white focus:border-indigo-400 rounded-lg outline-none transition-all"
              />
              {searchRes && (searchRes.parts.length > 0 || searchRes.customers.length > 0) && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 max-h-80 overflow-y-auto">
                  {searchRes.parts.map((p) => (
                    <button
                      key={String(p.id)}
                      onClick={() => {
                        setSearchRes(null);
                        setSearchQ('');
                        router.push(`/parts?q=${encodeURIComponent(String(p.part_no))}`);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-indigo-50 flex items-center justify-between border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-semibold text-indigo-700">{String(p.part_no)}</div>
                        <div className="text-xs text-slate-700 truncate">{String(p.name)}</div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <div className="text-[11px] font-medium text-slate-600">Rack {String(p.rack_code)}-{String(p.rack_row)}</div>
                        <div className="text-[11px] text-emerald-700 font-semibold">{String(p.stock_good)} pc · {formatINR(Number(p.mrp))}</div>
                      </div>
                    </button>
                  ))}
                  {searchRes.customers.map((c) => (
                    <button
                      key={String(c.id)}
                      onClick={() => {
                        setSearchRes(null);
                        setSearchQ('');
                        router.push('/customers');
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between border-t border-slate-100"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{String(c.name)}</div>
                        <div className="text-[11px] text-slate-500">{String(c.city)}</div>
                      </div>
                      <div className="text-xs font-semibold text-slate-700">{formatINR(Number(c.balance))}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => setScanOpen(true)}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              title="Scan Barcode / USB Scanner"
            >
              <ScanBarcode className="w-4 h-4" />
            </button>

            {user.roleName === 'Admin' && (
              <Link
                href="/admin"
                className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                title="Pending Approvals"
              >
                <Bell className="w-4 h-4" />
                {approvalsCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 text-[10px] font-bold bg-rose-600 text-white rounded-full flex items-center justify-center">
                    {approvalsCount}
                  </span>
                )}
              </Link>
            )}

            <button
              onClick={() => setAiOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Copilot</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Barcode Modal */}
      {scanOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <ScanBarcode className="w-5 h-5 text-indigo-600" /> Scan Part Barcode
              </h3>
              <button onClick={() => setScanOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              USB/Bluetooth barcode scanners work automatically. Or enter a part number / barcode below:
            </p>
            <form onSubmit={handleBarcodeFind} className="flex gap-2">
              <input
                autoFocus
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                placeholder="e.g. A000026050470 or 890003824877"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-indigo-500 font-mono"
              />
              <button className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700">
                Find
              </button>
            </form>
          </div>
        </div>
      )}

      {/* AI Business Copilot Drawer */}
      {aiOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col border-l border-slate-200">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 text-white">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                <div>
                  <div className="font-bold text-sm">M2K AI Business Copilot</div>
                  <div className="text-[11px] text-indigo-100">RBAC-Enforced · Live SQLite Data ({user.roleName})</div>
                </div>
              </div>
              <button onClick={() => setAiOpen(false)} className="text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {aiMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl text-xs whitespace-pre-line leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white ml-8'
                      : 'bg-white text-slate-800 border border-slate-200 mr-6 shadow-2xs'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {aiBusy && <div className="text-xs text-slate-400 italic">Querying live ERP database...</div>}
            </div>

            <div className="p-3 border-t border-slate-200 bg-white space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {['Low stock & reorder', 'Overdue customers', 'Monthly profit', 'Pending approvals'].map((chip) => (
                  <button
                    key={chip}
                    onClick={() => setAiInput(chip)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-medium"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <form onSubmit={handleAiSubmit} className="flex gap-2">
                <input
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Ask M2K AI..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={aiBusy}
                  className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
