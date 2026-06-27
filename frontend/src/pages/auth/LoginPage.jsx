import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuthStore from '../../context/authStore';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading } = useAuthStore();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await login(form);
      toast.success(`Welcome back, ${data.user.name}!`);
      // Route by role
      if (data.user.role === 'kitchen_staff') {
        const bid = data.user.business?._id || data.user.business;
        navigate(`/kitchen/${bid}`);
      } else if (data.user.role === 'store_staff') {
        const bid = data.user.business?._id || data.user.business;
        navigate(`/store/${bid}`);
      } else if (data.user.role === 'cashier' || data.user.role === 'waiter') {
        const bid = data.user.business?._id || data.user.business;
        navigate(`/pos/${bid}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(err.message || 'Login failed');
    }
  };

  return (
    <div style={styles.page}>
      {/* Background decoration */}
      <div style={styles.bgDecor} />

      <div style={styles.container}>
        {/* Logo */}
        <div style={styles.logo}>
          <div style={styles.logoIcon}>⚡</div>
          <span style={styles.logoText}>SmartPOS</span>
        </div>

        <div style={styles.card}>
          <div style={styles.header}>
            <h1 style={styles.title}>Welcome back</h1>
            <p style={styles.subtitle}>Sign in to your account</p>
          </div>

          {/* Quick fill demo buttons */}
          <div style={styles.demoRow}>
            {[
              { label: 'Owner', email: 'owner@smartpos.com' },
              { label: 'Cashier', email: 'cashier@smartpos.com' },
              { label: 'Kitchen', email: 'kitchen@smartpos.com' }
            ].map(d => (
              <button key={d.label} style={styles.demoBtn} onClick={() => setForm({ email: d.email, password: 'password123' })}>
                {d.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={styles.form}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                className="form-input"
                type="email"
                placeholder="you@business.com"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="form-input"
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  required
                  style={{ paddingRight: '44px' }}
                />
                <button type="button" onClick={() => setShowPass(!showPass)} style={styles.eyeBtn}>
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={isLoading}>
              {isLoading ? <span className="spinner" /> : 'Sign In'}
            </button>
          </form>

          <p style={styles.registerLink}>
            Don't have an account? <Link to="/register">Create one</Link>
          </p>
        </div>

        <p style={styles.footer}>Demo password: <code style={styles.code}>password123</code></p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg-primary)', padding: '24px', position: 'relative', overflow: 'hidden'
  },
  bgDecor: {
    position: 'fixed', top: '-40%', right: '-20%', width: '600px', height: '600px',
    background: 'radial-gradient(circle, rgba(255,107,53,0.08) 0%, transparent 70%)',
    borderRadius: '50%', pointerEvents: 'none'
  },
  container: { width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px' },
  logo: { display: 'flex', alignItems: 'center', gap: '10px' },
  logoIcon: { fontSize: '28px' },
  logoText: { fontFamily: 'var(--font-display)', fontSize: '1.75rem', fontWeight: '800', color: 'var(--text-primary)' },
  card: {
    width: '100%', background: 'var(--bg-card)', border: '1px solid var(--border)',
    borderRadius: '20px', padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px'
  },
  header: { textAlign: 'center' },
  title: { fontSize: '1.5rem', marginBottom: '6px' },
  subtitle: { color: 'var(--text-secondary)', fontSize: '0.9rem' },
  demoRow: { display: 'flex', gap: '8px' },
  demoBtn: {
    flex: 1, padding: '6px', background: 'var(--bg-elevated)', border: '1px solid var(--border)',
    borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '0.75rem', cursor: 'pointer',
    fontFamily: 'var(--font-body)', transition: 'all 150ms'
  },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  eyeBtn: {
    position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
    background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', padding: '2px'
  },
  registerLink: { textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-secondary)' },
  footer: { color: 'var(--text-muted)', fontSize: '0.8rem' },
  code: { background: 'var(--bg-elevated)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }
};
