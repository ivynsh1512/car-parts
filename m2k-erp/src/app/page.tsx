'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, ArrowRight, Wrench, Delete, Eye, EyeOff } from 'lucide-react';
import { apiFetch, setStoredToken } from '@/lib/api';
import { useAuth } from '@/components/AuthContext';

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
  const { user, refreshUser } = useAuth();
  const [users, setUsers] = useState<DemoUser[]>([
    { id: 'u1', name: 'Admin', username: 'admin', role_name: 'Admin', avatar_color: '#0284c7' },
    { id: 'u2', name: 'Rohan', username: 'rohan', role_name: 'Accountant', avatar_color: '#2563eb' },
    { id: 'u3', name: 'Aarav', username: 'aarav', role_name: 'Salesperson', avatar_color: '#059669' },
    { id: 'u4', name: 'Vikram', username: 'vikram', role_name: 'Warehouse staff', avatar_color: '#d97706' },
    { id: 'u5', name: 'Nikhil', username: 'nikhil', role_name: 'Purchase manager', avatar_color: '#7c3aed' },
    { id: 'u6', name: 'Karan', username: 'karan', role_name: 'Salesperson', avatar_color: '#0d9488' },
  ]);
  const [selectedId, setSelectedId] = useState<string>('u1');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
      return;
    }
    apiFetch('/api/auth/login')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.users?.length) setUsers(d.users);
      })
      .catch(() => {});
  }, [user, router]);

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
      await refreshUser();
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
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-indigo-50 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Light Airy Brand Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-sky-50 to-indigo-50/70 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-200/80">
          <div className="flex items-center justify-between lg:justify-start gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sky-600 flex items-center justify-center shadow-sm text-white">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold tracking-tight text-base text-slate-900">M2K ENTERPRISES</div>
                <div className="text-xs text-sky-700 font-medium">Force Motors Spare Parts</div>
              </div>
            </div>
            <span className="lg:hidden px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-semibold text-sky-700">
              Ahmedabad · GJ
            </span>
          </div>

          <div className="hidden lg:block my-8 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-sky-200 text-sky-700 text-xs font-semibold shadow-2xs">
              <ShieldCheck className="w-3.5 h-3.5" /> GSTIN 24BUSPS1823E1ZI
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 leading-snug">
              Wholesale Spares,<br />
              <span className="text-sky-600">Rack to Balance Sheet.</span>
            </h1>
            <p className="text-slate-600 text-xs leading-relaxed">
              Manage Force Motors spare parts, dealer credit limits, rack-ordered picking, GRN landed costs, GST returns, and AI inventory insights in one workspace.
            </p>
          </div>

          <div className="hidden lg:grid grid-cols-2 gap-3 pt-4 border-t border-slate-200/80 text-[11px]">
            <div className="bg-white/80 p-2.5 rounded-xl border border-slate-200/60">
              <div className="text-slate-500">Cloud Database</div>
              <div className="font-bold text-slate-800 mt-0.5">Cloudflare D1 Edge</div>
            </div>
            <div className="bg-white/80 p-2.5 rounded-xl border border-slate-200/60">
              <div className="text-slate-500">Access Control</div>
              <div className="font-bold text-slate-800 mt-0.5">5-Role Server RBAC</div>
            </div>
          </div>
        </div>

        {/* Right PIN Sign-In */}
        <div className="lg:col-span-7 p-5 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Staff Sign-In</h2>
              <p className="text-xs text-slate-500">Choose your profile and enter 4-digit PIN</p>
            </div>
            {activeUser && (
              <button
                type="button"
                onClick={() => {
                  const demoPin = DEMO_PINS[activeUser.id] || '1111';
                  setPin(demoPin);
                  submitLogin(activeUser.id, demoPin);
                }}
                className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition-colors border border-sky-200/70"
              >
                Quick Sign-In ({DEMO_PINS[activeUser.id] || '1111'})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
                      ? 'border-sky-600 bg-sky-50/70 ring-2 ring-sky-600/15'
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitLogin(selectedId, pin);
            }}
            className="space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                PIN for <span className="text-sky-700">{activeUser?.name}</span>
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
                      className={`h-11 rounded-xl border-2 flex items-center justify-center text-lg font-mono font-bold transition-all cursor-text ${
                        ch
                          ? 'border-sky-600 bg-sky-50/40 text-slate-900'
                          : isCurrent
                          ? 'border-sky-400 bg-white ring-2 ring-sky-500/15'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                    >
                      {ch ? (showPin ? ch : '●') : ''}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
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
              className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-xs"
            >
              {busy ? 'Verifying PIN...' : 'Open Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
