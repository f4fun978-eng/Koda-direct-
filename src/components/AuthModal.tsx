import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import {
  formatAuthError,
  signInWithGmailPassword,
  signInWithGoogle,
  signUpWithGmailPassword,
} from '../lib/firebase';
import {
  validateGmailAuthInput,
  type GmailAuthValidationErrors,
} from '../utils/storeLogic';

interface AuthModalProps {
  open: boolean;
  storeName?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({
  open,
  storeName = 'KOVA Direct',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ageConsentAccepted, setAgeConsentAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<GmailAuthValidationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    setFieldErrors({});
    setServerError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errors = validateGmailAuthInput({
      mode,
      fullName: displayName,
      email,
      password,
      confirmPassword,
      ageConsentAccepted,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithGmailPassword(displayName, email, password);
      } else {
        await signInWithGmailPassword(email, password);
      }
      setPassword('');
      setConfirmPassword('');
      onSuccess?.();
      onClose();
    } catch (err) {
      setServerError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setServerError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
      onClose();
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg) setServerError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-t-3xl border border-[#DDD6CA] bg-[#FFFEFA] p-6 text-[#181411] shadow-2xl dark:border-[#2E2A25] dark:bg-[#191715] dark:text-[#F4EFE6] sm:rounded-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#615850] transition-colors hover:bg-[#EFE9DD] hover:text-[#181411] dark:text-[#A39A90] dark:hover:bg-[#26221E] dark:hover:text-[#F4EFE6]"
        >
          <X className="h-4 w-4" />
        </button>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-primary)]">
            {storeName} Account
          </p>
          <h2
            id="auth-modal-title"
            className="mt-1 text-2xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]"
          >
            {mode === 'signin' ? 'Sign in with Gmail' : 'Create your account'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#615850] dark:text-[#A39A90]">
            {mode === 'signin'
              ? 'Use your Gmail and personal password — no OTP required. Saved delivery addresses and orders sync automatically.'
              : 'Register with your Gmail address and choose your own password directly. No OTP verification step.'}
          </p>
        </div>

        {/* Mode Switch Tabs */}
        <div
          className="mt-5 grid grid-cols-2 rounded-xl bg-[#EFE9DD] p-1 dark:bg-[#24201C]"
          role="tablist"
          aria-label="Account mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            tabIndex={mode === 'signin' ? 0 : -1}
            onClick={() => switchMode('signin')}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                switchMode('signup');
              }
            }}
            className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'signin'
                ? 'bg-[#FFFEFA] text-[#181411] shadow-xs dark:bg-[#171513] dark:text-[#F4EFE6]'
                : 'text-[#5C534B] hover:text-[#181411] dark:text-[#B8AFA4] dark:hover:text-[#F4EFE6]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            tabIndex={mode === 'signup' ? 0 : -1}
            onClick={() => switchMode('signup')}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                switchMode('signin');
              }
            }}
            className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-[#FFFEFA] text-[#181411] shadow-xs dark:bg-[#171513] dark:text-[#F4EFE6]'
                : 'text-[#5C534B] hover:text-[#181411] dark:text-[#B8AFA4] dark:hover:text-[#F4EFE6]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
              >
                Full Name
              </label>
              <div className="relative mt-1.5">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C534B] dark:text-[#B8AFA4]" aria-hidden="true" />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="h-11 w-full rounded-xl border border-[#CEC5B6] bg-white pl-9 pr-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
                />
              </div>
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{fieldErrors.fullName}</p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Gmail Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C534B] dark:text-[#B8AFA4]" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="h-11 w-full rounded-xl border border-[#CEC5B6] bg-white pl-9 pr-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              {mode === 'signup' ? 'Create Password' : 'Password'}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C534B] dark:text-[#B8AFA4]" aria-hidden="true" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-11 w-full rounded-xl border border-[#CEC5B6] bg-white pl-9 pr-11 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#615850] hover:bg-[#EFE9DD] hover:text-[#181411] dark:text-[#A39A90] dark:hover:bg-[#2C2722] dark:hover:text-[#F4EFE6]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{fieldErrors.password}</p>
            )}
          </div>

          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-confirm"
                className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
              >
                Confirm Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C534B] dark:text-[#B8AFA4]" aria-hidden="true" />
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="h-11 w-full rounded-xl border border-[#CEC5B6] bg-white pl-9 pr-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
                />
              </div>
              {fieldErrors.confirmPassword && (
                <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">
                  {fieldErrors.confirmPassword}
                </p>
              )}

              <div className="mt-3.5 rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-3 dark:border-[#2F2B26] dark:bg-[#221F1C]">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#181411] dark:text-[#F4EFE6]">
                  <input
                    id="auth-age-consent"
                    data-testid="auth-age-consent-checkbox"
                    type="checkbox"
                    checked={ageConsentAccepted}
                    onChange={(e) => setAgeConsentAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#8F8579] accent-[#2F4F44]"
                  />
                  <span>
                    I confirm that I am <strong>18 years or older</strong>, or creating this account with verifiable parent/guardian consent.
                  </span>
                </label>
                {fieldErrors.ageConsent && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#A13221] dark:text-[#F29C8B]">
                    {fieldErrors.ageConsent}
                  </p>
                )}
              </div>
            </div>
          )}

          {serverError && (
            <p
              role="alert"
              className="rounded-xl border border-[#C2412D]/25 bg-[#FDF2F0] px-3.5 py-2.5 text-xs leading-relaxed text-[#A13221] dark:bg-[#2B1A17] dark:text-[#F29C8B]"
            >
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:bg-[#C7BEB2] dark:disabled:bg-[#3A3530]"
          >
            {busy
              ? mode === 'signup'
                ? 'Creating Account...'
                : 'Signing In...'
              : mode === 'signup'
                ? 'Create Account with Gmail'
                : 'Sign In'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#DDD6CA] dark:bg-[#2E2A25]" />
          <span className="text-[11px] font-medium text-[#5C534B] dark:text-[#B8AFA4]">or continue instantly</span>
          <div className="h-px flex-1 bg-[#DDD6CA] dark:bg-[#2E2A25]" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogleSignIn()}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#CEC5B6] bg-white px-4 text-sm font-semibold text-[#181411] transition-colors hover:border-[#181411] hover:bg-[#F5F1E9] disabled:opacity-60 dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:hover:border-[#F4EFE6] dark:hover:bg-[#2A2622]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4.01-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>
      </div>
    </div>
  );
}
