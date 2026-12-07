'use client';

import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  OFFICIAL_NEIGHBORHOOD_COUNT,
  SALVADOR_NEIGHBORHOODS,
  validateNeighborhoodSearch,
} from '@/lib/salvador-neighborhoods';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  defaultBairro: string;
  authLoading: boolean;
  authError: string | null;
  authNotice?: string | null;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (name: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onEnterPanel: (selectedBairro: string) => void;
}

function GoogleMarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.7 7.5l3.2 2.3C7.7 7.5 9.7 6 12 6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 8.3 2.6 5.2 4.7 3.7 7.5z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.4c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.5-1.9.9-3.4.9-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.2 4.8 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21 12.3c0-.7-.1-1.3-.2-1.9H12v3.8h5c-.2 1.2-.9 2.2-1.9 2.9l2.9 2.4c1.7-1.6 3-4.1 3-7.2z"
      />
    </svg>
  );
}

export function LoginScreen({
  defaultBairro,
  authLoading,
  authError,
  authNotice = null,
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onSignInGoogle,
  onEnterPanel,
}: LoginScreenProps) {
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [showQuickAccess, setShowQuickAccess] = useState(false);
  const [selectedBairro, setSelectedBairro] = useState(defaultBairro || 'Barra');
  const [bairroFilter, setBairroFilter] = useState('');

  const bairroSearch = useMemo(
    () => validateNeighborhoodSearch(bairroFilter),
    [bairroFilter]
  );

  const neighborhoodOptions = useMemo(() => {
    if (bairroSearch.blocked) return [];
    if (!bairroFilter.trim()) return SALVADOR_NEIGHBORHOODS;
    return bairroSearch.results;
  }, [bairroSearch, bairroFilter]);

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Informe um endereço de e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setLocalError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (isSignUpMode) {
      const cleanName = name.trim();
      if (cleanName.length < 2) {
        setLocalError('Informe seu nome (mínimo 2 caracteres).');
        return;
      }
      await onSignUpEmail(cleanName, cleanEmail, password);
      return;
    }

    await onSignInEmail(cleanEmail, password);
  };

  const handleForgotPasswordClick = async () => {
    setLocalError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Digite seu e-mail acima e clique novamente em "Esqueceu a senha?".');
      return;
    }
    await onResetPassword(cleanEmail);
  };

  const handleEnterWithoutLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (bairroSearch.blocked) return;
    onEnterPanel(selectedBairro);
  };

  const displayedError = localError || authError;

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#1E40AF] p-4 sm:p-8">
      {/* Floating gradient orbs harmonized with #1E40AF */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#13328A] to-[#1E40AF] opacity-90"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-gradient-to-tr from-[#1E40AF] to-[#173A9B] opacity-90"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 top-1/2 h-56 w-56 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#0E2975] via-[#0B5B6E] to-[#22C55E] opacity-90"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-gradient-to-t from-[#16A34A] to-[#22C55E] opacity-95"
      />

      {/* Centered Split Login Card */}
      <main
        data-testid="login-screen"
        className="relative z-10 grid w-full max-w-[920px] overflow-hidden rounded-[24px] shadow-[0_32px_70px_rgba(3,10,36,0.6)] md:grid-cols-12"
      >
        {/* Left Deep Navy Panel */}
        <section className="flex flex-col justify-between bg-[#1E40AF] p-8 text-white sm:p-10 md:col-span-5">
          <div className="space-y-8">
            <BrandLogo variant="onDark" size="lg" />

            <div className="space-y-4 pt-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white text-balance">
                {isSignUpMode ? 'Já tem conta?' : 'Novo por aqui?'}
              </h1>
              <div className="h-[3px] w-8 rounded-full bg-[#22C55E]" aria-hidden="true" />

              <div className="pt-2">
                <button
                  type="button"
                  data-testid="toggle-signup-button"
                  onClick={() => {
                    setLocalError(null);
                    setIsSignUpMode((prev) => !prev);
                  }}
                  className="inline-flex min-w-[164px] items-center justify-center rounded-full bg-white px-7 py-2.5 text-sm font-semibold text-[#1E40AF] shadow-md transition-transform duration-150 hover:scale-[1.02] hover:bg-[#EFF3FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34F59D]"
                >
                  {isSignUpMode ? 'Já tenho conta' : 'Criar conta'}
                </button>
              </div>
            </div>
          </div>

          <p className="mt-10 text-xs font-medium text-[#CBD7F6]">
            Salvador · BA · {OFFICIAL_NEIGHBORHOOD_COUNT} bairros
          </p>
        </section>

        {/* Right Soft Panel */}
        <section className="flex flex-col justify-center bg-gradient-to-br from-[#EFF3FA] via-[#F6F8FD] to-[#E8FAEF] p-8 sm:p-11 md:col-span-7">
          <div className="mx-auto w-full max-w-[360px] space-y-5">
            <div className="text-center">
              <h2 className="font-display text-lg font-bold uppercase tracking-[0.16em] text-[#1E40AF]">
                {isSignUpMode ? 'Criar conta' : 'Faça login'}
              </h2>
            </div>

            {displayedError && (
              <div
                role="alert"
                data-testid="login-error-banner"
                className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-center text-xs font-medium text-rose-700"
              >
                {displayedError}
              </div>
            )}

            {authNotice && !displayedError && (
              <div
                role="status"
                data-testid="login-notice-banner"
                className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-center text-xs font-medium text-emerald-800"
              >
                {authNotice}
              </div>
            )}

            <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5" noValidate>
              {isSignUpMode && (
                <div className="flex items-center rounded-full border border-[#D6E0F5] bg-white px-4 py-3 shadow-[0_4px_14px_rgba(7,28,86,0.05)] focus-within:border-[#1E40AF]">
                  <User className="h-4 w-4 shrink-0 text-[#1E40AF]/70" aria-hidden="true" />
                  <span className="mx-3 h-4 w-px bg-slate-200" aria-hidden="true" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="NOME COMPLETO"
                    aria-label="Nome completo"
                    autoComplete="name"
                    maxLength={120}
                    className="w-full bg-transparent text-xs font-medium tracking-wide text-[#1E40AF] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              )}

              {/* Pill 1: E-mail */}
              <div className="flex items-center rounded-full border border-[#D6E0F5] bg-white px-4 py-3 shadow-[0_4px_14px_rgba(7,28,86,0.05)] focus-within:border-[#1E40AF]">
                <Mail className="h-4 w-4 shrink-0 text-[#1E40AF]/70" aria-hidden="true" />
                <span className="mx-3 h-4 w-px bg-slate-200" aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-MAIL"
                  aria-label="E-mail"
                  autoComplete="email"
                  data-testid="login-email-input"
                  className="w-full bg-transparent text-xs font-medium tracking-wide text-[#1E40AF] placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {/* Pill 2: Senha */}
              <div className="flex items-center rounded-full border border-[#D6E0F5] bg-white px-4 py-3 shadow-[0_4px_14px_rgba(7,28,86,0.05)] focus-within:border-[#1E40AF]">
                <Lock className="h-4 w-4 shrink-0 text-[#1E40AF]/70" aria-hidden="true" />
                <span className="mx-3 h-4 w-px bg-slate-200" aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="SENHA"
                  aria-label="Senha"
                  autoComplete={isSignUpMode ? 'new-password' : 'current-password'}
                  data-testid="login-password-input"
                  className="w-full bg-transparent text-xs font-medium tracking-wide text-[#1E40AF] placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="ml-2 shrink-0 text-slate-400 transition-colors hover:text-[#1E40AF]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between px-2 pt-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setShowQuickAccess((prev) => !prev)}
                  data-testid="toggle-quick-access-button"
                  className="text-slate-500 transition-colors hover:text-[#1E40AF]"
                >
                  {showQuickAccess ? 'Ocultar acesso sem login' : 'Entrar sem login'}
                </button>
                {!isSignUpMode && (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void handleForgotPasswordClick()}
                    className="font-medium text-[#1E40AF] underline underline-offset-2 hover:text-[#0E2E85] disabled:opacity-50"
                  >
                    Esqueceu a senha?
                  </button>
                )}
              </div>

              {/* Primary Navy Pill Button */}
              <div className="pt-1 text-center">
                <button
                  type="submit"
                  disabled={authLoading}
                  data-testid="login-submit-button"
                  className="inline-flex min-w-[200px] items-center justify-center gap-2 rounded-full bg-[#1E40AF] px-8 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(7,28,86,0.28)] transition-all duration-150 hover:bg-[#0C2978] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  {authLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{isSignUpMode ? 'Criar conta' : 'Entrar'}</span>
                </button>
              </div>
            </form>

            {/* Hairline Divider */}
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-300/70" />
              <span>ou</span>
              <span className="h-px flex-1 bg-slate-300/70" />
            </div>

            {/* Direct Google Auth Pill Button */}
            <div className="text-center">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void onSignInGoogle()}
                data-testid="login-google-button"
                className="inline-flex min-w-[232px] items-center justify-center gap-2.5 rounded-full border border-[#D6E0F5] bg-white px-7 py-3 text-sm font-semibold text-[#1E40AF] shadow-[0_4px_14px_rgba(7,28,86,0.08)] transition-all duration-150 hover:bg-[#F5F8FD] hover:shadow-[0_6px_18px_rgba(7,28,86,0.12)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#1E40AF]" aria-hidden="true" />
                ) : (
                  <GoogleMarkIcon />
                )}
                {isSignUpMode ? 'Criar conta com Google' : 'Continuar com Google'}
              </button>
            </div>

            {/* Optional Quick Panel Access by Salvador Neighborhood */}
            {showQuickAccess && (
              <form
                onSubmit={handleEnterWithoutLogin}
                data-testid="quick-access-panel"
                className="space-y-2.5 rounded-2xl border border-[#D6E0F5] bg-white/85 p-3.5 shadow-xs"
              >
                <div className="flex items-center rounded-full border border-[#D6E0F5] bg-white px-3.5 py-2 focus-within:border-[#1E40AF]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E40AF]/70" aria-hidden="true" />
                  <span className="mx-2.5 h-3.5 w-px bg-slate-200" aria-hidden="true" />
                  <input
                    type="search"
                    value={bairroFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBairroFilter(val);
                      const next = validateNeighborhoodSearch(val);
                      if (
                        !next.blocked &&
                        next.results.length > 0 &&
                        !next.results.some((r) => r.nome === selectedBairro)
                      ) {
                        setSelectedBairro(next.results[0].nome);
                      }
                    }}
                    placeholder="BUSCAR BAIRRO DE SALVADOR"
                    aria-label="Buscar bairro de Salvador no login"
                    className="w-full bg-transparent text-xs font-medium tracking-wide text-[#1E40AF] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {bairroSearch.blocked ? (
                  <p
                    role="alert"
                    data-testid="login-bairro-blocked"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700"
                  >
                    {bairroSearch.reason}
                  </p>
                ) : (
                  <div className="flex items-center rounded-full border border-[#D6E0F5] bg-white px-3.5 py-2 focus-within:border-[#1E40AF]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                    <span className="mx-2.5 h-3.5 w-px bg-slate-200" aria-hidden="true" />
                    <select
                      value={selectedBairro}
                      onChange={(e) => setSelectedBairro(e.target.value)}
                      aria-label="Selecionar bairro inicial em Salvador"
                      className="w-full bg-transparent text-xs font-semibold text-[#1E40AF] focus:outline-none"
                    >
                      {neighborhoodOptions.map((n) => (
                        <option key={n.slug} value={n.nome}>
                          {n.nome} · {n.zona}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={bairroSearch.blocked}
                  data-testid="quick-enter-button"
                  className="w-full rounded-full bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#1E40AF] transition-colors hover:bg-[#1EB354] disabled:opacity-50"
                >
                  Acessar painel sem conta
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
