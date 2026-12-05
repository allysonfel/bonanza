'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/cn';
import { LogoAIP, MarcaAIP } from '@/components/shopping/Logo';
import s from '@/components/bonanza/CelularFiscal.module.css';

const CHAVE_TEMA = 'aip-theme';

export function FormEntrarFiscal() {
  const router = useRouter();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [escuro, setEscuro] = useState(true);

  useEffect(() => {
    setEscuro(document.documentElement.classList.contains('dark'));
  }, []);

  const alternarTema = useCallback(() => {
    setEscuro((prev) => {
      const proximo = !prev;
      document.documentElement.classList.toggle('dark', proximo);
      try {
        localStorage.setItem(CHAVE_TEMA, proximo ? 'dark' : 'light');
      } catch {
        /* sem armazenamento */
      }
      return proximo;
    });
  }, []);

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (carregando) return;
    setErro(null);
    setCarregando(true);
    try {
      const resp = await fetch('/api/auth/entrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim(), senha, perfil: 'fiscal' }),
      });
      const dados = (await resp.json().catch(() => ({}))) as { ok?: boolean; erro?: string };
      if (!resp.ok || !dados.ok) {
        setErro(dados.erro || 'Não foi possível entrar. Tente novamente.');
        setCarregando(false);
        return;
      }
      router.replace('/fiscal');
      router.refresh();
    } catch {
      setErro('Falha de conexão. Verifique sua internet e tente novamente.');
      setCarregando(false);
    }
  }

  return (
    <div className={cn(s.app, s.palco)}>
      <div className={s.marcaPalco}>
        <LogoAIP className="h-6" />
        <span className={s.divisorPalco} aria-hidden />
        <span className={s.seloBonanzaPalco}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
          <img src="/clientes/bonanza.png" alt="Bonanza Supermercados" />
        </span>
        <span className={s.rotuloPalco}>
          App do
          <br />
          fiscal
        </span>
      </div>

      <div className={s.aparelho}>
        <div className={s.tela}>
          <div className={s.status}>
            <span>14:32</span>
            <span className={s.ilha} />
            <span>5G</span>
          </div>

          <div className={s.topo}>
            <div className={s.topoLinha}>
              <div className={s.identidade}>
                <span className={s.marcaIcone}>
                  <MarcaAIP />
                </span>
                <span className={s.divisorTopo} aria-hidden />
                <span className={s.logoBonanza}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
                  <img src="/clientes/bonanza.png" alt="Bonanza Supermercados" />
                </span>
              </div>
              <div className={s.acoesTopo}>
                <button
                  type="button"
                  className={s.btnIcone}
                  onClick={alternarTema}
                  aria-label={escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
                  title={escuro ? 'Tema claro' : 'Tema escuro'}
                >
                  {escuro ? <IconeSol /> : <IconeLua />}
                </button>
              </div>
            </div>
          </div>

          <div className={s.loginCorpo}>
            <div className={s.loginCabeca}>
              <span className={s.loginTag}>App do fiscal</span>
              <h1>Entrar no turno</h1>
              <p>Use sua conta de fiscal para receber os chamados da loja.</p>
            </div>

            <form onSubmit={aoEnviar} className={s.loginForm} noValidate>
              <div className={s.loginCampo}>
                <label htmlFor="fiscal-login">Usuário</label>
                <input
                  id="fiscal-login"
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
                />
              </div>

              <div className={s.loginCampo}>
                <label htmlFor="fiscal-senha">Senha</label>
                <div className={s.loginSenhaWrap}>
                  <input
                    id="fiscal-senha"
                    name="senha"
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="Digite sua senha"
                  />
                  <button
                    type="button"
                    className={s.loginOlho}
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {mostrarSenha ? <IconeOlhoOff /> : <IconeOlho />}
                  </button>
                </div>
              </div>

              {erro && (
                <div role="alert" className={s.loginErro}>
                  {erro}
                </div>
              )}

              <button type="submit" disabled={carregando || !login.trim() || !senha} className={s.botao}>
                {carregando ? 'Entrando...' : 'Entrar'}
              </button>
            </form>

            <p className={s.loginRodape}>Loja Caruaru · Acesso exclusivo para fiscais</p>
          </div>

          <div className={s.home} />
        </div>
      </div>
    </div>
  );
}

function IconeSol() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}
function IconeLua() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}
function IconeOlho() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function IconeOlhoOff() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}
