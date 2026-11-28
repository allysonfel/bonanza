import { TituloPagina, SeloExemplo, Aviso } from '@/components/bonanza/Comum';
import { AoVivo } from './AoVivo';

export default function AutoatendimentoPage() {
  return (
    <div>
      <TituloPagina
        titulo="Autoatendimento ao vivo"
        descricao="Cada terminal com uma câmera de cima: a IA conta o que vai para a sacola e compara, item a item, com o que foi registrado e com a balança. Divergência vira um aviso na tela, e só sobe para o fiscal quando precisa."
      >
        <SeloExemplo />
      </TituloPagina>
      <AoVivo />
      <Aviso className="mt-6">
        Demonstração: os roteiros simulam o que o motor de visão da AIP entrega ao terminal. Na loja, a contagem vem de uma câmera simples acima de cada terminal (e da câmera da balança, quando houver), e o registro vem da integração com o sistema do autoatendimento.
      </Aviso>
    </div>
  );
}
