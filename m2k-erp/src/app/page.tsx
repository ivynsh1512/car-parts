'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Lock, ArrowRight, Wrench } from 'lucide-react';

interface DemoUser {
  id: string;
  name: string;
  username: string;
  role_name: string;
  avatar_color: string;
}

export default function LoginPage() {
  const router = useRouter();
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [selectedId, setSelectedId] = useState<string>('u1');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => {
        if (r.ok) router.replace('/dashboard');
      })
      .catch(() => {});

    fetch('/api/auth/login')
      .then((r) => r.json())
      .then((d) => {
        if (d.users) setUsers(d.users);
      })
      .catch(() => {});
  }, [router]);

  async function submitLogin(userId: string, enteredPin: string) {
    if (!userId || !enteredPin || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, pin: enteredPin }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || 'Login failed');
        setPin('');
        setBusy(false);
        return;
      }
      router.push('/dashboard');
    } catch {
      setError('Network error');
      setBusy(false);
    }
  }

  function handlePinChange(val: string) {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setPin(clean);
    setError('');
    if (clean.length === 4) {
      submitLogin(selectedId, clean);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand Hero */}
      <div className="lg:w-1/2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-violet-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg">
            <Wrench className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold tracking-wide text-base">M2K ENTERPRISES</div>
            <div className="text-xs text-indigo-300">Force Motors Spare Parts · Ahmedabad</div>
          </div>
        </div>

        <div className="relative z-10 my-12 lg:my-0 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> Enterprise Wholesale ERP · GSTIN 24BUSPS1823E1ZI
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
            Every part, its rack,<br />
            <span className="text-indigo-400">and its true margin.</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-md leading-relaxed">
            Complete Order-to-Cash, Rack-Ordered Picking, Purchase Landed-Cost GRN, Double-Entry Accounting, GST Compliance, and AI Business Intelligence.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs">
          <div>
            <div className="text-slate-400">Server Security</div>
            <div className="font-semibold text-white mt-0.5">HMAC + RBAC</div>
          </div>
          <div>
            <div className="text-slate-400">Database</div>
            <div className="font-semibold text-white mt-0.5">SQLite ACID</div>
          </div>
          <div>
            <div className="text-slate-400">Compliance</div>
            <div className="font-semibold text-white mt-0.5">GST + IRN Lock</div>
          </div>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="lg:w-1/2 bg-slate-50 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">Sign in to Workspace</h2>
            <p className="text-xs text-slate-500 mt-1">
              Select your staff profile and enter your 4-digit PIN (server-verified).
            </p>
          </div>

          {/* User Grid */}
          <div className="grid grid-cols-2 gap-2.5 mb-6">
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
                    setTimeout(() => pinRef.current?.focus(), 20);
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                    style={{ backgroundColor: u.avatar_color }}
                  >
                    {u.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{u.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{u.role_name}</div>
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
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Security PIN</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={pinRef}
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => handlePinChange(e.target.value)}
                  placeholder="Enter 4-digit PIN"
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 font-mono tracking-widest"
                />
              </div>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !pin}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {busy ? 'Verifying...' : 'Open ERP Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
            <span className="font-semibold text-slate-700">Demo Staff PINs:</span> Admin <code className="bg-slate-100 px-1 rounded">1111</code> · Account <code className="bg-slate-100 px-1 rounded">2222</code> · Jignesh <code className="bg-slate-100 px-1 rounded">3333</code> · Mahesh <code className="bg-slate-100 px-1 rounded">4444</code> · Ketan <code className="bg-slate-100 px-1 rounded">5555</code> · Vipul <code className="bg-slate-100 px-1 rounded">6666</code>
          </div>
        </div>
      </div>
    </div>
  );
}
