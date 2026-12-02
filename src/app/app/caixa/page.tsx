import { abrirCaixa, fecharCaixa, movimentarCaixa } from "@/app/actions/operacao";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { FORMAS } from "@/lib/rotulos";
import { exigirRestaurante } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function Caixa() {
  const { restauranteId } = await exigirRestaurante();
  const caixa = await db.caixa.findFirst({
    where: { restauranteId, fechadoEm: null },
    include: { pagamentos: true, movimentos: true, usuario: true },
  });

  if (!caixa) {
    const ultimos = await db.caixa.findMany({
      where: { restauranteId, fechadoEm: { not: null } },
      orderBy: { abertoEm: "desc" },
      take: 5,
    });
    return (
      <div className="max-w-xl space-y-6">
        <h1 className="text-2xl font-bold">Caixa</h1>
        <form action={abrirCaixa} className="cartao space-y-3">
          <h2 className="font-semibold">Abrir caixa</h2>
          <input name="valor" placeholder="Troco inicial (ex.: 100,00)" className="campo" inputMode="decimal" />
          <button className="botao">Abrir caixa</button>
        </form>
        {ultimos.length > 0 && (
          <div className="cartao text-sm">
            <h2 className="mb-2 font-semibold">Últimos fechamentos</h2>
            {ultimos.map((c) => (
              <p key={c.id} className="flex justify-between">
                <span>{c.abertoEm.toLocaleDateString("pt-BR")}</span>
                <span>{reais(c.valorFechamentoCentavos ?? 0)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    );
  }

  const porForma = FORMAS.map(([forma, rotulo]) => ({
    rotulo,
    valor: caixa.pagamentos.filter((p) => p.forma === forma).reduce((s, p) => s + p.valorCentavos, 0),
  }));
  const dinheiro = porForma.find((f) => f.rotulo === "Dinheiro")!.valor;
  const somaMov = (t: string) => caixa.movimentos.filter((m) => m.tipo === t).reduce((s, m) => s + m.valorCentavos, 0);
  const sangrias = somaMov("SANGRIA");
  const suprimentos = somaMov("SUPRIMENTO");
  const esperadoGaveta = caixa.valorAberturaCentavos + dinheiro + suprimentos - sangrias;
  const totalVendas = porForma.reduce((s, f) => s + f.valor, 0);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Caixa aberto</h1>
      <p className="text-sm text-stone-500">
        Aberto por {caixa.usuario.nome} em {caixa.abertoEm.toLocaleString("pt-BR")} com {reais(caixa.valorAberturaCentavos)}.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="cartao text-sm">
          <h2 className="mb-2 font-semibold">Recebido por forma</h2>
          {porForma.map((f) => (
            <p key={f.rotulo} className="flex justify-between"><span>{f.rotulo}</span><span>{reais(f.valor)}</span></p>
          ))}
          <p className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total</span><span>{reais(totalVendas)}</span></p>
        </div>
        <div className="cartao text-sm">
          <h2 className="mb-2 font-semibold">Gaveta (dinheiro)</h2>
          <p className="flex justify-between"><span>Abertura</span><span>{reais(caixa.valorAberturaCentavos)}</span></p>
          <p className="flex justify-between"><span>Vendas em dinheiro</span><span>{reais(dinheiro)}</span></p>
          <p className="flex justify-between"><span>Suprimentos</span><span>{reais(suprimentos)}</span></p>
          <p className="flex justify-between"><span>Sangrias</span><span>- {reais(sangrias)}</span></p>
          <p className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Esperado</span><span>{reais(esperadoGaveta)}</span></p>
        </div>
      </div>

      <form action={movimentarCaixa} className="cartao flex flex-wrap items-end gap-3">
        <select name="tipo" className="campo w-40">
          <option value="SANGRIA">Sangria</option>
          <option value="SUPRIMENTO">Suprimento</option>
        </select>
        <input name="valor" placeholder="Valor" className="campo w-32" required inputMode="decimal" />
        <input name="motivo" placeholder="Motivo" className="campo flex-1" />
        <button className="botao-sec">Registrar</button>
      </form>

      <form action={fecharCaixa} className="cartao flex flex-wrap items-end gap-3">
        <label className="flex-1 text-sm">
          <span className="mb-1 block font-medium">Valor contado na gaveta</span>
          <input name="valor" placeholder={reais(esperadoGaveta)} className="campo" required inputMode="decimal" />
        </label>
        <button className="botao">Fechar caixa</button>
      </form>
    </div>
  );
}
