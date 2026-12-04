'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { LogoAIP } from '@/components/shopping/Logo';
import { ThemeToggle } from '@/components/admin/ThemeToggle';

export function FormEntrar() {
  const router = useRouter();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (carregando) return;
    setErro(null);
    setCarregando(true);
    try {
      const resp = await fetch('/api/auth/entrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim(), senha }),
      });
      const dados = (await resp.json().catch(() => ({}))) as { ok?: boolean; destino?: string; erro?: string };
      if (!resp.ok || !dados.ok) {
        setErro(dados.erro || 'Não foi possível entrar. Tente novamente.');
        setCarregando(false);
        return;
      }
      const destino = dados.destino === '/fiscal' ? '/fiscal' : '/';
      router.replace(destino);
      router.refresh();
    } catch {
      setErro('Falha de conexão. Verifique sua internet e tente novamente.');
      setCarregando(false);
    }
  }

  return (
    <div
      className="tema-shopping relative flex min-h-dvh flex-col items-center justify-center overflow-x-clip bg-surface-dim px-4 py-10"
      style={{
        backgroundImage:
          'radial-gradient(60% 45% at 50% 25%, color-mix(in srgb, var(--color-primary) 10%, transparent), transparent 70%), linear-gradient(color-mix(in srgb, var(--color-on-surface) 4%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-surface) 4%, transparent) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 40px 40px, 40px 40px',
      }}
    >
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle compacto />
      </div>

      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-3">
            <LogoAIP className="h-7 text-on-surface" />
            <span className="h-6 w-px bg-outline-variant" aria-hidden />
            <span className="inline-flex items-center rounded bg-white px-2.5 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
              <img src="/clientes/bonanza.png" alt="Bonanza Supermercados" className="h-6 w-auto object-contain" />
            </span>
          </div>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Monitoramento inteligente
          </p>
        </div>

        <div className="rounded border border-outline-variant bg-surface p-6 sm:p-7">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-on-surface">Entrar</h1>
            <p className="mt-1 text-sm text-on-surface-variant">Acesse o painel da loja ou o app do fiscal.</p>
          </div>

          <form onSubmit={aoEnviar} className="space-y-4" noValidate>
            <div>
              <label htmlFor="entrar-login" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Usuário
              </label>
              <input
                id="entrar-login"
                name="login"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Digite seu usuário"
                className="h-11 w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-on-surface-variant/60"
              />
            </div>

            <div>
              <label htmlFor="entrar-senha" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Senha
              </label>
              <div className="relative">
                <input
                  id="entrar-senha"
                  name="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Digite sua senha"
                  className="h-11 w-full rounded-sm border border-outline-variant bg-surface-container-lowest pl-3.5 pr-11 text-sm text-on-surface placeholder:text-on-surface-variant/60"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:text-on-surface"
                >
                  {mostrarSenha ? (
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {erro && (
              <div role="alert" className="rounded-sm border border-error/40 bg-error-container px-3.5 py-2.5 text-sm font-medium text-on-error-container">
                {erro}
              </div>
            )}

            <button
              type="submit"
              disabled={carregando || !login.trim() || !senha}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-sm bg-primary px-4 text-xs font-bold uppercase tracking-wider text-on-primary transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {carregando ? 'Entrando...' : 'Entrar'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-on-surface-variant">
          Loja Caruaru · Acesso restrito à equipe autorizada
        </p>
      </div>
    </div>
  );
}
