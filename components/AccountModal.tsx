'use client';

import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  ShieldAlert,
  Star,
  User,
  X,
} from 'lucide-react';
import {
  AccountAccessState,
  BLUEPRINT_LIMITS,
  OccurrenceRecord,
  SubscriptionStatus,
  isReputationBlocked,
  validateUserProfileInput,
} from '@/lib/tranquility';

export interface UserProfileData {
  uid: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  photoDataUrl: string;
  trialStartedAtMs?: number;
  subscriptionStatus?: SubscriptionStatus;
}

interface AccountModalProps {
  isOpen: boolean;
  user: UserProfileData | null;
  myOccurrences: OccurrenceRecord[];
  authLoading: boolean;
  reputationScore: number;
  rejectedCount: number;
  confirmedReportsCount: number;
  accessState: AccountAccessState;
  onClose: () => void;
  onSignInGoogle: () => Promise<void>;
  onOpenEmailLogin?: () => void;
  onSignOut: () => Promise<void>;
  onSaveProfile: (name: string, photoDataUrl: string) => Promise<void>;
  onActivateSubscription: () => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onRefreshVerification?: () => Promise<void>;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível processar a imagem.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > BLUEPRINT_LIMITS.photoDataUrlMax) {
          resolve(canvas.toDataURL('image/jpeg', 0.55));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
    reader.readAsDataURL(file);
  });
}

export function AccountModal(props: AccountModalProps) {
  if (!props.isOpen) return null;
  return <AccountModalContent key={props.user?.uid ?? 'guest'} {...props} />;
}

function AccountModalContent({
  user,
  myOccurrences,
  authLoading,
  reputationScore,
  rejectedCount,
  confirmedReportsCount,
  accessState,
  onClose,
  onSignInGoogle,
  onOpenEmailLogin,
  onSignOut,
  onSaveProfile,
  onActivateSubscription,
  onResendVerification,
  onRefreshVerification,
}: AccountModalProps) {
  const [name, setName] = useState(user?.name ?? '');
  const [photoDataUrl, setPhotoDataUrl] = useState(user?.photoDataUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [activatingSub, setActivatingSub] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSavedMessage(null);
    try {
      const compact = await compressImageToDataUrl(file);
      setPhotoDataUrl(compact);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar foto.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);
    const validation = validateUserProfileInput({ name, photoDataUrl });
    if (!validation.valid) {
      setError(validation.errors.name || validation.errors.photoDataUrl || 'Dados inválidos.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile(validation.name, validation.photoDataUrl);
      setSavedMessage('Perfil atualizado com sucesso.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubscribe = async () => {
    setActivatingSub(true);
    setError(null);
    try {
      await onActivateSubscription();
      setSavedMessage('Assinatura ativada! Envio de alertas e votação irrestritos.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível ativar a assinatura.');
    } finally {
      setActivatingSub(false);
    }
  };

  const repBlocked = isReputationBlocked(reputationScore);
  const filledStars = Math.round(reputationScore);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E40AF]/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#D6E0F5] bg-white shadow-[0_24px_60px_rgba(7,28,86,0.45)] dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div className="flex items-center justify-between bg-[#1E40AF] px-6 py-4 text-white border-b border-white/10">
          <div>
            <div className="mb-1.5 h-[3px] w-7 rounded-full bg-[#22C55E]" aria-hidden="true" />
            <h2
              id="account-modal-title"
              className="font-display text-lg font-bold text-white"
            >
              {user ? 'Minha Conta, Reputação e Trial' : 'Entrar ou conectar conta'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de conta"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#CBD7F6] transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 bg-gradient-to-br from-[#EFF3FA] via-white to-[#E8FAEF] p-6 dark:bg-none dark:bg-[#1E40AF]">
          {/* RF06 Reputation & RF07 90-Day Trial Card */}
          <div
            data-testid="account-reputation-trial-card"
            className="space-y-3 rounded-xl border border-[#D6E0F5] bg-white p-4 shadow-xs dark:border-[#1D367A] dark:bg-[#1E40AF]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E40AF]/70 dark:text-[#A3B6EB]">
                  Reputação Comunitária
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5" aria-label={`Reputação ${reputationScore.toFixed(1)} de 5.0 estrelas`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= filledStars
                            ? repBlocked
                              ? 'fill-rose-500 text-rose-500'
                              : 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-[#1D367A]'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#1E40AF] dark:text-white">
                    {reputationScore.toFixed(1)} / 5.0
                  </span>
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-500 tabular-nums dark:text-[#A3B6EB]">
                <p>{confirmedReportsCount} confirmados</p>
                <p>{rejectedCount} rejeitados</p>
              </div>
            </div>

            {repBlocked && (
              <p className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                Bloqueado para novos alertas (score ≤ 2.0 estrelas).
              </p>
            )}

            <div className="border-t border-[#D6E0F5]/80 pt-3 dark:border-[#1D367A]">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E40AF]/70 dark:text-[#A3B6EB]">
                    Trial e Modo Leitura
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] dark:text-[#E8EEFA]">
                    {accessState.mode === 'active' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
                    )}
                    <span>{accessState.statusLabel}</span>
                  </p>
                </div>
                {accessState.mode !== 'active' && (
                  <button
                    type="button"
                    onClick={handleSubscribe}
                    disabled={activatingSub}
                    data-testid="activate-subscription-button"
                    className="shrink-0 rounded-full bg-[#22C55E] px-3.5 py-1.5 text-xs font-bold text-[#1E40AF] transition-colors hover:bg-[#1EB354] disabled:opacity-60"
                  >
                    {activatingSub ? 'Ativando...' : 'Ativar assinatura'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {!user ? (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-[#CBD7F6]">
                Conecte sua conta Google ou entre com e-mail e senha para salvar ocorrências na nuvem em tempo real, acompanhar sua reputação em estrelas e preservar seu período de acesso.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignInGoogle}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1E40AF] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(7,28,86,0.25)] transition-colors hover:bg-[#0C2978] disabled:opacity-60 dark:bg-[#22C55E] dark:text-[#1E40AF] dark:hover:bg-[#1EB354]"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                )}
                Continuar com Google
              </button>
              {onOpenEmailLogin && (
                <button
                  type="button"
                  onClick={onOpenEmailLogin}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D6E0F5] bg-white px-5 py-2.5 text-sm font-semibold text-[#1E40AF] transition-colors hover:bg-[#EFF3FA] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA] dark:hover:bg-[#0C2978]"
                >
                  Entrar com e-mail e senha
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {user.emailVerified === false && (
                <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <p className="font-semibold">Confirme seu e-mail para sincronizar na nuvem</p>
                  <p>
                    Enviamos um link de confirmação para <strong>{user.email}</strong>. Após clicar no link, atualize o status abaixo.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {onRefreshVerification && (
                      <button
                        type="button"
                        onClick={() => void onRefreshVerification()}
                        className="rounded-full bg-amber-900 px-3 py-1 font-semibold text-white hover:bg-amber-800 dark:bg-amber-400 dark:text-slate-950"
                      >
                        Já confirmei meu e-mail
                      </button>
                    )}
                    {onResendVerification && (
                      <button
                        type="button"
                        onClick={() => void onResendVerification()}
                        className="rounded-full border border-amber-700/40 bg-white px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100 dark:bg-transparent dark:text-amber-200"
                      >
                        Reenviar link
                      </button>
                    )}
                  </div>
                </div>
              )}
              <form onSubmit={handleSave} className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#D6E0F5] bg-white dark:border-[#24418F] dark:bg-[#1E40AF]">
                    {photoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photoDataUrl}
                        alt={name || 'Foto de perfil'}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#1E40AF]/40 dark:text-[#A3B6EB]">
                        <User className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[#1E40AF]/70 dark:text-[#A3B6EB]">
                      {user.email}
                    </p>
                    <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D6E0F5] bg-white px-3 py-1 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-[#EFF3FA] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA] dark:hover:bg-[#0C2978]">
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      Alterar foto
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-[#1E40AF] dark:text-[#E8EEFA]"
                  >
                    Nome de exibição
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.userNameMax}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-full border border-[#D6E0F5] bg-white px-4 py-2 text-sm text-[#1E40AF] focus:border-[#1E40AF] focus:outline-none dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white"
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
                )}
                {savedMessage && (
                  <p className="text-xs font-medium text-[#16A34A] dark:text-[#34F59D]">
                    {savedMessage}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition-colors hover:border-rose-600 hover:bg-rose-600 hover:text-white dark:border-rose-500/50 dark:bg-rose-950/75 dark:text-rose-200 dark:hover:border-rose-500 dark:hover:bg-rose-600 dark:hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sair da conta
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1E40AF] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0C2978] disabled:opacity-60 dark:bg-[#22C55E] dark:text-[#1E40AF] dark:hover:bg-[#1EB354]"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    Salvar perfil
                  </button>
                </div>
              </form>

              <div className="border-t border-[#D6E0F5] pt-4 dark:border-[#1D367A]">
                <h3 className="text-xs font-semibold text-[#1E40AF] dark:text-[#E8EEFA]">
                  Suas ocorrências registradas ({myOccurrences.length})
                </h3>
                {myOccurrences.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500 dark:text-[#A3B6EB]">
                    Você ainda não publicou nenhuma ocorrência com esta conta.
                  </p>
                ) : (
                  <ul className="mt-2 max-h-36 space-y-2 overflow-y-auto text-xs">
                    {myOccurrences.slice(0, 5).map((occ) => (
                      <li
                        key={occ.id}
                        className="rounded-xl border border-[#D6E0F5] bg-white px-3 py-2 dark:border-[#1D367A] dark:bg-[#1E40AF]"
                      >
                        <p className="font-semibold text-[#1E40AF] dark:text-white">
                          {occ.bairro} · {occ.tipo} (Peso {occ.peso ?? occ.pontos})
                        </p>
                        <p className="mt-0.5 truncate text-slate-600 dark:text-[#CBD7F6]">
                          {occ.descricao}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
