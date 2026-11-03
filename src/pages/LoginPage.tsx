import { FormEvent, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export function LoginPage() {
  const { session, loading, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && session) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    if (mode === 'signin') {
      const { error: err } = await signIn(email.trim(), password);
      if (err) setError(err);
    } else {
      const { error: err } = await signUp(email.trim(), password, fullName.trim());
      if (err) setError(err);
      else setMessage('Check your email to confirm, or sign in if confirmations are disabled.');
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-brand via-brand-dark to-slate-900 text-white p-12">
        <div>
          <p className="text-2xl font-bold">WorkHub HRMS</p>
          <p className="text-white/70 text-sm mt-1">Human resources platform</p>
        </div>
        <div>
          <h2 className="text-3xl font-bold leading-tight max-w-md">Manage people, time off, and approvals in one place.</h2>
          <ul className="mt-8 space-y-3 text-sm text-white/85">
            <li>· Attendance and leave workflows</li>
            <li>· Manager approval inbox</li>
            <li>· Company announcements and team directory</li>
          </ul>
        </div>
        <p className="text-xs text-white/50">© WorkHub</p>
      </div>

      <div className="flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8">
            <p className="text-xl font-bold text-slate-900">WorkHub HRMS</p>
            <p className="text-sm text-slate-500">Sign in to continue</p>
          </div>

          <div className="rounded-2xl bg-white shadow-lg border border-slate-200/80 p-8">
            <h1 className="text-xl font-bold text-slate-900">{mode === 'signin' ? 'Welcome back' : 'Create account'}</h1>
            <p className="text-sm text-slate-500 mt-1">Sign in with your work email</p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              {mode === 'signup' && (
                <label className="block text-sm">
                  <span className="text-slate-600 font-medium">Full name</span>
                  <input
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </label>
              )}
              <label className="block text-sm">
                <span className="text-slate-600 font-medium">Email</span>
                <input
                  type="email"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600 font-medium">Password</span>
                <input
                  type="password"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </label>
              {error && <p className="text-sm text-rose-600">{error}</p>}
              {message && <p className="text-sm text-emerald-600">{message}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-brand py-3 text-white font-semibold hover:bg-brand-dark disabled:opacity-60 shadow-sm shadow-brand/30"
              >
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <button
              type="button"
              className="mt-4 text-sm text-brand font-medium hover:underline"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            >
              {mode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
