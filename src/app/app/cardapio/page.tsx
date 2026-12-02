import { alternarProduto, criarCategoria, criarProduto } from "@/app/actions/cardapio";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";

export default async function Cardapio() {
  const { restauranteId } = await exigirRestaurante();
  const categorias = await db.categoria.findMany({
    where: { restauranteId },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
  });
  const produtos = await db.produto.findMany({
    where: { restauranteId },
    include: { categoria: true },
    orderBy: { nome: "asc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Cardápio</h1>

      <div className="grid gap-4 lg:grid-cols-3">
        <form action={criarCategoria} className="cartao space-y-3">
          <h2 className="font-semibold">Nova categoria</h2>
          <input name="nome" placeholder="Ex.: Bebidas" className="campo" required />
          <button className="botao">Adicionar</button>
        </form>

        <form action={criarProduto} className="cartao space-y-3 lg:col-span-2">
          <h2 className="font-semibold">Novo produto</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input name="nome" placeholder="Nome" className="campo sm:col-span-2" required />
            <input name="preco" placeholder="Preço (ex.: 29,90)" className="campo" required inputMode="decimal" />
            <select name="categoriaId" className="campo">
              <option value="">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
            <input name="descricao" placeholder="Descrição (opcional)" className="campo sm:col-span-2" />
          </div>
          <button className="botao">Adicionar produto</button>
        </form>
      </div>

      <div className="cartao overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-stone-500">
            <tr>
              <th className="px-4 py-2">Produto</th>
              <th className="px-4 py-2">Categoria</th>
              <th className="px-4 py-2 text-right">Preço</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {produtos.map((p) => (
              <tr key={p.id} className={`border-t border-stone-100 ${p.ativo ? "" : "text-stone-400"}`}>
                <td className="px-4 py-2">{p.nome}</td>
                <td className="px-4 py-2">{p.categoria?.nome ?? "-"}</td>
                <td className="px-4 py-2 text-right">{reais(p.precoCentavos)}</td>
                <td className="px-4 py-2 text-right">
                  <form action={alternarProduto}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="text-xs underline">{p.ativo ? "Desativar" : "Ativar"}</button>
                  </form>
                </td>
              </tr>
            ))}
            {produtos.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-stone-500">Nenhum produto cadastrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
