import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import authService from '../../services/authService';
import { extractErrorMessage } from '../../services/api';
import { getHomePathForRole } from '../../routes/ProtectedRoute';

export function LoginPage() {
  const { user, login, setupInitialAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // First-run municipal admin bootstrap state
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  const [setupName, setSetupName] = useState('Municipal Commissioner');
  const [setupEmail, setSetupEmail] = useState('admin@civicconnect.gov.in');
  const [setupPhone, setSetupPhone] = useState('+91 20 2550 1000');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  useEffect(() => {
    if (user) {
      navigate(getHomePathForRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    authService
      .getSetupStatus()
      .then((res) => setAdminSetupRequired(res.adminSetupRequired))
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedIn = await login(email, password);
      showToast(`Welcome back, ${signedIn.name}.`, 'success');
      navigate(getHomePathForRole(signedIn.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (setupPassword.length < 8) {
      setError('Admin password must be at least 8 characters long.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const admin = await setupInitialAdmin({
        name: setupName,
        email: setupEmail,
        password: setupPassword,
        phone: setupPhone,
      });
      showToast('Municipal administrator account initialized.', 'success');
      navigate(getHomePathForRole(admin.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not initialize administrator account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <Link to="/" className="text-lg font-bold text-[#0F2544] whitespace-nowrap">
          CivicConnect
        </Link>
        <Link
          to="/register"
          className="text-sm font-medium text-[#0F2544] hover:underline whitespace-nowrap"
        >
          Create Citizen Account
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-7">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                {showAdminSetup ? 'Initialize Admin Account' : 'Sign in to CivicConnect'}
              </h1>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              {showAdminSetup
                ? 'First-run setup: create the primary Municipal Administrator account to verify complaints and provision field workers.'
                : 'Use your Citizen, Municipal Admin, or Field Worker credentials.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-md bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {!showAdminSetup ? (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminSetup} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="setup-name" className="block text-sm font-medium text-slate-700">
                    Administrator full name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-email" className="block text-sm font-medium text-slate-700">
                    Official email
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-phone" className="block text-sm font-medium text-slate-700">
                    Office phone
                  </label>
                  <input
                    id="setup-phone"
                    type="tel"
                    value={setupPhone}
                    onChange={(e) => setSetupPhone(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-password" className="block text-sm font-medium text-slate-700">
                    Choose admin password (min 8 chars)
                  </label>
                  <input
                    id="setup-password"
                    type="password"
                    required
                    minLength={8}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-confirm" className="block text-sm font-medium text-slate-700">
                    Confirm password
                  </label>
                  <input
                    id="setup-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F2544] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminSetup(false);
                      setError('');
                    }}
                    className="flex-1 py-2.5 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
                  >
                    {submitting ? 'Creating...' : 'Create Admin'}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-slate-200 text-sm text-slate-600 flex items-center justify-between">
              <span>New citizen reporter?</span>
              <Link to="/register" className="font-semibold text-[#0F2544] hover:underline">
                Register here
              </Link>
            </div>
          </div>

          {adminSetupRequired && !showAdminSetup && (
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    First-run Municipal Admin setup available
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    No administrator account has been configured yet. Claim the primary admin role once to manage complaints, departments, and field workers.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminSetup(true);
                      setError('');
                    }}
                    className="mt-3 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] transition-colors"
                  >
                    Initialize Admin Account
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default LoginPage;
