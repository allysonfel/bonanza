"""Testes das regras de irregularidade com eventos sintéticos do PDV.

Rodar: python motor/testes_regras.py   (sai com erro se alguma regra falhar)
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from pdv import EventoPDV  # noqa: E402
import produtos as P  # noqa: E402

CFG = P.regras("teste")
falhas = []


def confere(nome, cond):
    print(("ok   " if cond else "FALHA") + " " + nome)
    if not cond:
        falhas.append(nome)


def codigos(evs, presente=lambda t: True):
    return [r["codigo"] for r in P.regras_pdv(evs, CFG, presente)]


# cancelamentos: 3 seguidos em 60 s é suspeito; 2 não é
bip = [EventoPDV(1, "bip", "Leite 1 L")]
confere("3 cancelamentos em 60 s", "CANCELAMENTO_SUSPEITO" in codigos(bip + [EventoPDV(t, "cancelamento", "X") for t in (10, 20, 30)]))
confere("2 cancelamentos não", "CANCELAMENTO_SUSPEITO" not in codigos(bip + [EventoPDV(t, "cancelamento", "X") for t in (10, 20)]))
confere("cancelamentos espaçados não", "CANCELAMENTO_SUSPEITO" not in codigos(bip + [EventoPDV(t, "cancelamento", "X") for t in (10, 100, 200)]))
confere("cancelamento sem cliente", "CANCELAMENTO_SUSPEITO" in codigos(bip + [EventoPDV(50, "cancelamento", "X")], presente=lambda t: False))
# descontos
confere("3 descontos seguidos", "DESCONTO_SUSPEITO" in codigos(bip + [EventoPDV(t, "desconto", "X") for t in (5, 6, 7)]))
confere("desconto sem cliente", "DESCONTO_SUSPEITO" in codigos(bip + [EventoPDV(9, "desconto", "X")], presente=lambda t: False))
# gaveta
confere("gaveta logo após pagamento não", "GAVETA_SEM_VENDA" not in codigos([EventoPDV(10, "bip", "A"), EventoPDV(20, "pagamento"), EventoPDV(22, "gaveta")]))
confere("gaveta sem venda", "GAVETA_SEM_VENDA" in codigos([EventoPDV(10, "bip", "A"), EventoPDV(20, "pagamento"), EventoPDV(400, "gaveta")]))
# peso
confere("peso 30% acima", "PESO_DIVERGENTE" in codigos([EventoPDV(5, "peso", "Arroz 1 kg", extra={"esperado_kg": 1.0, "medido_kg": 1.3})]))
confere("peso 5% acima não", "PESO_DIVERGENTE" not in codigos([EventoPDV(5, "peso", "Arroz 1 kg", extra={"esperado_kg": 1.0, "medido_kg": 1.05})]))

# casamento passagem x bip com tolerância
ps = [{"ini": 5.1, "fim": 5.8, "itens": 1}, {"ini": 7.4, "fim": 8.4, "itens": 1}]
P.casar_bips(ps, [EventoPDV(7.8, "bip", "Desodorante")], 2.0)
confere("bip vai para a passagem certa (não para a vizinha)", not ps[0]["bips"] and len(ps[1]["bips"]) == 1)
ps = [{"ini": 5.0, "fim": 5.5, "itens": 1}]
P.casar_bips(ps, [EventoPDV(7.2, "bip", "A")], 2.0)
confere("bip dentro da tolerância (1,7 s depois)", len(ps[0]["bips"]) == 1)
ps = [{"ini": 5.0, "fim": 5.5, "itens": 1}]
P.casar_bips(ps, [EventoPDV(8.0, "bip", "A")], 2.0)
confere("bip fora da tolerância (2,5 s depois)", not ps[0]["bips"])
ps = [{"ini": 16.0, "fim": 16.4, "itens": 2}]
P.casar_bips(ps, [EventoPDV(16.5, "bip", "Milho")], 2.0)
confere("2 itens, 1 bip", len(ps[0]["bips"]) == 1 and ps[0]["itens"] == 2)

print(f"\n{len(falhas)} falha(s)" if falhas else "\ntodas as regras ok")
sys.exit(1 if falhas else 0)
