import { createClient, type Session } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, API_BASE } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

/** Edge function ke liye auth header. Login na ho to null. */
export async function authHeaders(): Promise<Record<string, string> | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  return {
    Authorization: `Bearer ${token}`,
    apikey: SUPABASE_ANON_KEY,
  };
}

/** Signup bina email verification ke — edge function admin API se user banata hai. */
export async function signUpDirect(
  email: string,
  password: string,
  name: string
): Promise<{ ok: boolean; error?: string; code?: string }> {
  const res = await fetch(`${API_BASE}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ email, password, name }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error || 'Signup fail ho gaya', code: data?.code };
  }
  return { ok: true };
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string; session?: Session }> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg = /invalid/i.test(error.message)
      ? 'Email ya password galat hai'
      : error.message;
    return { ok: false, error: msg };
  }
  return { ok: true, session: data.session ?? undefined };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
