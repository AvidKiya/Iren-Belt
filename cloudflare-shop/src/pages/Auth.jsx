import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, useToast } from '../lib/store.jsx';

export default function Auth() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const next = params.get('next') || '/account';

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
        toast.success('خوش آمدید!');
      } else {
        await register(form);
        toast.success('حساب کاربری شما ساخته شد.');
      }
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nx-container nx-page">
      <div className="nx-auth">
        <div className="nx-auth-card">
          <h1>{mode === 'login' ? 'ورود به حساب' : 'ساخت حساب کاربری'}</h1>
          <p>
            {mode === 'login'
              ? 'برای پیگیری سفارش و ثبت دیدگاه وارد شوید.'
              : 'در کمتر از یک دقیقه عضو شوید و خرید کنید.'}
          </p>

          {error && <div className="nx-form-error">{error}</div>}

          <form onSubmit={submit}>
            {mode === 'register' && (
              <label className="nx-field">
                <span>نام و نام خانوادگی</span>
                <input
                  className="nx-input"
                  value={form.name}
                  onChange={(event) => update({ name: event.target.value })}
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label className="nx-field">
              <span>ایمیل</span>
              <input
                className="nx-input"
                type="email"
                value={form.email}
                onChange={(event) => update({ email: event.target.value })}
                autoComplete="email"
                required
              />
            </label>

            {mode === 'register' && (
              <label className="nx-field">
                <span>شمارهٔ موبایل</span>
                <input
                  className="nx-input"
                  value={form.phone}
                  onChange={(event) => update({ phone: event.target.value })}
                  placeholder="09120000000"
                  inputMode="tel"
                  autoComplete="tel"
                />
              </label>
            )}

            <label className="nx-field">
              <span>رمز عبور</span>
              <input
                className="nx-input"
                type="password"
                value={form.password}
                onChange={(event) => update({ password: event.target.value })}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
              />
            </label>

            <button type="submit" className="nx-button nx-button--gold nx-button--block" disabled={busy}>
              {busy ? <span className="nx-spin" /> : (mode === 'login' ? 'ورود' : 'ثبت‌نام')}
            </button>
          </form>

          <p style={{ marginTop: 18, textAlign: 'center' }}>
            {mode === 'login' ? 'حساب کاربری ندارید؟ ' : 'قبلاً ثبت‌نام کرده‌اید؟ '}
            <button
              type="button"
              className="nx-link"
              onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
            >
              {mode === 'login' ? 'ثبت‌نام کنید' : 'وارد شوید'}
            </button>
          </p>

          <p style={{ marginTop: 14, textAlign: 'center' }}>
            <Link to="/" className="nx-link" style={{ fontSize: 'var(--nx-text-xs)' }}>
              بازگشت به فروشگاه
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
