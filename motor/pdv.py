"""Eventos do PDV (bip, cancelamento, desconto, gaveta, pagamento, peso).

O motor de irregularidades só conversa com `FontePDV.eventos()`. Hoje, nos
vídeos de simulação, a fonte é o cupom simulado do dados.json (mais um arquivo
opcional de transações simuladas). Para ligar o PDV/balança de verdade, basta
apontar PDV_EVENTOS_ARQUIVO (no .env) para o arquivo que a integração grava, no
mesmo formato de `EventoPDV`; nenhuma regra muda.

Formato de um evento (JSON, uma linha por evento no arquivo da integração):
  {"terminal": "Autoatendimento 3", "t": 12.4, "tipo": "bip", "produto": "Leite 1 L", "qtd": 1, "preco": 5.49}
  tipo: bip | cancelamento | desconto | gaveta | pagamento | peso
  peso: {"tipo": "peso", "t": .., "produto": .., "esperado_kg": 1.0, "medido_kg": 1.3}
  t: segundos no relógio do vídeo da câmera (a integração converte do horário).
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from pathlib import Path

TIPOS = ("bip", "cancelamento", "desconto", "gaveta", "pagamento", "peso")


@dataclass
class EventoPDV:
    t: float
    tipo: str
    produto: str = ""
    qtd: float = 1.0
    preco: float = 0.0
    extra: dict = field(default_factory=dict)


class FontePDV:
    nome = "?"

    def eventos(self) -> list[EventoPDV]:
        raise NotImplementedError


class PDVSimulado(FontePDV):
    """Cupom simulado do dados.json + transacoes.json opcional na pasta da compra."""

    nome = "simulado (cupom do vídeo de simulação)"

    def __init__(self, dados: dict, pasta: Path):
        self.dados, self.pasta = dados, pasta

    def eventos(self) -> list[EventoPDV]:
        ev = [EventoPDV(float(l["t"]), "bip", l["produto"], float(l.get("qtd", 1)), float(l.get("preco", 0))) for l in self.dados.get("cupom", [])]
        pag = self.dados.get("compra", {}).get("pagamento_t")
        if pag is not None:
            ev.append(EventoPDV(float(pag), "pagamento"))
        extra = self.pasta / "transacoes.json"
        if extra.exists():
            for e in json.loads(extra.read_text()):
                ev.append(_de_dict(e))
        return sorted(ev, key=lambda e: e.t)


class PDVIntegrado(FontePDV):
    """Arquivo JSON-lines gravado pela integração com o PDV/balança (caminho no .env)."""

    nome = "integração do PDV"

    def __init__(self, arquivo: Path, terminal: str):
        self.arquivo, self.terminal = arquivo, terminal

    def eventos(self) -> list[EventoPDV]:
        ev = []
        for linha in self.arquivo.read_text(encoding="utf-8").splitlines():
            if linha.strip():
                e = json.loads(linha)
                if e.get("terminal") in (None, self.terminal):
                    ev.append(_de_dict(e))
        return sorted(ev, key=lambda e: e.t)


def _de_dict(e: dict) -> EventoPDV:
    if e.get("tipo") not in TIPOS:
        raise ValueError(f"evento do PDV com tipo desconhecido: {e.get('tipo')}")
    base = {"t", "tipo", "produto", "qtd", "preco", "terminal"}
    return EventoPDV(float(e["t"]), e["tipo"], e.get("produto", ""), float(e.get("qtd", 1)), float(e.get("preco", 0)), {k: v for k, v in e.items() if k not in base})


def fonte_para(dados: dict, pasta: Path) -> FontePDV:
    arq = os.environ.get("PDV_EVENTOS_ARQUIVO")
    if arq and Path(arq).exists():
        return PDVIntegrado(Path(arq), dados.get("compra", {}).get("terminal", ""))
    return PDVSimulado(dados, pasta)
