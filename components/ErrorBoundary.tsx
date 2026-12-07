'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Ocorreu um erro inesperado na aplicação.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Erro de permissão ou leitura (${parsed.operationType ?? 'operação'}): ${parsed.error}`;
      }
    } catch {
      // Keep plain message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary capturou:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#EFF3FA] via-[#F5F8FD] to-[#EAF9F0] p-6 dark:bg-none dark:bg-[#1E40AF]">
          <div className="w-full max-w-xl rounded-2xl border border-[#D6E0F5] bg-white p-6 text-[#1E40AF] shadow-[0_14px_34px_rgba(7,28,86,0.14)] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold">Algo saiu do esperado</h2>
                <p className="text-sm text-[#1E40AF]/80 dark:text-[#CBD7F6]">
                  {this.state.message}
                </p>
                <button
                  type="button"
                  onClick={() => this.setState({ hasError: false, message: '' })}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C2978] dark:bg-[#22C55E] dark:text-[#1E40AF]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Tentar novamente
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
