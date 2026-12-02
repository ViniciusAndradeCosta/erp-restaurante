# Comanda ERP

ERP SaaS multi-tenant para restaurantes, vendido por assinatura mensal.

## O que já tem (v0.1)

- **Site público** com planos e cadastro com 14 dias de teste grátis.
- **Login** com sessão segura (cookie httpOnly assinado) e papéis: dono, gerente, caixa, garçom, cozinha.
- **Multi-tenant:** cada restaurante só enxerga os próprios dados (`restauranteId` em todas as consultas, via `exigirRestaurante()`).
- **Bloqueio automático** quando o teste acaba ou a assinatura fica inadimplente.
- **Cardápio:** categorias e produtos, com ativar/desativar.
- **Pedidos:** mesa, balcão e delivery; itens com observação; fluxo aberto → em preparo → pronto → entregue.
- **Caixa:** abertura, recebimento por Pix/dinheiro/cartão/VR (inclusive pagamento dividido), sangria, suprimento e fechamento com valor esperado na gaveta.
- **Estoque:** baixa automática de insumos pela ficha técnica quando o pedido é pago (cadastro de insumos na próxima versão).
- **Painel do dia:** faturamento, pedidos pagos, ticket médio e mais vendidos.
- **Administração do SaaS** (`/admin`): receita mensal (MRR), assinantes ativos, em teste e inadimplentes.

## Rodando localmente

Requisitos: Node 20+ e PostgreSQL.

```bash
cp .env.example .env        # ajuste DATABASE_URL e AUTH_SECRET
npm install
npm run db:migrate          # cria as tabelas
npm run db:seed             # cria os planos e o usuário superadmin
npm run dev
```

Superadmin padrão: `admin@erp.local` / `admin12345` (defina `SUPERADMIN_EMAIL` e `SUPERADMIN_SENHA` antes do seed em produção).

## Stack

Next.js 15 (App Router, Server Actions) · TypeScript · Tailwind · Prisma · PostgreSQL.

## Próximos passos

1. Cobrança recorrente automática (Asaas: Pix, boleto e cartão) com webhook atualizando a assinatura.
2. Cadastro de insumos, ficha técnica e alerta de estoque mínimo.
3. Gestão de usuários da equipe e tela da cozinha (KDS).
4. Relatórios por período e contas a pagar.
5. Emissão de NFC-e (Focus NFe ou PlugNotas) e integração com iFood.
