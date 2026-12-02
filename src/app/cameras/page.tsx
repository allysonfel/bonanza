import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Badge } from '@/components/ui/Badge';
import { Secao, TituloPagina } from '@/components/bonanza/Comum';
import { Mosaico, type CameraLoja } from './Mosaico';

export const dynamic = 'force-dynamic';

type CamerasDados = {
  loja: string;
  aviso: string;
  cameras: CameraLoja[];
};

async function lerCameras(): Promise<CamerasDados> {
  const raw = await readFile(path.join(process.cwd(), 'public', 'cameras', 'cameras.json'), 'utf8');
  return JSON.parse(raw) as CamerasDados;
}

export default async function CamerasPage() {
  const dados = await lerCameras();

  return (
    <div className="space-y-6">
      <TituloPagina titulo="Câmeras da loja" descricao={dados.aviso}>
        <Badge variant="primary">{dados.loja}</Badge>
      </TituloPagina>

      <Mosaico cameras={dados.cameras} />

      <Secao titulo="Créditos dos vídeos" descricao="Origem e licença de cada gravação exibida nesta central de demonstração.">
        <ul className="space-y-1.5 text-xs text-on-surface-variant">
          {dados.cameras.map((cam) => (
            <li key={cam.id} className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-semibold text-on-surface">{cam.nome}:</span>
              <span>{cam.fonte}</span>
              <span>· {cam.licenca} ·</span>
              <a
                href={cam.url}
                target="_blank"
                rel="noreferrer"
                className="break-all text-primary hover:underline"
              >
                {cam.url}
              </a>
            </li>
          ))}
        </ul>
      </Secao>
    </div>
  );
}
