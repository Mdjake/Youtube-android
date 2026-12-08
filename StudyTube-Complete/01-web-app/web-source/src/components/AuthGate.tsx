import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, signInWithPassword, signUpDirect } from '../lib/supabase';
import { APP_NAME } from '../lib/config';

interface Props {
  children: React.ReactNode;
}

/**
 * Login gate. Session na ho to login/signup screen dikhata hai.
 * Signup ke baad seedha login — koi email verification nahi.
 */
export function AuthGate({ children }: Props) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session ?? null);
      setChecking(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next ?? null);
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError('Email theek se daalo');
      return;
    }
    if (password.length < 6) {
      setError('Password kam se kam 6 characters ka ho');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const created = await signUpDirect(cleanEmail, password, name.trim());

        if (!created.ok) {
          // Email pehle se hai -> usi password se login try karo
          if (created.code === 'already_registered') {
            const retry = await signInWithPassword(cleanEmail, password);
            if (!retry.ok) {
              setMode('login');
              setError(
                'Ye email pehle se registered hai, par password match nahi hua. Login tab se sahi password daalo.'
              );
              return;
            }
          } else {
            setError(created.error || 'Signup fail ho gaya');
            return;
          }
        } else {
          const login = await signInWithPassword(cleanEmail, password);
          if (!login.ok) {
            setMode('login');
            setNotice('Account ban gaya. Ab password se login karo.');
            return;
          }
        }
      } else {
        const login = await signInWithPassword(cleanEmail, password);
        if (!login.ok) {
          setError(login.error || 'Login fail ho gaya');
          return;
        }
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kuch galat ho gaya');
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f]">
        <div className="w-10 h-10 rounded-full border-4 border-white/15 border-t-[#ff0033] animate-spin" />
      </div>
    );
  }

  if (session) return <>{children}</>;

  const isSignup = mode === 'signup';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0f0f0f] text-[#f1f1f1] px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-[#ff0033] flex items-center justify-center mb-4">
            <svg viewBox="0 0 24 24" className="w-8 h-8 text-white" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
          <p className="text-sm text-white/50 mt-1">Sirf padhai, koi timepass nahi</p>
          <p className="text-[11px] text-white/30 mt-3 tracking-wide">
            Developed by <span className="text-[#ff0033]/80 font-semibold">Developer Saif</span>
          </p>
        </div>

        <div className="flex bg-white/5 rounded-xl p-1 mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setNotice(null);
            }}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
              !isSignup ? 'bg-[#ff0033] text-white' : 'text-white/60'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              setNotice(null);
            }}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
              isSignup ? 'bg-[#ff0033] text-white' : 'text-white/60'
            }`}
          >
            Naya account
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          {isSignup && (
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Naam"
              autoComplete="name"
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm outline-none focus:border-[#ff0033]/60 placeholder:text-white/30"
            />
          )}

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            inputMode="email"
            className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm outline-none focus:border-[#ff0033]/60 placeholder:text-white/30"
          />

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm outline-none focus:border-[#ff0033]/60 placeholder:text-white/30"
          />

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-[#ff0033] text-white text-sm font-semibold disabled:opacity-50 active:scale-[0.99] transition"
          >
            {busy ? 'Ruko zara...' : isSignup ? 'Account banao' : 'Login karo'}
          </button>
        </form>

        <p className="text-[11px] text-center text-white/30 mt-5 leading-relaxed">
          {isSignup
            ? 'Account turant ban jayega — koi email verification nahi.'
            : 'Pehle se account hai to wahi email aur password daalo.'}
        </p>

        <p className="text-[10px] text-center text-white/20 mt-3">
          StudyTube · by Developer Saif
        </p>
      </div>
    </div>
  );
}
