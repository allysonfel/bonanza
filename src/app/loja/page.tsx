import Link from 'next/link';
import { StatCard } from '@/components/ui/StatCard';
import { GraficoBarras } from '@/components/shopping/Graficos';
import {
  Aviso,
  FiltroLojaPeriodo,
  NomeAcao,
  NomeTipo,
  Secao,
  SeloExemplo,
  SeloRisco,
  SeloStatus,
  Tabela,
  TituloPagina,
  lerFiltro,
} from '@/components/bonanza/Comum';
import {
  TIPOS,
  agora,
  brl,
  dataCurta,
  hora,
  loja,
  num,
  ocorrencias,
  produto,
  resumir,
  somarDias,
  type Ocorrencia,
  type TipoOcorrencia,
} from '@/lib/bonanza/dados';

type Busca = Record<string, string | string[] | undefined>;

type ZonaId = 'bebidas' | 'acougue' | 'higiene' | 'bomboniere' | 'saidas' | 'deposito';

type ZonaMapa = {
  id: ZonaId;
  nome: string;
  subtitulo: string;
  x: number;
  y: number;
  w: number;
  h: number;
  contagem: number;
  valor: number;
};

function zonaDaOcorrencia(o: Ocorrencia): ZonaId {
  if (o.tipo === 'saida_sem_caixa') return 'saidas';
  if (o.tipo === 'fora_do_horario') return 'deposito';
  const sku = o.visto[0]?.sku;
  if (!sku) return 'bebidas';
  const cat = produto(sku)?.categoria ?? '';
  if (cat === 'Açougue') return 'acougue';
  if (cat === 'Higiene') return 'higiene';
  if (cat === 'Bomboniere') return 'bomboniere';
  return 'bebidas';
}

function intensidadeZona(contagem: number, max: number): { fill: string; fillOpacity: number; borda: string } {
  if (contagem === 0) {
    return { fill: 'var(--color-surface-container-low)', fillOpacity: 1, borda: 'var(--color-outline-variant)' };
  }
  const rel = contagem / Math.max(max, 1);
  if (rel >= 0.65) {
    return { fill: 'var(--color-error)', fillOpacity: 0.18, borda: 'var(--color-error)' };
  }
  if (rel >= 0.3) {
    return { fill: 'var(--color-warning)', fillOpacity: 0.18, borda: 'var(--color-warning)' };
  }
  return { fill: 'var(--color-primary)', fillOpacity: 0.14, borda: 'var(--color-primary)' };
}

function MapaAreasAltoValor({ zonas }: { zonas: ZonaMapa[] }) {
  const max = Math.max(...zonas.map((z) => z.contagem), 1);
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded border border-outline-variant bg-surface-container-low/50 p-3">
        <svg viewBox="0 0 680 310" className="h-auto w-full" role="img" aria-label="Planta simplificada das áreas de alto valor e saídas">
          {/* Contorno geral da loja */}
          <rect
            x="10"
            y="10"
            width="660"
            height="290"
            rx="10"
            fill="var(--color-surface)"
            stroke="var(--color-outline-variant)"
            strokeWidth="1.5"
          />

          {/* Corredor central decorativo */}
          <rect
            x="230"
            y="84"
            width="220"
            height="140"
            rx="6"
            fill="var(--color-surface-container-low)"
            stroke="var(--color-outline-variant)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
          <text x="340" y="148" textAnchor="middle" fontSize="11" fill="var(--color-on-surface-variant)">
            Mercearia e corredores gerais
          </text>
          <text x="340" y="165" textAnchor="middle" fontSize="10" fill="var(--color-on-surface-variant)">
            (baixo risco)
          </text>

          {zonas.map((z) => {
            const estilo = intensidadeZona(z.contagem, max);
            const cx = z.x + z.w / 2;
            const cy = z.y + z.h / 2;
            return (
              <g key={z.id}>
                <rect
                  x={z.x}
                  y={z.y}
                  width={z.w}
                  height={z.h}
                  rx="8"
                  fill={estilo.fill}
                  fillOpacity={estilo.fillOpacity}
                  stroke={estilo.borda}
                  strokeWidth="1.5"
                />
                <text x={cx} y={cy - 10} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-on-surface)">
                  {z.nome}
                </text>
                <text x={cx} y={cy + 8} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-on-surface)">
                  {num(z.contagem)} {z.contagem === 1 ? 'alerta' : 'alertas'}
                </text>
                <text x={cx} y={cy + 24} textAnchor="middle" fontSize="10" fill="var(--color-on-surface-variant)">
                  {z.valor > 0 ? brl(z.valor) : z.subtitulo}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-error bg-error/20" />
          Maior concentração
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-[var(--color-warning)] bg-[var(--color-warning)]/20" />
          Concentração moderada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-primary bg-primary/15" />
          Baixa concentração
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-outline-variant bg-surface-container-low" />
          Sem alertas no período
        </span>
      </div>
    </div>
  );
}

const TIPOS_LOJA: TipoOcorrencia[] = ['alto_valor_manuseio', 'saida_sem_caixa', 'fora_do_horario'];

export default async function LojaPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const hoje = agora().data;
  const { lojaId, periodo, inicio, fim } = lerFiltro(sp, hoje, somarDias);

  const ocsLoja = ocorrencias(inicio, fim, lojaId).filter((o) => TIPOS[o.tipo].area === 'loja');
  const res = resumir(ocsLoja);

  const qtdAltoValor = ocsLoja.filter((o) => o.tipo === 'alto_valor_manuseio').length;
  const qtdSaidaSemCaixa = ocsLoja.filter((o) => o.tipo === 'saida_sem_caixa').length;
  const qtdForaHorario = ocsLoja.filter((o) => o.tipo === 'fora_do_horario').length;

  const porTipo = TIPOS_LOJA.map((t) => ({
    tipo: TIPOS[t].curto,
    ocorrencias: ocsLoja.filter((o) => o.tipo === t).length,
  }));

  const porHora = Array.from({ length: 17 }, (_, idx) => {
    const h = idx + 7; // 07h às 23h
    return {
      hora: h,
      alertas: ocsLoja.filter((o) => Number(o.quando.slice(11, 13)) === h).length,
    };
  });

  const contagemZona: Record<ZonaId, { n: number; valor: number }> = {
    bebidas: { n: 0, valor: 0 },
    acougue: { n: 0, valor: 0 },
    higiene: { n: 0, valor: 0 },
    bomboniere: { n: 0, valor: 0 },
    saidas: { n: 0, valor: 0 },
    deposito: { n: 0, valor: 0 },
  };
  for (const o of ocsLoja) {
    const z = zonaDaOcorrencia(o);
    contagemZona[z].n += 1;
    contagemZona[z].valor += o.valor;
  }

  const zonas: ZonaMapa[] = [
    { id: 'deposito', nome: 'Depósito / Pós-fechamento', subtitulo: 'Fora do horário', x: 24, y: 22, w: 632, h: 50, contagem: contagemZona.deposito.n, valor: contagemZona.deposito.valor },
    { id: 'bebidas', nome: 'Bebidas', subtitulo: 'Destilados e latas', x: 24, y: 84, w: 194, h: 66, contagem: contagemZona.bebidas.n, valor: contagemZona.bebidas.valor },
    { id: 'acougue', nome: 'Açougue', subtitulo: 'Cortes nobres', x: 24, y: 158, w: 194, h: 66, contagem: contagemZona.acougue.n, valor: contagemZona.acougue.valor },
    { id: 'higiene', nome: 'Higiene / Cosméticos', subtitulo: 'Aerosóis e fraldas', x: 462, y: 84, w: 194, h: 66, contagem: contagemZona.higiene.n, valor: contagemZona.higiene.valor },
    { id: 'bomboniere', nome: 'Bomboniere', subtitulo: 'Chocolates', x: 462, y: 158, w: 194, h: 66, contagem: contagemZona.bomboniere.n, valor: contagemZona.bomboniere.valor },
    { id: 'saidas', nome: 'Saídas e portas', subtitulo: 'Saída sem passar no caixa', x: 24, y: 236, w: 632, h: 52, contagem: contagemZona.saidas.n, valor: contagemZona.saidas.valor },
  ];

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Salão e saídas"
        descricao="Alertas de comportamento em áreas de alto valor, saída sem passar pelo caixa e movimento após o fechamento."
      >
        <SeloExemplo />
      </TituloPagina>

      <FiltroLojaPeriodo base="/loja" lojaId={lojaId} periodo={periodo} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ocorrências no salão"
          value={num(res.ocorrencias)}
          hint={`${num(qtdAltoValor)} em áreas de alto valor`}
          tone="primary"
        />
        <StatCard
          label="Valor estimado em risco"
          value={brl(res.emRisco)}
          hint="itens retirados ou saída sem caixa"
          tone="warning"
        />
        <StatCard
          label="Saídas sem caixa"
          value={num(qtdSaidaSemCaixa)}
          hint="passagem pela porta sem registro"
          tone={qtdSaidaSemCaixa > 0 ? 'error' : 'neutral'}
        />
        <StatCard
          label="Fora do horário"
          value={num(qtdForaHorario)}
          hint="movimento após o fechamento"
        />
      </div>

      <Aviso>
        <strong className="font-semibold text-on-surface">Privacidade e critério dos alertas:</strong> o sistema não usa reconhecimento facial. Todos os avisos desta tela vêm apenas do comportamento na imagem (permanência longa com retirada de vários itens, saída sem passar pelo caixa ou presença depois do fechamento).
      </Aviso>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Secao titulo="Ocorrências por tipo" descricao="Distribuição dos alertas de salão e saídas no período">
          <GraficoBarras
            dados={porTipo}
            x="tipo"
            series={[{ chave: 'ocorrencias', nome: 'Ocorrências', cor: 1 }]}
            horizontal
            altura={220}
          />
        </Secao>

        <Secao titulo="Distribuição por hora do dia" descricao="Quando os alertas do salão, saídas e pós-fechamento acontecem">
          <GraficoBarras
            dados={porHora}
            x="hora"
            formatoX="hora"
            series={[{ chave: 'alertas', nome: 'Alertas', cor: 2 }]}
            altura={220}
          />
        </Secao>
      </div>

      <Secao
        titulo="Mapa das áreas de alto valor e saídas"
        descricao="Contagem de alertas por setor monitorado no período selecionado"
      >
        <MapaAreasAltoValor zonas={zonas} />
      </Secao>

      <Secao
        titulo="Ocorrências recentes no salão e saídas"
        descricao={
          ocsLoja.length > 20
            ? `Mostrando as 20 mais recentes de ${num(ocsLoja.length)} ocorrências.`
            : `${num(ocsLoja.length)} ocorrência(s) no período.`
        }
      >
        {ocsLoja.length === 0 ? (
          <p className="py-6 text-center text-sm text-on-surface-variant">Nenhuma ocorrência no salão neste período.</p>
        ) : (
          <Tabela
            cabecalho={['Quando', 'Loja', 'Tipo', 'Resumo', 'Valor', 'Ação', 'Risco', 'Status', 'Detalhes']}
            alinharDireita={[4]}
            linhas={ocsLoja.slice(0, 20).map((o) => [
              <span key="q" className="whitespace-nowrap tabular-nums text-xs text-on-surface-variant">
                {dataCurta(o.quando)} · {hora(o.quando)}
              </span>,
              <span key="l" className="whitespace-nowrap">
                {loja(o.lojaId).nome}
              </span>,
              <NomeTipo key="t" tipo={o.tipo} />,
              <span key="res" className="block max-w-xs truncate text-xs text-on-surface-variant" title={o.resumo}>
                {o.resumo}
              </span>,
              <span key="v" className="whitespace-nowrap font-medium">
                {o.valor > 0 ? brl(o.valor) : 'Sem valor'}
              </span>,
              <NomeAcao key="ac" o={o} />,
              <SeloRisco key="r" risco={o.risco} />,
              <SeloStatus key="s" status={o.status} />,
              <Link
                key="a"
                href={`/ocorrencias/${o.id}`}
                className="whitespace-nowrap text-xs font-semibold text-primary hover:underline"
              >
                Abrir →
              </Link>,
            ])}
          />
        )}
      </Secao>
    </div>
  );
}
