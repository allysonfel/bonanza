import { SeloExemplo, TituloPagina } from '@/components/bonanza/Comum';
import { CONFERENCIA_SAIDA, REGRAS } from '@/lib/bonanza/regras';
import { EditorRegras } from './EditorRegras';

export default function RegrasPage() {
  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Regras e ações"
        descricao="Ajuste quando o sistema deve reagir, quais sensores cruza e qual ação toma em cada faixa de risco."
      >
        <SeloExemplo />
      </TituloPagina>

      <EditorRegras regrasIniciais={REGRAS} conferenciaInicial={CONFERENCIA_SAIDA} />
    </div>
  );
}
