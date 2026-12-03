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

type Etapa = 'novo' | 'aguardando_cliente' | 'a_caminho' | 'no_terminal' | 'resolvido';
type Estado = { etapa: Etapa; chegou: number; aceito?: number; noTerminal?: number; resolvido?: number; retorno?: Retorno; remoto?: boolean };

const CHAVE_DEMO = 'bonanza-fiscal-app-v2';
const ATRASO_CHAMADOS_MS = [2500, 9000, 16000];
const RETORNO_CURTO: Record<Retorno, string> = { abordou: 'registrou', furto: 'recusou', falso: 'falso alarme' };
const MSG_PEDIR_REGISTRO = 'O atendente conferiu o vídeo: falta registrar 1 produto. Passe de novo pelo leitor.';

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
  const timers = useRef<number[]>([]);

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
  const resolvidosRemoto = resolvidos.filter((c) => estado[c.chave]?.remoto);
  const resolvidosTerminal = resolvidos.filter((c) => !estado[c.chave]?.remoto);
  const atual = chamados.find((c) => c.chave === aberto) ?? null;

  const mediaTempo = useCallback(
    (lista: ChamadoFiscal[]) => {
      const ts = lista.map((c) => (estado[c.chave].resolvido ?? 0) - estado[c.chave].chegou).filter((x) => x > 0);
      return ts.length ? desde(0, ts.reduce((a, b) => a + b, 0) / ts.length) : '-';
    },
    [estado],
  );
  const tempoMedio = useMemo(() => mediaTempo(resolvidos), [mediaTempo, resolvidos]);
  const tempoMedioRemoto = useMemo(() => mediaTempo(resolvidosRemoto), [mediaTempo, resolvidosRemoto]);
  const tempoMedioTerminal = useMemo(() => mediaTempo(resolvidosTerminal), [mediaTempo, resolvidosTerminal]);
  const recuperado = resolvidos.filter((c) => estado[c.chave].retorno === 'abordou').reduce((soma, c) => soma + c.valor, 0);

  const passo = (c: ChamadoFiscal, etapa: Etapa, retorno?: Retorno, remoto?: boolean) => {
    atualizar((e) => {
      const ant = e[c.chave] ?? { etapa: 'novo', chegou: Date.now() };
      const t = Date.now();
      return {
        ...e,
        [c.chave]: {
          ...ant,
          etapa,
          ...(etapa === 'a_caminho' ? { aceito: t, remoto: false } : {}),
          ...(etapa === 'no_terminal' ? { noTerminal: t } : {}),
          ...(etapa === 'resolvido' ? { resolvido: t, retorno, remoto: Boolean(remoto) } : {}),
        },
      };
    });
    if (retorno) gravarRetorno(c.chave, retorno);
  };

  const estadoTerminal = (nome: string): { tom: 'vermelho' | 'verde' | 'cinza'; texto: string; detalhe: string } => {
    const c = abertos.find((x) => x.terminal === nome);
    if (c) {
      const et = estado[c.chave].etapa;
      const texto =
        et === 'no_terminal'
          ? 'Fiscal no terminal'
          : et === 'a_caminho'
            ? 'Fiscal a caminho'
            : et === 'aguardando_cliente'
              ? 'Aguardando cliente'
              : 'Aguardando fiscal';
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
        <LogoAIP className="h-7" />
        <span>
          App do
          <br />
          fiscal
        </span>
      </div>
      <div className={cn(s.aparelho, aviso && s.tremer)}>
        <div className={s.tela}>
          <div className={s.status}>
            <span>14:32</span>
            <span className={s.ilha} />
            <span>5G</span>
          </div>

          {aviso && (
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
              <span>
                <small>AIP Fiscal · agora</small>
                <strong>Chamado no {curto(aviso.terminal)}</strong>
                <span>
                  {aviso.titulo}: {aviso.produto} · {aviso.valorTexto}
                </span>
              </span>
            </button>
          )}

          <div className={s.topo}>
            <div className={s.marca}>
              {!atual && (
                <span className={s.marcaIcone}>
                  <MarcaAIP />
                </span>
              )}
              <span>
                <small>{atual ? 'Chamado' : 'Bonanza Caruaru · Fiscal'}</small>
                <strong>{titulo}</strong>
              </span>
            </div>
            {atual ? (
              <button type="button" className={s.voltar} onClick={() => setAberto(null)}>
                ‹ Voltar
              </button>
            ) : (
              <span className={s.avatar}>MR</span>
            )}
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
                              {e.etapa === 'aguardando_cliente' ? 'Aguardando cliente' : e.etapa === 'a_caminho' ? 'A caminho' : 'No terminal'}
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
                    <div className={s.n}>{resolvidosRemoto.length} de {resolvidos.length}</div>
                    <div className={s.l}>resolvidos daqui</div>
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
                    Daqui: <span className={s.mono}>{tempoMedioRemoto}</span> · No terminal: <span className={s.mono}>{tempoMedioTerminal}</span>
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
                            {e.remoto && <span className={cn(s.selo, s.azul)}>resolvido daqui</span>}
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
            <nav className={s.abas}>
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
          )}
          <div className={s.home} />
        </div>
      </div>
    </div>
  );
}

const etapaAberta = (e?: Estado) => Boolean(e && e.etapa !== 'resolvido');

function Detalhe({ c, e, agora, passo }: { c: ChamadoFiscal; e: Estado | undefined; agora: number; passo: (c: ChamadoFiscal, etapa: Etapa, r?: Retorno, remoto?: boolean) => void }) {
  const etapa = e?.etapa ?? 'novo';
  const fluxoRemoto = etapa === 'aguardando_cliente' || (etapa === 'resolvido' && Boolean(e?.remoto));
  const nomes = fluxoRemoto ? ['Vídeo visto', 'Aguardando cliente', 'Resolvido'] : ['A caminho', 'No terminal', 'Resolvido'];
  const feitos = fluxoRemoto
    ? etapa === 'resolvido'
      ? 2
      : 0
    : etapa === 'novo'
      ? -1
      : (['a_caminho', 'no_terminal', 'resolvido'] as Etapa[]).indexOf(etapa);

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

      {etapa === 'novo' && (
        <div className={s.resolverDaqui}>
          <small>Resolver daqui</small>
          <button type="button" className={cn(s.botao, s.verde)} onClick={() => passo(c, 'resolvido', 'falso', true)}>
            Liberar o pagamento
          </button>
          <button type="button" className={s.botao} onClick={() => passo(c, 'aguardando_cliente')}>
            Pedir para registrar
          </button>
          <button type="button" className={cn(s.botao, s.neutro)} onClick={() => passo(c, 'a_caminho')}>
            Ir até o terminal
          </button>
        </div>
      )}

      {etapa === 'aguardando_cliente' && (
        <>
          <div className={s.bloco}>
            <small>Enviado para a tela do cliente</small>
            <p>
              <i>“{MSG_PEDIR_REGISTRO}”</i>
            </p>
            <p>Aguardando o cliente passar o produto novamente.</p>
          </div>
          <div className={s.opcoes}>
            <button type="button" className={cn(s.botao, s.verde)} onClick={() => passo(c, 'resolvido', 'abordou', true)}>
              Cliente registrou
            </button>
            <button type="button" className={cn(s.botao, s.neutro)} onClick={() => passo(c, 'a_caminho')}>
              Ir até o terminal
            </button>
          </div>
        </>
      )}

      {etapa !== 'resolvido' && (
        <>
          <div className={s.bloco}>
            <small>A tela do cliente mostrou</small>
            <p>
              <i>“{c.telaCliente}”</i>
            </p>
            <p>O cliente tocou em Pagar sem corrigir. O pagamento está esperando você.</p>
          </div>
          <div className={s.bloco}>
            <small>Como atender</small>
            <p>{c.orientacao}</p>
          </div>
        </>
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
          <h3>Pagamento liberado</h3>
          {e.remoto && (
            <p>
              <span className={cn(s.selo, s.azul)}>resolvido daqui</span>
            </p>
          )}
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
