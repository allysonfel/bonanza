'use client';

// Tela de login no padrão da central FUNDAC (.fx-entrar): caixa única com as logos AIP | cliente,
// título, campos e o botão ENTRAR. Serve para o painel (computador) e para o app do fiscal (celular, `movel`).
// Se a conta ainda usa a senha inicial, a mesma caixa pede a criação de uma senha nova antes de entrar.
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Marca } from './Marca';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { cn } from '@/lib/cn';

type Perfil = 'central' | 'fiscal';

export function TelaEntrar({
  perfil,
  titulo,
  subtitulo,
  nota,
  destino,
  movel = false,
}: {
  perfil: Perfil;
  titulo: string;
  subtitulo: string;
  nota: string;
  destino: string;
  movel?: boolean;
}) {
  const router = useRouter();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [nova, setNova] = useState('');
  const [confirma, setConfirma] = useState('');
  const [trocar, setTrocar] = useState(false);
  const [mostrar, setMostrar] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (carregando) return;
    setErro(null);
    if (trocar && nova !== confirma) {
      setErro('As duas senhas novas não são iguais.');
      return;
    }
    setCarregando(true);
    try {
      const resp = await fetch('/api/auth/entrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim(), senha, perfil, ...(trocar ? { novaSenha: nova } : {}) }),
      });
      const dados = (await resp.json().catch(() => ({}))) as { ok?: boolean; erro?: string; trocar?: boolean };
      if (dados.trocar && !dados.ok) {
        setTrocar(true);
        setErro(dados.erro ?? null);
        setCarregando(false);
        return;
      }
      if (!resp.ok || !dados.ok) {
        setErro(dados.erro || 'Não foi possível entrar. Tente novamente.');
        setCarregando(false);
        return;
      }
      router.replace(destino);
      router.refresh();
    } catch {
      setErro('Falha de conexão. Verifique sua internet e tente novamente.');
      setCarregando(false);
    }
  }

  const olho = (
    <button type="button" className="olho" onClick={() => setMostrar((v) => !v)} aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'}>
      {mostrar ? <IconeOlhoOff /> : <IconeOlho />}
    </button>
  );

  return (
    <main className={cn('aip-entrar', movel && 'movel')}>
      <div className="aip-entrar-tema">
        <ThemeToggle compacto />
      </div>
      <div className="aip-entrar-caixa">
        <Marca />
        <h1>{trocar ? 'Crie sua senha' : titulo}</h1>
        <p className="sub">{trocar ? 'Primeiro acesso: troque a senha inicial por uma só sua.' : subtitulo}</p>

        <form onSubmit={enviar} className="aip-entrar-form" noValidate>
          {!trocar ? (
            <>
              <div className="aip-campo">
                <label htmlFor={`${perfil}-login`}>Usuário</label>
                <input
                  id={`${perfil}-login`}
                  name="login"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  autoFocus
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                />
              </div>
              <div className="aip-campo">
                <label htmlFor={`${perfil}-senha`}>Senha</label>
                <div className="com-olho">
                  <input
                    id={`${perfil}-senha`}
                    name="senha"
                    type={mostrar ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                  />
                  {olho}
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="aviso">
                Usuário <b>{login.trim().toLowerCase()}</b>. A senha inicial deixa de funcionar depois desta troca.
              </p>
              <div className="aip-campo">
                <label htmlFor={`${perfil}-nova`}>Senha nova</label>
                <div className="com-olho">
                  <input
                    id={`${perfil}-nova`}
                    name="novaSenha"
                    type={mostrar ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    autoFocus
                    value={nova}
                    onChange={(e) => setNova(e.target.value)}
                  />
                  {olho}
                </div>
                <span className="ajuda">Pelo menos 10 caracteres, com letras e números.</span>
              </div>
              <div className="aip-campo">
                <label htmlFor={`${perfil}-confirma`}>Repita a senha nova</label>
                <input
                  id={`${perfil}-confirma`}
                  name="confirmaSenha"
                  type={mostrar ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirma}
                  onChange={(e) => setConfirma(e.target.value)}
                />
              </div>
            </>
          )}

          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}

          <button
            type="submit"
            className="aip-btn primario forte"
            disabled={carregando || (trocar ? !nova || !confirma : !login.trim() || !senha)}
          >
            {carregando ? (trocar ? 'Salvando…' : 'Entrando…') : trocar ? 'Salvar e entrar' : 'Entrar'}
          </button>
          {trocar && (
            <button
              type="button"
              className="aip-btn fantasma"
              onClick={() => {
                setTrocar(false);
                setNova('');
                setConfirma('');
                setSenha('');
                setErro(null);
              }}
            >
              Voltar
            </button>
          )}
        </form>
        <p className="nota">{nota}</p>
      </div>
    </main>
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
