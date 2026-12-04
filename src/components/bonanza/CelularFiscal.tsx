'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { RETORNO, type Retorno } from '@/lib/bonanza/textos-autoatendimento';
import { LogoAIP, MarcaAIP } from '@/components/shopping/Logo';
import s from './CelularFiscal.module.css';

export type ChamadoFiscal = {
  chave: string; // compra-id + divergência (a mesma do retorno no painel)
  terminal: string;
  titulo: string;
  produto: string;
  valor: number;
  valorTexto: string;
  clipe: string;
  quadro: string;
  orientacao: string;
  telaCliente: string;
};

export type ResolvidoNaTela = { chave: string; terminal: string; titulo: string; produto: string; valorTexto: string };
export type TerminalInfo = { nome: string; itens: number; total: string };

type Etapa = 'novo' | 'a_caminho' | 'no_terminal' | 'resolvido';
type Estado = { etapa: Etapa; chegou: number; aceito?: number; noTerminal?: number; resolvido?: number; retorno?: Retorno };

const CHAVE_DEMO = 'bonanza-fiscal-app-v3';
const CHAVE_TEMA = 'aip-theme';
const ATRASO_CHAMADOS_MS = [2500, 9000, 16000];
const RETORNO_CURTO: Record<Retorno, string> = { abordou: 'registrou', furto: 'recusou', falso: 'falso alarme' };
const FISCAL_PERFIL = { iniciais: 'MR', nome: 'Marcos Rocha', cargo: 'Fiscal · Loja Caruaru' };

function ler(): Record<string, Estado> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_DEMO) || '{}');
  } catch {
    return {};
  }
}
function gravar(e: Record<string, Estado>) {
  try {
    localStorage.setItem(CHAVE_DEMO, JSON.stringify(e));
  } catch {
    /* sem armazenamento: vale só nesta tela */
  }
}
function gravarRetorno(chave: string, r: Retorno) {
  try {
    localStorage.setItem(`bonanza-retorno-${chave}`, r);
  } catch {
    /* idem */
  }
}

function desde(ms: number, agora: number) {
  const seg = Math.max(0, Math.floor((agora - ms) / 1000));
  return seg < 60 ? `${seg} s` : `${Math.floor(seg / 60)} min ${String(seg % 60).padStart(2, '0')} s`;
}
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const curto = (t: string) => t.replace('Autoatendimento', 'Terminal');

export function CelularFiscal({ chamados, resolvidosNaTela, terminais, inicial }: { chamados: ChamadoFiscal[]; resolvidosNaTela: ResolvidoNaTela[]; terminais: TerminalInfo[]; inicial?: string }) {
  const [estado, setEstado] = useState<Record<string, Estado>>({});
  const [aba, setAba] = useState<'chamados' | 'terminais' | 'turno'>('chamados');
  const [aberto, setAberto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<ChamadoFiscal | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [escuro, setEscuro] = useState(true);
  const [perfilAberto, setPerfilAberto] = useState(false);
  const [menuOculto, setMenuOculto] = useState(false);
  const [desconectado, setDesconectado] = useState(false);
  const perfilRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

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

  useEffect(() => {
    if (!perfilAberto) return;
    const aoClicarFora = (ev: MouseEvent) => {
      if (perfilRef.current && !perfilRef.current.contains(ev.target as Node)) setPerfilAberto(false);
    };
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPerfilAberto(false);
    };
    document.addEventListener('mousedown', aoClicarFora);
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [perfilAberto]);

  const atualizar = useCallback((f: (e: Record<string, Estado>) => Record<string, Estado>) => {
    setEstado((e) => {
      const novo = f(e);
      gravar(novo);
      return novo;
    });
  }, []);

  /** Os chamados chegam um a um, como notificação. */
  const iniciarDemo = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    gravar({});
    setEstado({});
    setAberto(null);
    setAba('chamados');
    chamados.forEach((c, i) => {
      const id = window.setTimeout(() => {
        atualizar((e) => ({ ...e, [c.chave]: { etapa: 'novo', chegou: Date.now() } }));
        setAviso(c);
        window.setTimeout(() => setAviso((a) => (a?.chave === c.chave ? null : a)), 4200);
      }, ATRASO_CHAMADOS_MS[i] ?? 2500 + i * 7000);
      timers.current.push(id);
    });
  }, [chamados, atualizar]);

  useEffect(() => {
    const salvo = ler();
    if (Object.keys(salvo).length) setEstado(salvo);
    else iniciarDemo();
    if (inicial && chamados.some((c) => c.chave === inicial)) setAberto(inicial);
    const relogio = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => {
      window.clearInterval(relogio);
      timers.current.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const abertos = chamados.filter((c) => estado[c.chave] && estado[c.chave].etapa !== 'resolvido');
  const resolvidos = chamados.filter((c) => estado[c.chave]?.etapa === 'resolvido');
  const atual = chamados.find((c) => c.chave === aberto) ?? null;

  const media = useCallback(
    (de: (e: Estado) => number | undefined, ate: (e: Estado) => number | undefined) => {
      const ts = resolvidos.map((c) => (ate(estado[c.chave]) ?? 0) - (de(estado[c.chave]) ?? 0)).filter((x) => x > 0);
      return ts.length ? desde(0, ts.reduce((a, b) => a + b, 0) / ts.length) : '-';
    },
    [estado, resolvidos],
  );
  const tempoMedio = useMemo(() => media((e) => e.chegou, (e) => e.resolvido), [media]);
  const tempoChegada = useMemo(() => media((e) => e.chegou, (e) => e.noTerminal), [media]);
  const recuperado = resolvidos.filter((c) => estado[c.chave].retorno === 'abordou').reduce((soma, c) => soma + c.valor, 0);

  const passo = (c: ChamadoFiscal, etapa: Etapa, retorno?: Retorno) => {
    atualizar((e) => {
      const ant = e[c.chave] ?? { etapa: 'novo', chegou: Date.now() };
      const t = Date.now();
      return {
        ...e,
        [c.chave]: {
          ...ant,
          etapa,
          ...(etapa === 'a_caminho' ? { aceito: t } : {}),
          ...(etapa === 'no_terminal' ? { noTerminal: t } : {}),
          ...(etapa === 'resolvido' ? { resolvido: t, retorno } : {}),
        },
      };
    });
    if (retorno) gravarRetorno(c.chave, retorno);
  };

  const estadoTerminal = (nome: string): { tom: 'vermelho' | 'verde' | 'cinza'; texto: string; detalhe: string } => {
    const c = abertos.find((x) => x.terminal === nome);
    if (c) {
      const et = estado[c.chave].etapa;
      const texto = et === 'no_terminal' ? 'Fiscal no terminal' : et === 'a_caminho' ? 'Fiscal a caminho' : 'Aguardando fiscal';
      return { tom: 'vermelho', texto, detalhe: `${c.titulo}: ${c.produto}` };
    }
    const r = resolvidosNaTela.find((x) => x.terminal === nome);
    if (r) return { tom: 'verde', texto: 'Cliente corrigiu na tela', detalhe: `${r.titulo}: ${r.produto}` };
    return { tom: 'cinza', texto: 'Compra normal', detalhe: 'Nenhum aviso' };
  };

  const titulo = atual ? curto(atual.terminal) : aba === 'chamados' ? 'Chamados' : aba === 'terminais' ? 'Terminais' : 'Meu turno';
  const temEstado = Object.keys(estado).length > 0;

  return (
    <div className={cn(s.app, s.palco)}>
      <div className={s.marcaPalco}>
        <LogoAIP className="h-6" />
        <span className={s.divisorPalco} aria-hidden />
        <span className={s.seloBonanzaPalco}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
          <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" />
        </span>
        <span className={s.rotuloPalco}>
          App do
          <br />
          fiscal
        </span>
      </div>
      <div className={cn(s.aparelho, aviso && !desconectado && s.tremer)}>
        <div className={s.tela}>
          <div className={s.status}>
            <span>14:32</span>
            <span className={s.ilha} />
            <span>5G</span>
          </div>

          {aviso && !desconectado && (
            <button
              type="button"
              className={s.notif}
              onClick={() => {
                setAberto(aviso.chave);
                setAba('chamados');
                setAviso(null);
              }}
            >
              <span className={s.marcaIcone}>
                <MarcaAIP />
              </span>
              <span className={s.notifTexto}>
                <small>AIP Fiscal · agora</small>
                <strong>Chamado no {curto(aviso.terminal)}</strong>
                <span className={s.notifDesc}>
                  {aviso.titulo}: {aviso.produto} · {aviso.valorTexto}
                </span>
              </span>
            </button>
          )}

          {desconectado ? (
            <div className={s.sessaoEncerrada}>
              <div className={s.marcaSaida}>
                <LogoAIP className="h-6" />
                <span className={s.divisorTopo} aria-hidden />
                <span className={s.logoBonanza}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
                  <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" />
                </span>
              </div>
              <div className={s.saidaCard}>
                <div className={s.saidaAvatar}>{FISCAL_PERFIL.iniciais}</div>
                <h2>Sessão encerrada</h2>
                <p>Você saiu da conta de {FISCAL_PERFIL.nome}. Entre novamente para receber os chamados da loja.</p>
                <button
                  type="button"
                  className={s.botao}
                  onClick={() => {
                    setDesconectado(false);
                    setPerfilAberto(false);
                  }}
                >
                  Entrar novamente
                </button>
                <button type="button" className={s.botaoTemaSaida} onClick={alternarTema}>
                  {escuro ? <IconeSol /> : <IconeLua />}
                  {escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={s.topo}>
                <div className={s.topoLinha}>
                  <div className={s.identidade}>
                    <span className={s.marcaIcone}>
                      <MarcaAIP />
                    </span>
                    <span className={s.divisorTopo} aria-hidden />
                    <span className={s.logoBonanza}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
                      <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" />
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
                    <div className={s.perfilWrap} ref={perfilRef}>
                      <button
                        type="button"
                        className={cn(s.avatar, perfilAberto && s.avatarAtivo)}
                        onClick={() => setPerfilAberto((v) => !v)}
                        aria-label="Abrir perfil"
                        aria-haspopup="menu"
                        aria-expanded={perfilAberto}
                      >
                        {FISCAL_PERFIL.iniciais}
                      </button>
                      {perfilAberto && (
                        <div className={s.perfilMenu} role="menu" aria-label="Menu do perfil">
                          <div className={s.perfilCabeca}>
                            <span className={s.perfilIniciais}>{FISCAL_PERFIL.iniciais}</span>
                            <div className={s.perfilInfo}>
                              <strong>{FISCAL_PERFIL.nome}</strong>
                              <small>{FISCAL_PERFIL.cargo}</small>
                            </div>
                          </div>
                          <div className={s.perfilSep} />
                          <button type="button" role="menuitem" className={s.perfilItem} onClick={alternarTema}>
                            <span className={s.perfilItemEsq}>
                              {escuro ? <IconeSol /> : <IconeLua />}
                              <span>Tema</span>
                            </span>
                            <span className={s.perfilBadge}>{escuro ? 'Escuro' : 'Claro'}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className={cn(s.perfilItem, s.perfilSair)}
                            onClick={() => {
                              setPerfilAberto(false);
                              setAviso(null);
                              setDesconectado(true);
                            }}
                          >
                            <span className={s.perfilItemEsq}>
                              <IconeSair />
                              <span>Sair</span>
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className={s.topoTitulo}>
                  <div className={s.marca}>
                    <span>
                      <small>{atual ? 'Chamado em atendimento' : 'Loja Caruaru · Fiscal'}</small>
                      <strong>{titulo}</strong>
                    </span>
                  </div>
                  {atual && (
                    <button type="button" className={s.voltar} onClick={() => setAberto(null)}>
                      ‹ Voltar
                    </button>
                  )}
                </div>
              </div>

          <div className={s.corpo} key={atual ? atual.chave : aba}>
            {atual ? (
              <Detalhe c={atual} e={estado[atual.chave]} agora={agora} passo={passo} />
            ) : aba === 'chamados' ? (
              <>
                <div className={s.indicadores}>
                  <div className={cn(s.ind, abertos.length > 0 && s.alerta)}>
                    <div className={s.n}>{abertos.length}</div>
                    <div className={s.l}>abertos</div>
                  </div>
                  <div className={s.ind}>
                    <div className={s.n}>{resolvidos.length}</div>
                    <div className={s.l}>resolvidos</div>
                  </div>
                  <div className={s.ind}>
                    <div className={s.n}>{resolvidosNaTela.length}</div>
                    <div className={s.l}>na tela</div>
                  </div>
                </div>
                {abertos.length === 0 ? (
                  <div className={s.vazio}>
                    <b>{temEstado ? 'Tudo certo nos terminais' : 'Aguardando chamados'}</b>
                    {temEstado ? 'Nenhum chamado aberto agora.' : 'Os chamados chegam como notificação.'}
                  </div>
                ) : (
                  abertos.map((c) => {
                    const e = estado[c.chave];
                    return (
                      <button key={c.chave} type="button" className={cn(s.cartao, e.etapa === 'novo' ? s.novo : s.andamento)} onClick={() => setAberto(c.chave)}>
                        <div className={s.linha1}>
                          <span className={s.terminal}>{curto(c.terminal)}</span>
                          {e.etapa === 'novo' ? (
                            <span className={cn(s.selo, s.vermelho)}>
                              <span className={s.pulso} />
                              Novo
                            </span>
                          ) : (
                            <span className={cn(s.selo, s.laranja)}>
                              {e.etapa === 'a_caminho' ? 'A caminho' : 'No terminal'}
                            </span>
                          )}
                        </div>
                        <div className={s.oque}>{c.titulo}</div>
                        <div className={s.meta}>
                          {c.produto} · <span className={s.mono}>{c.valorTexto}</span>
                        </div>
                        <div className={s.meta}>
                          há <span className={s.mono}>{desde(e.chegou, agora)}</span>
                        </div>
                      </button>
                    );
                  })
                )}
                {resolvidosNaTela.length > 0 && (
                  <>
                    <p className={s.secao}>Resolvidos na tela, sem você</p>
                    <div className={s.lista}>
                      {resolvidosNaTela.map((r) => (
                        <div key={r.chave}>
                          <span>
                            <b>{curto(r.terminal)}</b> · {r.produto}
                          </span>
                          <span className={cn(s.selo, s.verde)}>cliente corrigiu</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : aba === 'terminais' ? (
              <div className={s.grade}>
                {terminais.map((t) => {
                  const st = estadoTerminal(t.nome);
                  return (
                    <div key={t.nome} className={cn(s.term, st.tom === 'vermelho' && s.vermelho)}>
                      <div className={s.nome}>
                        <span className={s.bola} style={{ background: st.tom === 'vermelho' ? 'var(--red)' : st.tom === 'verde' ? 'var(--green)' : 'var(--muted)' }} />
                        {curto(t.nome)}
                      </div>
                      <div className={s.estado}>{st.texto}</div>
                      <div className={s.det}>{st.detalhe}</div>
                      <div className={s.rodape}>
                        {t.itens} itens · {t.total}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className={cn(s.indicadores, s.dois)}>
                  <div className={s.ind}>
                    <div className={s.n}>{resolvidos.length}</div>
                    <div className={s.l}>{resolvidos.length === 1 ? 'atendimento' : 'atendimentos'}</div>
                  </div>
                  <div className={s.ind}>
                    <div className={s.n}>{brl(recuperado)}</div>
                    <div className={s.l}>recuperado no turno</div>
                  </div>
                </div>
                <div className={s.ind}>
                  <div className={s.l}>Tempo médio para resolver</div>
                  <div className={s.n}>{tempoMedio}</div>
                  <div className={s.submeta}>
                    Até chegar no terminal: <span className={s.mono}>{tempoChegada}</span>
                  </div>
                </div>
                {resolvidos.length === 0 ? (
                  <div className={s.vazio}>
                    <b>Nenhum atendimento ainda</b>
                    Os chamados resolvidos aparecem aqui.
                  </div>
                ) : (
                  <div className={s.lista}>
                    {resolvidos.map((c) => {
                      const e = estado[c.chave];
                      const tom = e.retorno === 'abordou' ? s.verde : e.retorno === 'furto' ? s.vermelho : s.cinza;
                      return (
                        <div key={c.chave}>
                          <span>
                            <b>{curto(c.terminal)}</b> · {c.produto}
                            <br />
                            <span className={s.meta}>
                              atendido em <span className={s.mono}>{desde(e.chegou, e.resolvido ?? e.chegou)}</span>
                            </span>
                          </span>
                          <span className={s.selos}>
                            <span className={cn(s.selo, tom)}>{e.retorno ? RETORNO_CURTO[e.retorno] : ''}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button type="button" className={s.recomecar} onClick={iniciarDemo}>
                  Recomeçar o turno
                </button>
              </>
            )}
          </div>

              {!atual && (
                <div className={cn(s.menuArea, menuOculto && s.menuOculto)}>
                  <button
                    type="button"
                    className={s.alcaMenu}
                    onClick={() => setMenuOculto((v) => !v)}
                    aria-expanded={!menuOculto}
                    aria-label={menuOculto ? 'Mostrar menu' : 'Esconder menu'}
                  >
                    <IconeChevron virado={menuOculto} />
                    <span>{menuOculto ? 'Mostrar menu' : 'Esconder menu'}</span>
                  </button>
                  <div className={s.abasWrap}>
                    <nav className={s.abas} aria-label="Menu do fiscal">
                      <button type="button" className={cn(s.aba, aba === 'chamados' && s.on)} onClick={() => setAba('chamados')}>
                        <IconeSino />
                        Chamados
                        {abertos.length > 0 && <span className={s.contador}>{abertos.length}</span>}
                      </button>
                      <button type="button" className={cn(s.aba, aba === 'terminais' && s.on)} onClick={() => setAba('terminais')}>
                        <IconeTerminais />
                        Terminais
                      </button>
                      <button type="button" className={cn(s.aba, aba === 'turno' && s.on)} onClick={() => setAba('turno')}>
                        <IconeTurno />
                        Meu turno
                      </button>
                    </nav>
                  </div>
                </div>
              )}
            </>
          )}
          <div className={s.home} />
        </div>
      </div>
    </div>
  );
}

const etapaAberta = (e?: Estado) => Boolean(e && e.etapa !== 'resolvido');

function Detalhe({ c, e, agora, passo }: { c: ChamadoFiscal; e: Estado | undefined; agora: number; passo: (c: ChamadoFiscal, etapa: Etapa, r?: Retorno) => void }) {
  const etapa = e?.etapa ?? 'novo';
  const nomes = ['A caminho', 'No terminal', 'Resolvido'];
  const feitos = etapa === 'novo' ? -1 : (['a_caminho', 'no_terminal', 'resolvido'] as Etapa[]).indexOf(etapa);

  return (
    <>
      <div className={s.faixa}>
        <small>
          {etapaAberta(e) && <span className={s.pulso} />}
          {e ? `Chamado há ${desde(e.chegou, agora)}` : 'Chamado'}
        </small>
        <strong>{c.titulo}</strong>
        <span>
          {c.produto} · {c.valorTexto}
        </span>
      </div>
      <div className={s.passos}>
        {nomes.map((n, i) => (
          <div key={n} className={cn(s.passo, i <= feitos && s.feito, i === feitos + 1 && s.agora)}>
            <div className={s.b}>{i <= feitos ? '✓' : i + 1}</div>
            {n}
          </div>
        ))}
      </div>
      <div className={s.molduraVideo}>
        <video src={c.clipe} autoPlay muted loop playsInline controls className={s.video} />
      </div>

      {etapa !== 'resolvido' && (
        <>
          <div className={s.bloco}>
            <small>A tela do cliente mostrou</small>
            <p>
              <i>“{c.telaCliente}”</i>
            </p>
            <p>O cliente tocou em Pagar sem corrigir. Confira no terminal antes de liberar.</p>
          </div>
          <div className={s.bloco}>
            <small>Como atender</small>
            <p>{c.orientacao}</p>
          </div>
        </>
      )}

      {etapa === 'novo' && (
        <button type="button" className={s.botao} onClick={() => passo(c, 'a_caminho')}>
          Vou atender
        </button>
      )}
      {etapa === 'a_caminho' && (
        <button type="button" className={s.botao} onClick={() => passo(c, 'no_terminal')}>
          Cheguei no terminal
        </button>
      )}
      {etapa === 'no_terminal' && (
        <div className={s.opcoes}>
          <p className={s.pergunta}>O que aconteceu?</p>
          <button type="button" className={cn(s.botao, s.verde)} onClick={() => passo(c, 'resolvido', 'abordou')}>
            Cliente registrou o produto
          </button>
          <button type="button" className={cn(s.botao, s.vermelho)} onClick={() => passo(c, 'resolvido', 'furto')}>
            Cliente recusou
          </button>
          <button type="button" className={cn(s.botao, s.neutro)} onClick={() => passo(c, 'resolvido', 'falso')}>
            Falso alarme
          </button>
        </div>
      )}
      {etapa === 'resolvido' && e?.retorno && (
        <div className={s.pronto}>
          <div className={cn(s.circ, e.retorno === 'furto' && s.vermelho, e.retorno === 'falso' && s.cinza)}>
            <IconeCheck />
          </div>
          <h3>Atendimento registrado</h3>
          <p>
            {RETORNO[e.retorno].nome} · atendido em <span className={s.mono}>{desde(e.chegou, e.resolvido ?? e.chegou)}</span>
          </p>
          <p>O resultado já está no painel.</p>
        </div>
      )}
    </>
  );
}

function IconeSino() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}
function IconeTerminais() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function IconeTurno() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
function IconeCheck() {
  return (
    <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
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
function IconeSair() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}
function IconeChevron({ virado }: { virado: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(s.chevron, virado && s.chevronVirado)}
      aria-hidden
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
