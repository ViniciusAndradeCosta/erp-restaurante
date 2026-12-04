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
| Pedidos, comandas por mesa, caixa, cardápio, clientes, estoque com alerta de mínimo e alertas no painel | ✓ | ✓ | ✓ |
| Ficha técnica com baixa automática no estoque | | ✓ | ✓ |
| Financeiro (contas a pagar/receber e fluxo de caixa) | | ✓ | ✓ |
| Lucro por prato (custo, CMV e margem) | | ✓ | ✓ |
| Alertas no celular e resumo diário por e-mail | | ✓ | ✓ |
| Alerta de margem com sugestão de preço (aplicada em 1 clique) | | | ✓ |
| Resumo diário e alertas no WhatsApp | | | ✓ |
| Suporte | e-mail | chat | prioritário + implantação |

Fora do plano, o módulo continua visível com cadeado e mostra um convite de upgrade (menu, painel, Financeiro e aba de ficha técnica); as Server Actions também recusam. A demonstração usa o Premium.

**Operação**
- **Painel executivo:** faturamento do mês e do dia com variação, ticket médio, pedidos em andamento, faturamento diário (30 dias), fluxo de caixa projetado, contas do dia com baixa em 1 clique, estoque crítico, mais vendidos e ações rápidas.
- **Insights proativos:** contas vencidas/vencendo, "giro alto + estoque baixo", insumos abaixo do mínimo, pedidos atrasados, queda de ticket, produtos em alta, caixa esquecido aberto.
- **Checklist de primeiros passos**, derivado dos próprios dados.
- **Cardápio digital e delivery** (todos os planos): página pública `/menu/[slug]` com categorias, busca, "mais pedido", esgotados, sacola que sobrevive a recarregar a página e checkout enxuto (nome, WhatsApp, bairro, endereço, pagamento e troco). Preços, disponibilidade e taxa sempre vêm do servidor; o envio é idempotente (clique duplo não duplica) e há limite de pedidos por telefone. Configure em Configurações › Cardápio digital: endereço do link, pedido mínimo, tempo de preparo e bairros com taxa e tempo de entrega.
- **Pedidos:** quadro por etapa (kanban) com **arrastar e soltar** (mouse, toque e teclado), mudança otimista com "Desfazer" e volta automática em caso de erro, faixa para cancelar com confirmação e atalhos no cartão (aceitar, voltar etapa, mover, copiar endereço/telefone, imprimir). O quadro se atualiza sozinho a cada 5 s, sem piscar e sem perder filtros, e avisa pedido online novo com **som** (Som/Mudo e teste), notificação e contador no título da aba. Métricas no topo (aguardando aceite, atrasados, tempo médio, fechado hoje), **meta de tempo por etapa** (SLA) e pausa dos pedidos online em 1 clique. Também: lista, filtros por origem, busca, comanda com seleção rápida de produtos, observações, pagamento dividido (÷2, ÷3, ÷4), troco e "Desfazer".
- **Impressão em 80 mm:** conta do cliente (`/impressao/conta/[id]`), via da cozinha sem preços (`/impressao/cozinha/[id]`) e via do entregador com valor a cobrar e troco a levar (`/impressao/entrega/[id]`).
- **Mesas:** mapa por área (livres, ocupadas, pediram a conta), abrir comanda em 1 toque, pessoas por mesa, taxa de serviço opcional, transferir ou juntar mesas, divisão por pessoa e conta impressa em 80 mm (`/impressao/conta/[id]`). Mesas são criadas em lote e editadas em "Gerenciar mesas".
- **Caixa:** abertura, sangria/suprimento, recebido por forma de pagamento, fechamento com diferença (sobra/falta) e histórico conferido.

**Gestão**
- **Cardápio:** produtos em gaveta lateral, categorias, ativar/desativar, **esgotado hoje** em 1 clique (o caixa também pode; some do pedido online), vendas em 30 dias e **ficha técnica** editável.
- **Lucro por prato:** com o custo dos insumos (informado no cadastro ou calculado pelo custo médio das entradas), cada prato mostra custo, CMV e lucro por unidade; o painel mostra o lucro dos últimos 30 dias. Pratos acima da meta de CMV (Configurações › Restaurante) ganham preço sugerido, arredondado no ",90".
- **Estoque:** insumos, entrada e ajuste de inventário, cobertura em dias pelo consumo real e alertas de mínimo.
- **Clientes:** cadastro, segmentos (recorrentes, novos, inativos), pedidos e total gasto por cliente.
- **Financeiro:** contas a pagar e a receber, repetição mensal, baixa/estorno e projeção de saldo para 30 dias.
- **Notificações:** resumo diário (e-mail, celular, WhatsApp) e alertas na hora (estoque, pedido atrasado, contas, caixa aberto, margem), configurados em Configurações › Notificações, com prévia e envio de teste.
- **Configurações:** dados da empresa (CNPJ validado), taxa de serviço e meta de CMV, equipe com limite do plano, assinatura com a comparação dos planos, tema e atalhos.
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

Domínios: `auth`, `dashboard`, `vendas`, `delivery`, `mesas`, `financeiro`, `cardapio`, `estoque`, `clientes`, `configuracoes`, `notificacoes`, `planos`, `admin` e `busca`.

**Regras importantes**
- Multi-tenant: use sempre o `restauranteId` devolvido por `exigirRestaurante()`.
- Planos: cada plano guarda em `Plano.recursos` os códigos que libera (catálogo em `src/modules/planos/recursos.ts`, que ainda aceita o selo `emBreve` para recursos futuros). Telas consultam `temRecurso(s.plano.recursos, …)` e mostram `ConviteUpgrade`; Server Actions de recurso pago usam `exigirRecurso()`.
- Datas são calculadas no fuso `America/Sao_Paulo` (configurável em `NEXT_PUBLIC_FUSO_HORARIO`), então "hoje" não muda às 21h num servidor em UTC.
- O tema fica em `src/app/globals.css`: tokens semânticos claro/escuro, com índigo como cor primária. As animações (`--animate-*`) respeitam `prefers-reduced-motion`.
- Tempo real do quadro: `GET /api/pedidos/pulso` devolve só uma assinatura do que está em andamento; o painel (`PulsoPedidos`, no shell) consulta a cada 5 s e chama `router.refresh()` quando ela muda. Para trocar por SSE/WebSocket no futuro, basta substituir esse componente.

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

Variáveis opcionais: `APP_URL` (base dos links de e-mail) e `NEXT_PUBLIC_FUSO_HORARIO`. As das notificações estão abaixo.

## Antes de publicar

- **Conteúdo de marketing ilustrativo:** os números e o depoimento em `src/modules/auth/vitrine.ts` são exemplos de layout. Substitua por dados reais.
- **Notificações:** o código está pronto; cada canal só envia de verdade depois que o serviço é ligado. Sem as variáveis, a mensagem aparece no terminal (útil em desenvolvimento).

## Notificações: como ligar

O agendador é a rota `GET /api/cron/notificacoes`, chamada a cada 15 minutos com `Authorization: Bearer $CRON_SECRET` (na Vercel, o `vercel.json` já agenda; em outro servidor, use um cron: `curl -H "Authorization: Bearer $CRON_SECRET" https://app.seudominio.com.br/api/cron/notificacoes`). Cada aviso sai uma vez por canal (tabela `NotificacaoEnviada`); demonstrações e assinaturas vencidas ficam de fora. Em desenvolvimento a rota roda sem segredo e aceita `?restaurante=<id>`.

| Canal | Serviço | Variáveis |
|---|---|---|
| E-mail (resumo diário e recuperação de senha) | [Resend](https://resend.com) | `RESEND_API_KEY`, `EMAIL_REMETENTE` (domínio verificado) |
| Celular (Web Push, sem custo por mensagem) | navegador do aparelho | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_ASSUNTO` (gere com `npx web-push generate-vapid-keys`) |
| WhatsApp (só Premium) | WhatsApp Cloud API (Meta) | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`; opcionais `WHATSAPP_TEMPLATE_RESUMO`, `WHATSAPP_TEMPLATE_ALERTA`, `WHATSAPP_IDIOMA`, `WHATSAPP_API_VERSAO` |

No WhatsApp, mensagens iniciadas pela empresa exigem templates aprovados no WhatsApp Manager (categoria Utilidade, idioma pt_BR):

- `resumo_diario`: `Resumo de {{2}} · {{1}}. Faturamento: {{3}}. {{4}}`
- `alerta`: `{{1}}: {{2}}. {{3}} Abrir: {{4}}`

No iPhone, os alertas no celular funcionam com o Comanda adicionado à Tela de Início (iOS 16.4+); o `manifest` e o `public/sw.js` já estão prontos.

## Stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · Prisma · PostgreSQL · Radix UI · cmdk · Sonner · next-themes · Lucide · dnd-kit (arrastar e soltar acessível no quadro de pedidos).

## Próximos passos

1. Cobrança recorrente automática (Asaas: Pix, boleto e cartão) com webhook atualizando a assinatura.
2. Tela da cozinha (KDS) e QR Code do cardápio digital para as mesas.
3. Histórico de movimentações de estoque e relatórios por período.
4. Emissão de NFC-e (Focus NFe ou PlugNotas) e integração com iFood.
