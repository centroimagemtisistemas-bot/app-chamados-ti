WhatsHelp — Sistema de Chamados da TI
Sistema de chamados da TI do Centro de Referência em Imagem (Viçosa-MG e
Ponte Nova-MG), com cara de WhatsApp: o funcionário abre o chamado
conversando, e a TI atende pela fila, com Ficha TI, agendamento, prazos
(SLA), Painel TV e cadastros.
Demonstração frontend. Não há login real, backend nem banco de dados:
os chamados ficam no localStorage do navegador
(whatshelp_tickets_v1) e a sessão do login é só visual — qualquer
e-mail e senha entram. Antes do uso real pelos ~80 funcionários é
preciso autenticação e backend.
O que tem
Visão do usuário — abrir chamado por conversa (texto, áudio, foto e
  vídeo), acompanhar situação, responder a TI e ver a solução aplicada.
Área da TI (/ti) — Dashboard com ordenação por vencimento do prazo,
  fila de chamados, Ficha TI (tempos de atendimento, pausa, agendamento,
  transferência, cancelamento com motivo, finalização com solução),
  filtro de não lidos, abertura de chamado em nome de outra pessoa
  (selo "Via TI") e botão voltar ao topo.
Agenda — calendário mensal dos serviços agendados, com filtro por
  participante da TI.
Painel TV — tema escuro de alto contraste para televisão: relógio ao
  vivo, KPIs, chamados mais urgentes, distribuição por unidade/categoria,
  carga da equipe e serviços agendados para hoje.
Cadastros — Usuários, Situação, Prioridade, Categoria, Unidade,
  Setor, Equipamento e Prazos (SLA por prioridade+categoria, por
  prioridade ou manual em horas/data). Inclui o botão **"Carregar dados
  de demonstração"**, que carrega os 32 chamados de exemplo
  (substituindo a lista atual, com confirmação).
Login — tela animada; a sessão dura 12 horas e o cabeçalho mostra
  quem está logado ("Olá, {nome}").
Como rodar
Pré-requisitos: Node.js 20+ e npm.
npm install
npm run dev        # http://localhost:5173/app-chamados-ti/
npm run lint       # ESLint (o build também roda o lint)
npm run build      # lint + tsc + vite build
O deploy é automático para o GitHub Pages a cada push na main
(.github/workflows/deploy.yml): lint, build e publicação.
Estrutura
src/
  App.tsx                 # visão do usuário, criação de chamados, sessão
  components/
    TiWorkspace.tsx       # área da TI (fila, Ficha TI, abas)
    TiDashboard.tsx       # dashboard da TI
    TiTvDashboard.tsx     # Painel TV
    TiAgenda.tsx          # aba Agenda
    LoginScreen.tsx       # tela de login
    cadastros/            # aba Cadastros e seus formulários
  utils/
    prazos.ts             # SLA, vencimento, tempo líquido, barra de prazo
    tickets.ts            # gerador único de código (#NNNN) e de IDs
    cadastrosStore.ts     # persistência e valores iniciais dos cadastros
    sessao.ts             # sessão do login (12 h)
  types/                  # Ticket, Cadastros, Sessao
  mocks/mockTickets.ts    # 32 chamados de demonstração
Plano de melhoria
O documento PLANO-melhoria-whatshelp.md (na pasta do projeto, fora do
repositório) registra a auditoria completa de 11/12/2026 e o roadmap em
4 fases. A Fase 1 — Correções (P0-1 a P0-6, C8, C9 e U6) já foi
aplicada; as Fases 2 a 4 (refatoração, UX e preparo para backend) ficam
para depois, uma de cada vez.