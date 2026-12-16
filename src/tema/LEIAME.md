# Tema AIP (padrão da central FUNDAC)

Um tema só para painel, login e app do fiscal. Para um cliente novo, troque apenas a marca.

| Arquivo | O que tem |
|---|---|
| `marca.ts` | Nome do cliente, unidade, logos (fundo claro e escuro) e cor de destaque. **É o único arquivo que muda por cliente.** |
| `tokens.css` | Cores (escuro e claro), fontes, tamanhos, pesos, espaçamentos, raios, sombras e a barra lateral. Valores iguais aos de `central.css` da FUNDAC. |
| `pecas.css` | Peças prontas com prefixo `.aip-`: marca, botão, filtros, segmento, situação, caixa, indicador, tabela, fila de alertas, modal, campo e tela de login. |
| `../components/tema/Marca.tsx` | Logos AIP \| cliente (troca sozinha entre claro e escuro). |
| `../components/tema/TelaEntrar.tsx` | Login no formato da FUNDAC, com a troca de senha do primeiro acesso. `movel` deixa campos e botão no tamanho do dedo. |

## Cliente novo

1. Coloque as logos em `public/clientes/` (PNG com fundo transparente: uma para fundo claro e outra para fundo escuro).
2. Edite `marca.ts`: `cliente`, `unidade`, `nomeCompleto`, `logo` e, se quiser, `destaque` (`escuro` = cor viva; `claro` = versão mais escura, legível sobre branco).
3. Pronto. O painel (`globals.css` liga os nomes do Tailwind aos tokens), o menu (`app/tema.css`) e o app do fiscal (`CelularFiscal.module.css`) já leem os tokens.

## Regras do padrão

- Base grafite, cantos de 2 px (no máximo 4 px), linhas finas em vez de sombra.
- Títulos e números em peso 600 (nunca 700). Rótulos em 10–11 px, caixa alta, letras espaçadas.
- Destaque só no que está ativo ou é ação principal; vermelho só para o que é crítico.
- Sem gradiente, brilho, pílula, desfoque ou animação de página. Sombra só em camada flutuante (popover, janela).
- No celular: botões com pelo menos 48 px de altura e campos com fonte de 16 px.

## Senha do primeiro acesso

Em `BONANZA_USUARIOS`, um usuário com `"trocar": true` precisa criar uma senha nova antes de entrar.
O hash da senha nova fica no arquivo de `BONANZA_SENHAS_ARQUIVO` (em produção, num volume persistente),
nunca no Git. Ver `src/lib/senhas.ts`.
