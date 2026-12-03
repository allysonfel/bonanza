'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { TituloPagina, Secao, Aviso } from '@/components/bonanza/Comum';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const STORAGE_KEY = 'bz-conexoes';

type StatusConexao = 'aguardando' | 'testando' | 'pronto';
type CardId = 'pdv' | 'cameras' | 'terminais' | 'fiscais' | 'usuarios';

type FiscalItem = {
  id: string;
  nome: string;
  celular: string;
  turno: 'Manhã' | 'Tarde' | 'Noite' | 'Integral';
};

type UsuarioItem = {
  id: string;
  email: string;
  perfil: 'Gerente' | 'Prevenção de perdas' | 'Fiscal';
};

type DadosConexoes = {
  loja: string;
  status: Record<CardId, Exclude<StatusConexao, 'testando'>>;
  pdv: {
    marca: string;
    modo: 'api' | 'arquivo';
    servidor: string;
  };
  cameras: {
    marca: string;
    host: string;
    porta: string;
    usuario: string;
    canais: string;
    mapeamento: Record<string, string>;
  };
  terminais: {
    fabricante: string;
    quantidade: string;
    avisoTela: 'integrado' | 'monitor';
  };
  fiscais: FiscalItem[];
  usuarios: UsuarioItem[];
  checklist: Record<string, boolean>;
};

const MARCAS_PDV = ['Zanthus', 'Linx', 'RP Info', 'Consinco', 'TOTVS', 'Outro'] as const;
const MARCAS_DVR = ['Intelbras', 'Hikvision', 'Dahua', 'Outro'] as const;
const FABRICANTES_TERMINAL = ['Perto', 'Diebold Nixdorf', 'Toshiba', 'Itautec', 'Outro'] as const;
const TURNOS: FiscalItem['turno'][] = ['Manhã', 'Tarde', 'Noite', 'Integral'];
const PERFIS: UsuarioItem['perfil'][] = ['Gerente', 'Prevenção de perdas', 'Fiscal'];

const OPCOES_CANAL: string[] = [
  'Não usar',
  ...[1, 2, 3, 4, 5].flatMap((n) => [
    `Autoatendimento ${n} (cima)`,
    `Autoatendimento ${n} (cesto)`,
    `Autoatendimento ${n} (leitor)`,
  ]),
  'Caixa 3',
  'Caixa 5',
  'Caixa 7',
  'Caixa 9',
  'Açougue',
  'Rotisseria',
  'Frios',
  'Sala de cortes',
];

const CHECKLIST_ITENS = [
  { id: 'dvr_ip', texto: 'Acesso ao DVR liberado para o IP do servidor AIP' },
  { id: 'cam_cima', texto: 'Câmera de cima em cada terminal' },
  { id: 'pdv_leitura', texto: 'Usuário de leitura no PDV' },
  { id: 'app_fiscais', texto: 'Fiscais com o app instalado' },
  { id: 'aviso_lgpd', texto: 'Aviso de câmera com análise na loja (LGPD)' },
] as const;

const ESTADO_INICIAL: DadosConexoes = {
  loja: 'Bonanza Caruaru',
  status: {
    pdv: 'aguardando',
    cameras: 'aguardando',
    terminais: 'aguardando',
    fiscais: 'aguardando',
    usuarios: 'aguardando',
  },
  pdv: {
    marca: 'Zanthus',
    modo: 'api',
    servidor: '',
  },
  cameras: {
    marca: 'Intelbras',
    host: '',
    porta: '554',
    usuario: '',
    canais: '8',
    mapeamento: {},
  },
  terminais: {
    fabricante: 'Perto',
    quantidade: '5',
    avisoTela: 'integrado',
  },
  fiscais: [],
  usuarios: [],
  checklist: {},
};

const INPUT_CLS =
  'w-full rounded-sm border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-[var(--color-primary)] focus:outline-none';
const LABEL_CLS = 'mb-1 block text-xs font-medium text-on-surface';

function IconeCaixa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-5 w-5" aria-hidden>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M7 20h10M9 16v4M15 16v4" />
    </svg>
  );
}

function IconeCamera() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-5 w-5" aria-hidden>
      <path d="M15 10l5-3v10l-5-3v-4z" />
      <rect x="3" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}

function IconeTerminal() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-5 w-5" aria-hidden>
      <rect x="6" y="3" width="12" height="14" rx="2" />
      <path d="M9 21h6M12 17v4M9 8h6M9 12h4" />
    </svg>
  );
}

function IconeCelular() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-5 w-5" aria-hidden>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M11 18h2" />
    </svg>
  );
}

function IconeUsuarios() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-5 w-5" aria-hidden>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M17 14c2.2 0 4 1.8 4 4v2" />
    </svg>
  );
}

function SeloStatus({ status }: { status: StatusConexao }) {
  if (status === 'testando') return <Badge variant="neutral">Testando...</Badge>;
  if (status === 'pronto') return <Badge variant="primary">Pronto para ativar</Badge>;
  return <Badge variant="warning">Aguardando dados</Badge>;
}

function CartaoConexao({
  icone,
  titulo,
  traz,
  status,
  aberto,
  aoAlternar,
  children,
}: {
  icone: ReactNode;
  titulo: string;
  traz: string;
  status: StatusConexao;
  aberto: boolean;
  aoAlternar: () => void;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded border border-outline-variant bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low text-on-surface">
            {icone}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-on-surface">{titulo}</h2>
              <SeloStatus status={status} />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">{traz}</p>
          </div>
        </div>
        <Button variant={aberto ? 'ghost' : 'outline'} size="sm" onClick={aoAlternar} className="shrink-0 self-start">
          {aberto ? 'Fechar' : 'Configurar'}
        </Button>
      </div>

      {status === 'pronto' && !aberto && (
        <p className="mt-3 rounded-sm border border-outline-variant bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant">
          Dados salvos. A ativação é feita pela equipe AIP na instalação, em até 1 dia útil.
        </p>
      )}

      {aberto && <div className="mt-4 border-t border-outline-variant pt-4">{children}</div>}
    </div>
  );
}

export function Conexoes() {
  const [dados, setDados] = useState<DadosConexoes>(ESTADO_INICIAL);
  const [carregado, setCarregado] = useState(false);

  // Segredos ficam apenas em memória, nunca no localStorage.
  const [pdvToken, setPdvToken] = useState('');
  const [cameraSenha, setCameraSenha] = useState('');

  const [aberto, setAberto] = useState<Record<CardId, boolean>>({
    pdv: false,
    cameras: false,
    terminais: false,
    fiscais: false,
    usuarios: false,
  });
  const [testando, setTestando] = useState<Record<CardId, boolean>>({
    pdv: false,
    cameras: false,
    terminais: false,
    fiscais: false,
    usuarios: false,
  });
  const [erros, setErros] = useState<Record<string, string>>({});

  // Inputs temporários de adicionar fiscal / usuário
  const [novoFiscalNome, setNovoFiscalNome] = useState('');
  const [novoFiscalCelular, setNovoFiscalCelular] = useState('');
  const [novoFiscalTurno, setNovoFiscalTurno] = useState<FiscalItem['turno']>('Manhã');
  const [novoUsuarioEmail, setNovoUsuarioEmail] = useState('');
  const [novoUsuarioPerfil, setNovoUsuarioPerfil] = useState<UsuarioItem['perfil']>('Gerente');

  useEffect(() => {
    try {
      const salvo = window.localStorage.getItem(STORAGE_KEY);
      if (salvo) {
        const parsed = JSON.parse(salvo) as Partial<DadosConexoes>;
        setDados((prev) => ({
          ...prev,
          ...parsed,
          status: { ...prev.status, ...(parsed.status ?? {}) },
          pdv: { ...prev.pdv, ...(parsed.pdv ?? {}) },
          cameras: {
            ...prev.cameras,
            ...(parsed.cameras ?? {}),
            mapeamento: { ...prev.cameras.mapeamento, ...(parsed.cameras?.mapeamento ?? {}) },
          },
          terminais: { ...prev.terminais, ...(parsed.terminais ?? {}) },
          fiscais: Array.isArray(parsed.fiscais) ? parsed.fiscais : prev.fiscais,
          usuarios: Array.isArray(parsed.usuarios) ? parsed.usuarios : prev.usuarios,
          checklist: { ...prev.checklist, ...(parsed.checklist ?? {}) },
        }));
      }
    } catch {
      // Ignora JSON inválido no navegador.
    } finally {
      setCarregado(true);
    }
  }, []);

  useEffect(() => {
    if (!carregado) return;
    try {
      // Nunca persiste senha nem token no localStorage.
      const seguro: DadosConexoes = {
        loja: dados.loja,
        status: dados.status,
        pdv: { marca: dados.pdv.marca, modo: dados.pdv.modo, servidor: dados.pdv.servidor },
        cameras: {
          marca: dados.cameras.marca,
          host: dados.cameras.host,
          porta: dados.cameras.porta,
          usuario: dados.cameras.usuario,
          canais: dados.cameras.canais,
          mapeamento: dados.cameras.mapeamento,
        },
        terminais: dados.terminais,
        fiscais: dados.fiscais,
        usuarios: dados.usuarios,
        checklist: dados.checklist,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seguro));
    } catch {
      // Ignora erro de cota/privacidade do navegador.
    }
  }, [dados, carregado]);

  function statusAtual(id: CardId): StatusConexao {
    return testando[id] ? 'testando' : dados.status[id];
  }

  function alternarCard(id: CardId) {
    setAberto((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function limparErro(campo: string) {
    setErros((prev) => {
      if (!prev[campo]) return prev;
      const copia = { ...prev };
      delete copia[campo];
      return copia;
    });
  }

  function dispararTeste(id: CardId, validacao: () => Record<string, string>) {
    const novosErros = validacao();
    if (Object.keys(novosErros).length > 0) {
      setErros((prev) => ({ ...prev, ...novosErros }));
      return;
    }
    setTestando((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      setTestando((prev) => ({ ...prev, [id]: false }));
      setDados((prev) => ({
        ...prev,
        status: { ...prev.status, [id]: 'pronto' },
      }));
    }, 1500);
  }

  function testarPdv() {
    dispararTeste('pdv', () => {
      const e: Record<string, string> = {};
      if (!dados.pdv.servidor.trim()) e['pdv.servidor'] = 'Informe o endereço do servidor do PDV.';
      if (!pdvToken.trim()) e['pdv.token'] = 'Informe o token de acesso.';
      return e;
    });
  }

  function testarCameras() {
    dispararTeste('cameras', () => {
      const e: Record<string, string> = {};
      if (!dados.cameras.host.trim()) e['cameras.host'] = 'Informe o IP ou DDNS do DVR/NVR.';
      const portaNum = Number(dados.cameras.porta);
      if (!dados.cameras.porta.trim() || Number.isNaN(portaNum) || portaNum <= 0) {
        e['cameras.porta'] = 'Informe uma porta RTSP válida.';
      }
      if (!dados.cameras.usuario.trim()) e['cameras.usuario'] = 'Informe o usuário só de visualização.';
      if (!cameraSenha.trim()) e['cameras.senha'] = 'Informe a senha de visualização.';
      const canaisNum = Number(dados.cameras.canais);
      if (!dados.cameras.canais.trim() || Number.isNaN(canaisNum) || canaisNum < 1 || canaisNum > 32) {
        e['cameras.canais'] = 'Informe entre 1 e 32 canais.';
      }
      return e;
    });
  }

  function testarTerminais() {
    dispararTeste('terminais', () => {
      const e: Record<string, string> = {};
      const qtd = Number(dados.terminais.quantidade);
      if (!dados.terminais.quantidade.trim() || Number.isNaN(qtd) || qtd < 1) {
        e['terminais.quantidade'] = 'Informe a quantidade de terminais.';
      }
      return e;
    });
  }

  function adicionarFiscal() {
    const e: Record<string, string> = {};
    if (!novoFiscalNome.trim()) e['fiscal.nome'] = 'Informe o nome do fiscal.';
    if (!novoFiscalCelular.trim()) e['fiscal.celular'] = 'Informe o celular com DDD.';
    if (Object.keys(e).length > 0) {
      setErros((prev) => ({ ...prev, ...e }));
      return;
    }
    const item: FiscalItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nome: novoFiscalNome.trim(),
      celular: novoFiscalCelular.trim(),
      turno: novoFiscalTurno,
    };
    setDados((prev) => ({ ...prev, fiscais: [...prev.fiscais, item] }));
    setNovoFiscalNome('');
    setNovoFiscalCelular('');
    limparErro('fiscal.nome');
    limparErro('fiscal.celular');
    limparErro('fiscais.lista');
  }

  function removerFiscal(id: string) {
    setDados((prev) => ({ ...prev, fiscais: prev.fiscais.filter((f) => f.id !== id) }));
  }

  function testarFiscais() {
    dispararTeste('fiscais', () => {
      const e: Record<string, string> = {};
      if (dados.fiscais.length === 0) e['fiscais.lista'] = 'Adicione pelo menos um fiscal antes de testar.';
      return e;
    });
  }

  function adicionarUsuario() {
    const e: Record<string, string> = {};
    const email = novoUsuarioEmail.trim();
    if (!email || !email.includes('@')) e['usuario.email'] = 'Informe um e-mail válido.';
    if (Object.keys(e).length > 0) {
      setErros((prev) => ({ ...prev, ...e }));
      return;
    }
    const item: UsuarioItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      perfil: novoUsuarioPerfil,
    };
    setDados((prev) => ({ ...prev, usuarios: [...prev.usuarios, item] }));
    setNovoUsuarioEmail('');
    limparErro('usuario.email');
    limparErro('usuarios.lista');
  }

  function removerUsuario(id: string) {
    setDados((prev) => ({ ...prev, usuarios: prev.usuarios.filter((u) => u.id !== id) }));
  }

  function testarUsuarios() {
    dispararTeste('usuarios', () => {
      const e: Record<string, string> = {};
      if (dados.usuarios.length === 0) e['usuarios.lista'] = 'Adicione pelo menos um usuário antes de testar.';
      return e;
    });
  }

  const totalCanais = Math.min(32, Math.max(1, Number(dados.cameras.canais) || 8));
  const concluidos = CHECKLIST_ITENS.filter((item) => dados.checklist[item.id]).length;

  return (
    <div className="min-w-0">
      <TituloPagina
        titulo="Conexões"
        descricao="Ligue o sistema ao PDV, às câmeras e aos terminais da loja. Depois de conectado, os alertas passam a chegar sozinhos."
      >
        <div className="w-full sm:w-auto">
          <label htmlFor="seletor-loja" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Loja
          </label>
          <select
            id="seletor-loja"
            value={dados.loja}
            onChange={(e) => setDados((prev) => ({ ...prev, loja: e.target.value }))}
            className="w-full rounded-sm border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface sm:w-64"
          >
            <option value="Bonanza Caruaru">Bonanza Caruaru</option>
          </select>
        </div>
      </TituloPagina>

      <div className="mb-6 space-y-4">
        {/* a) PDV / frente de caixa */}
        <CartaoConexao
          icone={<IconeCaixa />}
          titulo="PDV / frente de caixa"
          traz="Traz: bips, cupons, cancelamentos e descontos."
          status={statusAtual('pdv')}
          aberto={aberto.pdv}
          aoAlternar={() => alternarCard('pdv')}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pdv-marca" className={LABEL_CLS}>Marca do PDV</label>
              <select
                id="pdv-marca"
                value={dados.pdv.marca}
                onChange={(e) => setDados((prev) => ({ ...prev, pdv: { ...prev.pdv, marca: e.target.value } }))}
                className={INPUT_CLS}
              >
                {MARCAS_PDV.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pdv-modo" className={LABEL_CLS}>Modo de integração</label>
              <select
                id="pdv-modo"
                value={dados.pdv.modo}
                onChange={(e) => setDados((prev) => ({ ...prev, pdv: { ...prev.pdv, modo: e.target.value as 'api' | 'arquivo' } }))}
                className={INPUT_CLS}
              >
                <option value="api">API em tempo real</option>
                <option value="arquivo">Arquivo de exportação</option>
              </select>
            </div>

            <div>
              <label htmlFor="pdv-servidor" className={LABEL_CLS}>Endereço do servidor</label>
              <input
                id="pdv-servidor"
                type="text"
                placeholder="https://pdv.bonanza.local/api"
                value={dados.pdv.servidor}
                onChange={(e) => {
                  setDados((prev) => ({ ...prev, pdv: { ...prev.pdv, servidor: e.target.value } }));
                  limparErro('pdv.servidor');
                }}
                className={INPUT_CLS}
              />
              {erros['pdv.servidor'] && <p className="mt-1 text-xs text-error">{erros['pdv.servidor']}</p>}
            </div>

            <div>
              <label htmlFor="pdv-token" className={LABEL_CLS}>Token de acesso</label>
              <input
                id="pdv-token"
                type="password"
                autoComplete="off"
                placeholder="Não fica salvo no navegador"
                value={pdvToken}
                onChange={(e) => {
                  setPdvToken(e.target.value);
                  limparErro('pdv.token');
                }}
                className={INPUT_CLS}
              />
              {erros['pdv.token'] && <p className="mt-1 text-xs text-error">{erros['pdv.token']}</p>}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" onClick={testarPdv} disabled={testando.pdv}>
              {testando.pdv ? 'Testando...' : 'Testar conexão'}
            </Button>
            {dados.status.pdv === 'pronto' && !testando.pdv && (
              <p className="text-xs text-on-surface-variant">
                Dados salvos. A ativação é feita pela equipe AIP na instalação, em até 1 dia útil.
              </p>
            )}
          </div>
        </CartaoConexao>

        {/* b) Câmeras (DVR/NVR) */}
        <CartaoConexao
          icone={<IconeCamera />}
          titulo="Câmeras (DVR/NVR)"
          traz="Traz: vídeo contínuo dos caixas e setores da loja via RTSP."
          status={statusAtual('cameras')}
          aberto={aberto.cameras}
          aoAlternar={() => alternarCard('cameras')}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="cam-marca" className={LABEL_CLS}>Marca do DVR/NVR</label>
              <select
                id="cam-marca"
                value={dados.cameras.marca}
                onChange={(e) => setDados((prev) => ({ ...prev, cameras: { ...prev.cameras, marca: e.target.value } }))}
                className={INPUT_CLS}
              >
                {MARCAS_DVR.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cam-host" className={LABEL_CLS}>IP ou DDNS</label>
              <input
                id="cam-host"
                type="text"
                placeholder="192.168.1.100 ou loja.ddns.net"
                value={dados.cameras.host}
                onChange={(e) => {
                  setDados((prev) => ({ ...prev, cameras: { ...prev.cameras, host: e.target.value } }));
                  limparErro('cameras.host');
                }}
                className={INPUT_CLS}
              />
              {erros['cameras.host'] && <p className="mt-1 text-xs text-error">{erros['cameras.host']}</p>}
            </div>

            <div>
              <label htmlFor="cam-porta" className={LABEL_CLS}>Porta RTSP</label>
              <input
                id="cam-porta"
                type="number"
                value={dados.cameras.porta}
                onChange={(e) => {
                  setDados((prev) => ({ ...prev, cameras: { ...prev.cameras, porta: e.target.value } }));
                  limparErro('cameras.porta');
                }}
                className={INPUT_CLS}
              />
              {erros['cameras.porta'] && <p className="mt-1 text-xs text-error">{erros['cameras.porta']}</p>}
            </div>

            <div>
              <label htmlFor="cam-usuario" className={LABEL_CLS}>Usuário só de visualização</label>
              <input
                id="cam-usuario"
                type="text"
                placeholder="aip_leitura"
                value={dados.cameras.usuario}
                onChange={(e) => {
                  setDados((prev) => ({ ...prev, cameras: { ...prev.cameras, usuario: e.target.value } }));
                  limparErro('cameras.usuario');
                }}
                className={INPUT_CLS}
              />
              {erros['cameras.usuario'] && <p className="mt-1 text-xs text-error">{erros['cameras.usuario']}</p>}
            </div>

            <div>
              <label htmlFor="cam-senha" className={LABEL_CLS}>Senha</label>
              <input
                id="cam-senha"
                type="password"
                autoComplete="off"
                placeholder="Não fica salva no navegador"
                value={cameraSenha}
                onChange={(e) => {
                  setCameraSenha(e.target.value);
                  limparErro('cameras.senha');
                }}
                className={INPUT_CLS}
              />
              {erros['cameras.senha'] && <p className="mt-1 text-xs text-error">{erros['cameras.senha']}</p>}
            </div>

            <div>
              <label htmlFor="cam-canais" className={LABEL_CLS}>Quantidade de canais</label>
              <input
                id="cam-canais"
                type="number"
                min={1}
                max={32}
                value={dados.cameras.canais}
                onChange={(e) => {
                  setDados((prev) => ({ ...prev, cameras: { ...prev.cameras, canais: e.target.value } }));
                  limparErro('cameras.canais');
                }}
                className={INPUT_CLS}
              />
              {erros['cameras.canais'] && <p className="mt-1 text-xs text-error">{erros['cameras.canais']}</p>}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" onClick={testarCameras} disabled={testando.cameras}>
              {testando.cameras ? 'Testando...' : 'Testar conexão'}
            </Button>
            {dados.status.cameras === 'pronto' && !testando.cameras && (
              <p className="text-xs text-on-surface-variant">
                Dados salvos. A ativação é feita pela equipe AIP na instalação, em até 1 dia útil.
              </p>
            )}
          </div>

          {dados.status.cameras === 'pronto' && !testando.cameras && (
            <div className="mt-5 rounded border border-outline-variant bg-surface-container-low p-4">
              <p className="text-sm font-semibold text-on-surface">Canais encontrados ({totalCanais})</p>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                Escolha o papel de cada canal para ligar o vídeo ao ponto certo da loja.
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {Array.from({ length: totalCanais }, (_, idx) => {
                  const chKey = `canal_${idx + 1}`;
                  const labelCanal = `Canal ${String(idx + 1).padStart(2, '0')}`;
                  return (
                    <div key={chKey} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                      <label htmlFor={chKey} className="w-20 shrink-0 text-xs font-medium text-on-surface">
                        {labelCanal}
                      </label>
                      <select
                        id={chKey}
                        value={dados.cameras.mapeamento[chKey] ?? 'Não usar'}
                        onChange={(e) =>
                          setDados((prev) => ({
                            ...prev,
                            cameras: {
                              ...prev.cameras,
                              mapeamento: { ...prev.cameras.mapeamento, [chKey]: e.target.value },
                            },
                          }))
                        }
                        className={INPUT_CLS}
                      >
                        {OPCOES_CANAL.map((op) => (
                          <option key={op} value={op}>{op}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CartaoConexao>

        {/* c) Terminais de autoatendimento */}
        <CartaoConexao
          icone={<IconeTerminal />}
          titulo="Terminais de autoatendimento"
          traz="Traz: vínculo de cada terminal com o aviso exibido ao cliente."
          status={statusAtual('terminais')}
          aberto={aberto.terminais}
          aoAlternar={() => alternarCard('terminais')}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="term-fab" className={LABEL_CLS}>Fabricante</label>
              <select
                id="term-fab"
                value={dados.terminais.fabricante}
                onChange={(e) => setDados((prev) => ({ ...prev, terminais: { ...prev.terminais, fabricante: e.target.value } }))}
                className={INPUT_CLS}
              >
                {FABRICANTES_TERMINAL.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="term-qtd" className={LABEL_CLS}>Quantidade de terminais</label>
              <input
                id="term-qtd"
                type="number"
                min={1}
                max={30}
                value={dados.terminais.quantidade}
                onChange={(e) => {
                  setDados((prev) => ({ ...prev, terminais: { ...prev.terminais, quantidade: e.target.value } }));
                  limparErro('terminais.quantidade');
                }}
                className={INPUT_CLS}
              />
              {erros['terminais.quantidade'] && <p className="mt-1 text-xs text-error">{erros['terminais.quantidade']}</p>}
            </div>

            <div>
              <label htmlFor="term-aviso" className={LABEL_CLS}>Aviso na tela do terminal</label>
              <select
                id="term-aviso"
                value={dados.terminais.avisoTela}
                onChange={(e) =>
                  setDados((prev) => ({
                    ...prev,
                    terminais: { ...prev.terminais, avisoTela: e.target.value as 'integrado' | 'monitor' },
                  }))
                }
                className={INPUT_CLS}
              >
                <option value="integrado">Integrado ao terminal</option>
                <option value="monitor">Monitor acima do terminal</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" onClick={testarTerminais} disabled={testando.terminais}>
              {testando.terminais ? 'Testando...' : 'Testar conexão'}
            </Button>
            {dados.status.terminais === 'pronto' && !testando.terminais && (
              <p className="text-xs text-on-surface-variant">
                Dados salvos. A ativação é feita pela equipe AIP na instalação, em até 1 dia útil.
              </p>
            )}
          </div>
        </CartaoConexao>

        {/* d) Celular do fiscal */}
        <CartaoConexao
          icone={<IconeCelular />}
          titulo="Celular do fiscal"
          traz="Traz: alertas em tempo real para quem está no salão, separados por turno."
          status={statusAtual('fiscais')}
          aberto={aberto.fiscais}
          aoAlternar={() => alternarCard('fiscais')}
        >
          <Aviso className="mb-4">
            O app do fiscal é instalado diretamente pelo link enviado após a ativação, sem precisar de loja de aplicativos.
          </Aviso>

          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
            <div>
              <label htmlFor="fiscal-nome" className={LABEL_CLS}>Nome do fiscal</label>
              <input
                id="fiscal-nome"
                type="text"
                placeholder="Nome completo"
                value={novoFiscalNome}
                onChange={(e) => {
                  setNovoFiscalNome(e.target.value);
                  limparErro('fiscal.nome');
                }}
                className={INPUT_CLS}
              />
              {erros['fiscal.nome'] && <p className="mt-1 text-xs text-error">{erros['fiscal.nome']}</p>}
            </div>

            <div>
              <label htmlFor="fiscal-cel" className={LABEL_CLS}>Celular (WhatsApp)</label>
              <input
                id="fiscal-cel"
                type="tel"
                placeholder="(81) 99999-0000"
                value={novoFiscalCelular}
                onChange={(e) => {
                  setNovoFiscalCelular(e.target.value);
                  limparErro('fiscal.celular');
                }}
                className={INPUT_CLS}
              />
              {erros['fiscal.celular'] && <p className="mt-1 text-xs text-error">{erros['fiscal.celular']}</p>}
            </div>

            <div>
              <label htmlFor="fiscal-turno" className={LABEL_CLS}>Turno</label>
              <select
                id="fiscal-turno"
                value={novoFiscalTurno}
                onChange={(e) => setNovoFiscalTurno(e.target.value as FiscalItem['turno'])}
                className={INPUT_CLS}
              >
                {TURNOS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <Button variant="outline" size="md" type="button" onClick={adicionarFiscal} className="w-full sm:w-auto">
              Adicionar
            </Button>
          </div>

          {dados.fiscais.length > 0 && (
            <ul className="mt-4 divide-y divide-outline-variant rounded-sm border border-outline-variant">
              {dados.fiscais.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-on-surface">{f.nome}</span>
                    <span className="ml-2 text-xs text-on-surface-variant">{f.celular}</span>
                    <Badge variant="neutral" className="ml-2">{f.turno}</Badge>
                  </div>
                  <Button variant="ghost" size="sm" type="button" onClick={() => removerFiscal(f.id)}>
                    Remover
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {erros['fiscais.lista'] && <p className="mt-2 text-xs text-error">{erros['fiscais.lista']}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" onClick={testarFiscais} disabled={testando.fiscais}>
              {testando.fiscais ? 'Testando...' : 'Testar conexão'}
            </Button>
            {dados.status.fiscais === 'pronto' && !testando.fiscais && (
              <p className="text-xs text-on-surface-variant">
                Dados salvos. A ativação é feita pela equipe AIP na instalação, em até 1 dia útil.
              </p>
            )}
          </div>
        </CartaoConexao>

        {/* e) Usuários do painel */}
        <CartaoConexao
          icone={<IconeUsuarios />}
          titulo="Usuários do painel"
          traz="Traz: controle de quem acessa os relatórios e alertas da loja."
          status={statusAtual('usuarios')}
          aberto={aberto.usuarios}
          aoAlternar={() => alternarCard('usuarios')}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <div>
              <label htmlFor="usr-email" className={LABEL_CLS}>E-mail</label>
              <input
                id="usr-email"
                type="email"
                placeholder="nome@bonanza.com.br"
                value={novoUsuarioEmail}
                onChange={(e) => {
                  setNovoUsuarioEmail(e.target.value);
                  limparErro('usuario.email');
                }}
                className={INPUT_CLS}
              />
              {erros['usuario.email'] && <p className="mt-1 text-xs text-error">{erros['usuario.email']}</p>}
            </div>

            <div>
              <label htmlFor="usr-perfil" className={LABEL_CLS}>Perfil</label>
              <select
                id="usr-perfil"
                value={novoUsuarioPerfil}
                onChange={(e) => setNovoUsuarioPerfil(e.target.value as UsuarioItem['perfil'])}
                className={INPUT_CLS}
              >
                {PERFIS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <Button variant="outline" size="md" type="button" onClick={adicionarUsuario} className="w-full sm:w-auto">
              Adicionar
            </Button>
          </div>

          {dados.usuarios.length > 0 && (
            <ul className="mt-4 divide-y divide-outline-variant rounded-sm border border-outline-variant">
              {dados.usuarios.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0 break-all">
                    <span className="font-medium text-on-surface">{u.email}</span>
                    <Badge variant="neutral" className="ml-2">{u.perfil}</Badge>
                  </div>
                  <Button variant="ghost" size="sm" type="button" onClick={() => removerUsuario(u.id)}>
                    Remover
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {erros['usuarios.lista'] && <p className="mt-2 text-xs text-error">{erros['usuarios.lista']}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" onClick={testarUsuarios} disabled={testando.usuarios}>
              {testando.usuarios ? 'Testando...' : 'Testar conexão'}
            </Button>
            {dados.status.usuarios === 'pronto' && !testando.usuarios && (
              <p className="text-xs text-on-surface-variant">
                Dados salvos. A ativação é feita pela equipe AIP na instalação, em até 1 dia útil.
              </p>
            )}
          </div>
        </CartaoConexao>
      </div>

      {/* Checklist da instalação */}
      <Secao
        titulo="Checklist da instalação"
        descricao="Marque o que já está pronto na loja antes da entrada em operação."
        acao={
          <Badge variant={concluidos === CHECKLIST_ITENS.length ? 'success' : 'neutral'}>
            {concluidos} de {CHECKLIST_ITENS.length} concluídos
          </Badge>
        }
      >
        <ul className="space-y-2.5">
          {CHECKLIST_ITENS.map((item) => {
            const marcado = Boolean(dados.checklist[item.id]);
            return (
              <li key={item.id}>
                <label className="flex cursor-pointer items-start gap-3 rounded-sm border border-outline-variant/70 bg-surface-container-low/50 px-3 py-2.5 transition-colors hover:bg-surface-container-low">
                  <input
                    type="checkbox"
                    checked={marcado}
                    onChange={(e) =>
                      setDados((prev) => ({
                        ...prev,
                        checklist: { ...prev.checklist, [item.id]: e.target.checked },
                      }))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                  />
                  <span className={cn('text-sm text-on-surface', marcado && 'line-through text-on-surface-variant')}>
                    {item.texto}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </Secao>
    </div>
  );
}
