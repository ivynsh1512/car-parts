'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, ArrowRight, Wrench, Delete, Eye, EyeOff } from 'lucide-react';
import { apiFetch, setStoredToken } from '@/lib/api';

interface DemoUser {
  id: string;
  name: string;
  username: string;
  role_name: string;
  avatar_color: string;
}

const DEMO_PINS: Record<string, string> = {
  u1: '1111',
  u2: '2222',
  u3: '3333',
  u4: '4444',
  u5: '5555',
  u6: '6666',
};

export default function LoginPage() {
  const router = useRouter();
  const [users, setUsers] = useState<DemoUser[]>([
    { id: 'u1', name: 'Admin', username: 'admin', role_name: 'Admin', avatar_color: '#4f46e5' },
    { id: 'u2', name: 'Account', username: 'account', role_name: 'Accountant', avatar_color: '#0284c7' },
    { id: 'u3', name: 'Jignesh', username: 'jignesh', role_name: 'Salesperson', avatar_color: '#059669' },
    { id: 'u4', name: 'Mahesh', username: 'mahesh', role_name: 'Warehouse staff', avatar_color: '#d97706' },
    { id: 'u5', name: 'Ketan', username: 'ketan', role_name: 'Purchase manager', avatar_color: '#7c3aed' },
    { id: 'u6', name: 'Vipul', username: 'vipul', role_name: 'Salesperson', avatar_color: '#0d9488' },
  ]);
  const [selectedId, setSelectedId] = useState<string>('u1');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiFetch('/api/auth/me')
      .then((r) => {
        if (r.ok) router.replace('/dashboard');
      })
      .catch(() => {});

    apiFetch('/api/auth/login')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.users?.length) setUsers(d.users);
      })
      .catch(() => {});
  }, [router]);

  async function submitLogin(userId: string, enteredPin: string) {
    if (!userId || !enteredPin || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, pin: enteredPin }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error || `Login failed (${res.status})`);
        setPin('');
        setBusy(false);
        return;
      }
      if (d.token) setStoredToken(d.token);
      router.push('/dashboard');
    } catch {
      setError('Cannot reach ERP API server. Please check connection.');
      setBusy(false);
    }
  }

  function handlePinDigit(digit: string) {
    if (busy) return;
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    setError('');
    if (next.length === 4) {
      submitLogin(selectedId, next);
    }
  }

  const activeUser = users.find((u) => u.id === selectedId);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Compact Mobile Header + Desktop Hero */}
      <div className="lg:w-5/12 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white px-5 py-4 sm:p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between lg:justify-start gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg">
              <Wrench className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div>
              <div className="font-bold tracking-wide text-sm sm:text-base">M2K ENTERPRISES</div>
              <div className="text-[11px] text-indigo-300">Force Motors Spare Parts · Ahmedabad</div>
            </div>
          </div>
          <span className="lg:hidden px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-[10px] font-semibold text-indigo-200">
            GSTIN 24BUSPS1823E1ZI
          </span>
        </div>

        <div className="hidden lg:block relative z-10 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> Enterprise Wholesale ERP · GSTIN 24BUSPS1823E1ZI
          </div>
          <h1 className="text-4xl font-bold tracking-tight leading-tight">
            Every part, its rack,<br />
            <span className="text-indigo-400">and its true margin.</span>
          </h1>
          <p className="text-slate-300 text-sm max-w-md leading-relaxed">
            Order-to-Cash, Rack-Ordered Picking, Purchase Landed-Cost GRN, Double-Entry Accounting, GST Compliance, and AI Business Intelligence.
          </p>
        </div>

        <div className="hidden lg:grid relative z-10 grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs">
          <div>
            <div className="text-slate-400">Edge Database</div>
            <div className="font-semibold text-white mt-0.5">Cloudflare D1 / SQLite</div>
          </div>
          <div>
            <div className="text-slate-400">Security</div>
            <div className="font-semibold text-white mt-0.5">HMAC + RBAC</div>
          </div>
          <div>
            <div className="text-slate-400">Compliance</div>
            <div className="font-semibold text-white mt-0.5">GST + IRN Lock</div>
          </div>
        </div>
      </div>

      {/* Right Login Card — Always Above the Fold on Mobile */}
      <div className="flex-1 bg-slate-50 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Staff PIN Sign-In</h2>
              <p className="text-xs text-slate-500">Select profile & enter 4-digit PIN</p>
            </div>
            {activeUser && (
              <button
                type="button"
                onClick={() => {
                  const demoPin = DEMO_PINS[activeUser.id] || '1111';
                  setPin(demoPin);
                  submitLogin(activeUser.id, demoPin);
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors"
              >
                Quick Fill ({DEMO_PINS[activeUser.id] || '1111'})
              </button>
            )}
          </div>

          {/* Staff Selector */}
          <div className="grid grid-cols-2 gap-2">
            {users.map((u) => {
              const active = selectedId === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(u.id);
                    setError('');
                    setPin('');
                    pinRef.current?.focus();
                  }}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-600/20'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                    style={{ backgroundColor: u.avatar_color }}
                  >
                    {u.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{u.name}</div>
                    <div className="text-[10px] text-slate-500 truncate">{u.role_name}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 4-Box Visual PIN Display + Hidden Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitLogin(selectedId, pin);
            }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Enter PIN for <span className="text-indigo-700">{activeUser?.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1"
              >
                {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPin ? 'Hide' : 'Show'}
              </button>
            </div>

            <div className="relative" onClick={() => pinRef.current?.focus()}>
              <input
                ref={pinRef}
                type="tel"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => {
                  const clean = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPin(clean);
                  setError('');
                  if (clean.length === 4) submitLogin(selectedId, clean);
                }}
                className="sr-only"
                aria-label="4-digit PIN"
              />
              <div className="grid grid-cols-4 gap-2.5">
                {[0, 1, 2, 3].map((idx) => {
                  const ch = pin[idx];
                  const isCurrent = pin.length === idx;
                  return (
                    <div
                      key={idx}
                      className={`h-12 rounded-xl border-2 flex items-center justify-center text-lg font-mono font-bold transition-all cursor-text ${
                        ch
                          ? 'border-indigo-600 bg-indigo-50/40 text-slate-900'
                          : isCurrent
                          ? 'border-indigo-400 bg-white ring-2 ring-indigo-500/15'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                    >
                      {ch ? (showPin ? ch : '●') : ''}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact Touch/Click Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handlePinDigit(d)}
                  className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-sm font-bold text-slate-800 transition-all"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handlePinDigit('0')}
                className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-sm font-bold text-slate-800 transition-all"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                aria-label="Backspace"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || pin.length < 4}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {busy ? 'Verifying PIN...' : 'Unlock Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
