// @ts-nocheck
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Lock,
  User,
  Phone,
  ShieldCheck,
  Download,
  KeyRound,
  UserPlus,
  LogIn,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { ROUTE_PATHS, getDefaultRouteForRole } from '@/lib/index';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type AuthMode = 'login' | 'signup' | 'forgot';

const APK_URL = import.meta.env.VITE_ANDROID_APK_URL || '/BritiumRiderApp.apk';

export default function Login() {
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState(() => localStorage.getItem('britium_login_email') || '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [rememberEmail, setRememberEmail] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const title = useMemo(() => {
    if (mode === 'signup') return 'Request Account Access';
    if (mode === 'forgot') return 'Reset Password';
    return 'Welcome Back';
  }, [mode]);

  const subtitle = useMemo(() => {
    if (mode === 'signup') return 'Create an account request for approval by Super Admin.';
    if (mode === 'forgot') return 'Enter your email to receive a password reset link.';
    return 'Sign in to Britium Enterprise Portal.';
  }, [mode]);

  function validEmail(value: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError('');
    setMessage('');
  }

  async function handleLogin() {
    setError('');
    setMessage('');

    if (!validEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!password.trim()) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);

    try {
      const loginEmail = email.trim().toLowerCase();

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

      if (authError) throw authError;
      if (!data.user) throw new Error('Login failed. Please try again.');

      if (rememberEmail) {
        localStorage.setItem('britium_login_email', loginEmail);
      } else {
        localStorage.removeItem('britium_login_email');
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role,is_approved,is_active,status')
        .eq('id', data.user.id)
        .maybeSingle();

      const superAdminEmails = ['md@britiumexpress.com', 'sai@britiumexpress.com'];
      const isSuperAdminEmail = superAdminEmails.includes(loginEmail);

      if (!isSuperAdminEmail && profile) {
        if (profile.is_approved === false) {
          await supabase.auth.signOut();
          setError('Your account is pending approval by Super Admin.');
          return;
        }

        if (profile.is_active === false || profile.status === 'blocked' || profile.status === 'suspended') {
          await supabase.auth.signOut();
          setError('Your account is blocked or inactive. Please contact Super Admin.');
          return;
        }
      }

      const role = String(profile?.role || (isSuperAdminEmail ? 'superadmin' : 'ops'));
      const target = getDefaultRouteForRole(role) || ROUTE_PATHS.DASHBOARD;

      setMessage('Login successful. Redirecting...');
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup() {
    setError('');
    setMessage('');

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }

    if (!validEmail(email)) {
      setError('Valid email is required.');
      return;
    }

    if (!password || password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);

    try {
      const signupEmail = email.trim().toLowerCase();

      const { data, error: signupError } = await supabase.auth.signUp({
        email: signupEmail,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            role: 'pending',
          },
        },
      });

      if (signupError) throw signupError;

      if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          email: signupEmail,
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          role: 'pending',
          is_approved: false,
          is_active: false,
          status: 'pending_approval',
          updated_at: new Date().toISOString(),
        } as any);
      }

      setMessage('Account request submitted. Please wait for Super Admin approval.');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account request.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError('');
    setMessage('');

    if (!validEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: `${window.location.origin}/#/reset-password`,
        },
      );

      if (resetError) throw resetError;

      setMessage('Password reset link sent. Please check your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLink() {
    setError('');
    setMessage('');

    if (!validEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/#/dashboard`,
        },
      });

      if (otpError) throw otpError;

      setMessage('Magic login link sent. Please check your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send magic link.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (mode === 'login') {
      await handleLogin();
    } else if (mode === 'signup') {
      await handleSignup();
    } else {
      await handleForgotPassword();
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-slate-950">
      <section className="relative hidden overflow-hidden lg:block">
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src="/background.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/85 via-slate-900/65 to-amber-900/40" />

        <div className="relative z-10 flex h-full flex-col justify-between p-10 text-white">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Britium Express"
              className="h-14 w-14 rounded-2xl bg-white/95 object-contain p-2 shadow-xl"
            />
            <div>
              <div className="text-2xl font-black tracking-wide">Britium Express</div>
              <div className="text-sm text-white/75">Enterprise Operations Portal</div>
            </div>
          </div>

          <div className="max-w-xl">
            <div className="mb-4 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm backdrop-blur">
              Secure logistics command center
            </div>
            <h1 className="text-5xl font-black leading-tight">
              Pickup, Delivery, Finance, COD and Field Operations
            </h1>
            <p className="mt-5 text-lg text-white/80">
              Real-time enterprise portal synchronized with rider, driver and helper apps.
            </p>
          </div>

          <div className="text-xs text-white/60">© Britium Express. Secure access only.</div>
        </div>
      </section>

      <section className="relative flex min-h-screen items-center justify-center bg-slate-50 px-6 py-10">
        <div className="absolute inset-0 lg:hidden">
          <video
            className="h-full w-full object-cover"
            src="/background.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
          />
          <div className="absolute inset-0 bg-slate-950/75" />
        </div>

        <div className="relative z-10 w-full max-w-md">
          <div className="mb-8 text-center lg:hidden">
            <img
              src="/logo.png"
              alt="Britium Express"
              className="mx-auto h-20 w-20 rounded-2xl bg-white object-contain p-2 shadow-xl"
            />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-6">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-blue-700">
                <ShieldCheck className="h-4 w-4" />
                Secure Access
              </div>
              <h1 className="text-3xl font-black text-slate-950">{title}</h1>
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            </div>

            <div className="mb-5 grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-xl px-3 py-2 text-sm font-bold ${mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`rounded-xl px-3 py-2 text-sm font-bold ${mode === 'signup' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className={`rounded-xl px-3 py-2 text-sm font-bold ${mode === 'forgot' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
              >
                Forgot
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            {message && (
              <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <div className="space-y-2">
                    <Label>Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        placeholder="Full name"
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="09..."
                        className="pl-10"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label>Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@britiumexpress.com"
                    autoComplete="username"
                    className="pl-10"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div className="space-y-2">
                  <Label>Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    Passwords are securely handled by Supabase Auth. They are not stored in browser code.
                  </p>
                </div>
              )}

              {mode === 'login' && (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(event) => setRememberEmail(event.target.checked)}
                    className="rounded"
                  />
                  Remember email
                </label>
              )}

              <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl font-bold">
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : mode === 'login' ? (
                  <LogIn className="mr-2 h-4 w-4" />
                ) : mode === 'signup' ? (
                  <UserPlus className="mr-2 h-4 w-4" />
                ) : (
                  <KeyRound className="mr-2 h-4 w-4" />
                )}

                {mode === 'login' ? 'Login' : mode === 'signup' ? 'Request Access' : 'Send Reset Link'}
              </Button>
            </form>

            {mode === 'login' && (
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={handleMagicLink}
                className="mt-3 h-11 w-full rounded-2xl font-semibold"
              >
                <Mail className="mr-2 h-4 w-4" />
                Send Magic Link
              </Button>
            )}

            <a
              href={APK_URL}
              download
              className="mt-4 flex h-11 w-full items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-sm font-bold text-amber-700 transition hover:bg-amber-100"
            >
              <Download className="mr-2 h-4 w-4" />
              Download Rider App APK
            </a>
          </div>

          <p className="mt-5 text-center text-xs text-slate-500 lg:text-slate-400">
            © Britium Express. Enterprise access is monitored and audited.
          </p>
        </div>
      </section>
    </div>
  );
}
