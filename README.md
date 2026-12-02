# Comanda ERP

ERP SaaS multi-tenant para restaurantes, vendido por assinatura mensal.

## O que tem (v0.2)

**Entrada e conversão**
- **Login split-screen** com validação em tempo real, "Lembrar-me" (30 dias) e recuperação de senha por link de uso único (expira em 1h).
- **Modo Demonstração em 1 clique:** cria um restaurante isolado com ~60 dias de vendas, estoque, clientes e contas. Demos são apagadas após 24h e não entram nas métricas do SaaS.
- **Cadastro** com 14 dias de teste grátis no plano Premium (tudo liberado), medidor de força de senha e site público com a comparação dos planos.

**Planos**

| | Essencial | Profissional (destaque) | Premium |
|---|---|---|---|
| Preço | R$ 99/mês | R$ 199/mês | R$ 399/mês |
| Usuários | até 3 | até 10 | até 30 |
| Pedidos, caixa, cardápio, clientes, estoque com alerta de mínimo e alertas no painel | ✓ | ✓ | ✓ |
| Ficha técnica com baixa automática no estoque | | ✓ | ✓ |
| Financeiro (contas a pagar/receber e fluxo de caixa) | | ✓ | ✓ |
| Lucro por prato e alertas no celular + resumo diário por e-mail (em breve) | | ✓ | ✓ |
| Sugestão de preço e resumo/alertas no WhatsApp (em breve) | | | ✓ |
| Suporte | e-mail | chat | prioritário + implantação |

Fora do plano, o módulo continua visível com cadeado e mostra um convite de upgrade (menu, painel, Financeiro e aba de ficha técnica); as Server Actions também recusam. A demonstração usa o Premium.

**Operação**
- **Painel executivo:** faturamento do mês e do dia com variação, ticket médio, pedidos em andamento, faturamento diário (30 dias), fluxo de caixa projetado, contas do dia com baixa em 1 clique, estoque crítico, mais vendidos e ações rápidas.
- **Insights proativos:** contas vencidas/vencendo, "giro alto + estoque baixo", insumos abaixo do mínimo, pedidos atrasados, queda de ticket, produtos em alta, caixa esquecido aberto.
- **Checklist de primeiros passos**, derivado dos próprios dados.
- **Pedidos:** quadro por etapa (kanban) ou lista, filtros por origem, busca, tempo de espera com alerta de atraso, comanda com seleção rápida de produtos, observações, pagamento dividido (÷2, ÷3, ÷4), troco e "Desfazer".
- **Caixa:** abertura, sangria/suprimento, recebido por forma de pagamento, fechamento com diferença (sobra/falta) e histórico conferido.

**Gestão**
- **Cardápio:** produtos em gaveta lateral, categorias, ativar/desativar, vendas em 30 dias e **ficha técnica** editável.
- **Estoque:** insumos, entrada e ajuste de inventário, cobertura em dias pelo consumo real e alertas de mínimo.
- **Clientes:** cadastro, segmentos (recorrentes, novos, inativos), pedidos e total gasto por cliente.
- **Financeiro:** contas a pagar e a receber, repetição mensal, baixa/estorno e projeção de saldo para 30 dias.
- **Configurações:** dados da empresa (CNPJ validado), equipe com limite do plano, assinatura com a comparação dos planos, tema e atalhos.
- **Administração do SaaS** (`/admin`): MRR, ativos, em teste, inadimplentes e demonstrações.

**Experiência**
- Command Palette (`Ctrl/Cmd + K`), atalhos `P` (novo pedido), `L` (novo lançamento), `/` (busca) e `Ctrl/Cmd + B` (menu).
- Modo claro/escuro, sidebar recolhível com indicadores, skeletons de carregamento, toasts em todas as ações, telas de erro e 404.

## Arquitetura

```
src/
  app/            rotas finas (páginas, layouts, loading/error)
  modules/<dominio>/
    actions.ts    Server Actions: validam com zod e devolvem Resultado { ok, mensagem | erro, campos }
    queries.ts    leituras server-only, sempre filtradas por restauranteId
    regras.ts     regras puras (status, cobertura de estoque, projeção de fluxo)
    components/   interface do domínio
  components/ui/       design system (botões, campos, badges, cards, modais, gavetas, KPIs, tabelas)
  components/layout/   shell: sidebar, header, command palette, ações rápidas globais
  components/charts/   gráficos SVG/CSS acessíveis (tooltip, teclado e visão de tabela)
  lib/                 db, sessão, tenant, datas no fuso, formatação, e-mail
```

Domínios: `auth`, `dashboard`, `vendas`, `financeiro`, `cardapio`, `estoque`, `clientes`, `configuracoes`, `planos`, `admin` e `busca`.

**Regras importantes**
- Multi-tenant: use sempre o `restauranteId` devolvido por `exigirRestaurante()`.
- Planos: cada plano guarda em `Plano.recursos` os códigos que libera (catálogo e selo "em breve" em `src/modules/planos/recursos.ts`). Telas consultam `temRecurso(s.plano.recursos, …)` e mostram `ConviteUpgrade`; Server Actions de recurso pago usam `exigirRecurso()`. Ao lançar um recurso "em breve", tire o `emBreve` do catálogo.
- Datas são calculadas no fuso `America/Sao_Paulo` (configurável em `NEXT_PUBLIC_FUSO_HORARIO`), então "hoje" não muda às 21h num servidor em UTC.
- O tema fica em `src/app/globals.css`: tokens semânticos claro/escuro, com índigo como cor primária.

## Rodando localmente

Requisitos: Node 20.9+ (mínimo do Next.js 16) e PostgreSQL.

```bash
cp .env.example .env        # ajuste DATABASE_URL e AUTH_SECRET
npm install
npm run db:migrate          # cria/atualiza as tabelas (a migração recursos_dos_planos também converte o antigo plano Rede em Premium)
npm run db:seed             # cria os planos e o usuário superadmin
npm run dev
```

Superadmin padrão: `admin@erp.local` / `admin12345` (defina `SUPERADMIN_EMAIL` e `SUPERADMIN_SENHA` antes do seed em produção).

Variáveis opcionais: `APP_URL` (base dos links de e-mail) e `NEXT_PUBLIC_FUSO_HORARIO`.

## Antes de publicar

- **Conteúdo de marketing ilustrativo:** os números e o depoimento em `src/modules/auth/vitrine.ts` são exemplos de layout. Substitua por dados reais.
- **E-mail:** `src/lib/email.ts` ainda só imprime no terminal. Conecte um provedor (Resend, SES, SMTP) para a recuperação de senha funcionar em produção.

## Stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · Prisma · PostgreSQL · Radix UI · cmdk · Sonner · next-themes · Lucide.

## Próximos passos

1. Cobrança recorrente automática (Asaas: Pix, boleto e cartão) com webhook atualizando a assinatura.
2. Tela da cozinha (KDS) e impressão de comandas.
3. Histórico de movimentações de estoque e relatórios por período.
4. Emissão de NFC-e (Focus NFe ou PlugNotas) e integração com iFood.
