import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FolderKanban,
  Layers,
  RotateCcw,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { Ticket, TicketPriority, TicketStatus } from "../types/ticket";
import type { Cadastros } from "../types/cadastros";
import { PrazoProgressBar } from "./PrazoProgressBar";
import {
  calcularProgressoPrazo,
  resolverPrazo,
  tempoLiquidoMs,
} from "../utils/prazos";
import { formatDurationFromMs } from "../utils/ticketWorkflow";
import { parseMessageTimestamp } from "../utils/ticketMessages";
import { StatusCircle } from "./StatusCircle";

type DashboardTicket = Ticket & {
  collaborators?: string[];
  requesterName?: string;
  openedByTi?: boolean;
  openedByName?: string;
  sourceTicketCode?: string;
};

export interface DashboardRedirectFilter {
  status?: "todos" | "abertos" | TicketStatus;
  priority?: "todas" | TicketPriority;
  unit?: string;
  category?: string;
  assignedTo?: string;
}

interface TiDashboardProps {
  tickets: Ticket[];
  cadastros: Cadastros;
  onOpenTicket: (ticketId: string) => void;
  onNavigateWithFilter?: (filters: DashboardRedirectFilter) => void;
}

type PeriodFilter = "7d" | "30d" | "all";
type DashboardStatusFilter = "todos" | "abertos" | TicketStatus;

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const STATUS_META: {
  id: TicketStatus;
  label: string;
  barClass: string;
  badgeClass: string;
}[] = [
  {
    id: "aberto",
    label: "Aberto",
    barClass: "bg-sky-500",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  {
    id: "em_atendimento",
    label: "Em atendimento",
    barClass: "bg-amber-500",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    id: "aguardando_usuario",
    label: "Aguardando usuário",
    barClass: "bg-indigo-500",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  {
    id: "resolvido",
    label: "Resolvido",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    id: "cancelado",
    label: "Cancelado",
    barClass: "bg-rose-500",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
];

const PRIORITY_META: {
  id: TicketPriority;
  label: string;
  barClass: string;
  pillClass: string;
}[] = [
  {
    id: "alta",
    label: "Alta",
    barClass: "bg-rose-500",
    pillClass: "bg-rose-100 text-rose-800",
  },
  {
    id: "media",
    label: "Média",
    barClass: "bg-amber-500",
    pillClass: "bg-amber-100 text-amber-800",
  },
  {
    id: "baixa",
    label: "Baixa",
    barClass: "bg-slate-400",
    pillClass: "bg-slate-100 text-slate-700",
  },
];

function getTicketReferenceTimestamp(ticket: Ticket): number | null {
  const candidates = [ticket.openedAt, ticket.startedAt, ticket.resolvedAt];
  for (const raw of candidates) {
    if (!raw) continue;
    const ms = new Date(raw).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  const numericId = Number(ticket.id);
  if (!Number.isNaN(numericId) && numericId > 1_000_000_000_000) {
    return numericId;
  }
  return null;
}

// Ordenação estilo WhatsApp: a conversa com a mensagem mais recente fica
// no topo. A paginação continua existindo, mas as páginas passam a ser
// fatiadas a partir da lista já ordenada. Usa a última mensagem
// (sentAt/createdAt) e, como reserva, updatedAt e as datas do chamado.
function getTicketLastActivityMs(ticket: Ticket): number {
  const lastMessage = ticket.messages[ticket.messages.length - 1];
  const candidates = [
    lastMessage?.sentAt,
    lastMessage?.createdAt,
    ticket.updatedAt,
    ticket.openedAt,
    ticket.startedAt,
    ticket.resolvedAt,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const ms = new Date(parseMessageTimestamp(raw)).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return 0;
}

// Ordenação padrão da listagem: menor prazo de vencimento primeiro
// (o mais urgente no topo). Resolvidos, cancelados e chamados sem
// prazo vão para o fim, desempatados pela atividade mais recente.
// O vencimento é o de resolverPrazo (src/utils/prazos.ts), que já
// respeita agendamento (scheduledAt) e pausa — o mesmo usado pela
// barra de prazo, para a lista e a barra nunca divergirem.
function vencimentoMs(ticket: Ticket, cadastros: Cadastros): number {
  if (ticket.status === "resolvido" || ticket.status === "cancelado") {
    return Number.POSITIVE_INFINITY;
  }
  const prazo = resolverPrazo(ticket, cadastros);
  return prazo?.vencimento?.getTime() ?? Number.POSITIVE_INFINITY;
}

function sortTicketsByPrazo<T extends Ticket>(
  tickets: T[],
  cadastros: Cadastros,
): T[] {
  return [...tickets].sort((a, b) => {
    const diff = vencimentoMs(a, cadastros) - vencimentoMs(b, cadastros);
    if (diff !== 0) return diff;
    return getTicketLastActivityMs(b) - getTicketLastActivityMs(a);
  });
}

type SortKey =
  | "codigo"
  | "situacao"
  | "prioridade"
  | "unidade"
  | "responsavel"
  | "solicitante"
  | "prazo";

type SortDirection = "asc" | "desc";

const STATUS_ORDER: TicketStatus[] = [
  "aberto",
  "em_atendimento",
  "aguardando_usuario",
  "resolvido",
  "cancelado",
];

const PRIORITY_RANK: Record<TicketPriority, number> = {
  baixa: 1,
  media: 2,
  alta: 3,
};

function codigoNumero(ticket: Ticket): number {
  const match = ticket.code.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
}

interface ThOrdenavelProps {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey | null;
  direction: SortDirection;
  onSort: (key: SortKey) => void;
  className?: string;
}

function ThOrdenavel({
  label,
  sortKey,
  activeKey,
  direction,
  onSort,
  className,
}: ThOrdenavelProps) {
  const ativo = activeKey === sortKey;
  return (
    <th className={className}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-700"
        title={
          ativo
            ? direction === "asc"
              ? "Ordenado em ordem crescente — clique para inverter"
              : "Ordenado em ordem decrescente — clique para inverter"
            : `Ordenar por ${label}`
        }
      >
        {label}
        {ativo ? (
          direction === "asc" ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-700 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-700 shrink-0" />
          )
        ) : (
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        )}
      </button>
    </th>
  );
}

export function TiDashboard({ tickets, cadastros, onOpenTicket }: TiDashboardProps) {
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all");
  const [unitFilter, setUnitFilter] = useState<string>("todas");

  const [listSearch, setListSearch] = useState("");
  const [listStatusFilter, setListStatusFilter] =
    useState<DashboardStatusFilter>("todos");
  const [listPriorityFilter, setListPriorityFilter] = useState<
    "todas" | TicketPriority
  >("todas");
  const [listCategoryFilter, setListCategoryFilter] = useState<string>("todas");
  const [listAssigneeFilter, setListAssigneeFilter] = useState<string>("todos");
  const [pageSize, setPageSize] = useState<number>(10);
  // "Agora" do dashboard, atualizado a cada 30 s: os cálculos de
  // período usam este valor em vez de Date.now() direto no render.
  const [agoraMs, setAgoraMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setAgoraMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  // Página derivada dos filtros: o estado guarda a chave dos filtros
  // que gerou a página atual; quando qualquer filtro muda, a lista
  // volta para a página 1 sem precisar de efeito.
  const filtrosChave = [
    periodFilter,
    unitFilter,
    listSearch,
    listStatusFilter,
    listPriorityFilter,
    listCategoryFilter,
    listAssigneeFilter,
    pageSize,
  ].join("|");
  const [pagina, setPagina] = useState({ chave: filtrosChave, numero: 1 });
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const conteudoRef = useRef<HTMLDivElement | null>(null);
  const [mostrarVoltarTopo, setMostrarVoltarTopo] = useState(false);
  const [volumesAbertos, setVolumesAbertos] = useState(false);

  const handleVoltarTopo = () => {
    conteudoRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const listSectionRef = useRef<HTMLDivElement | null>(null);

  const scrollToList = () => {
    window.requestAnimationFrame(() => {
      listSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const applyListFilterAndScroll = (filters: {
    status?: DashboardStatusFilter;
    priority?: "todas" | TicketPriority;
    category?: string;
    assignedTo?: string;
  }) => {
    setListStatusFilter(filters.status ?? "todos");
    setListPriorityFilter(filters.priority ?? "todas");
    setListCategoryFilter(filters.category ?? "todas");
    setListAssigneeFilter(filters.assignedTo ?? "todos");
    setPagina({ chave: filtrosChave, numero: 1 });
    scrollToList();
  };

  const availableUnits = useMemo(() => {
    const units = new Set<string>();
    tickets.forEach((t) => {
      if (t.unit?.trim()) {
        units.add(t.unit.trim());
      }
    });
    return Array.from(units).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const now = agoraMs;
    const daysMs =
      periodFilter === "7d"
        ? 7 * 24 * 60 * 60 * 1000
        : periodFilter === "30d"
          ? 30 * 24 * 60 * 60 * 1000
          : null;

    return tickets.filter((t) => {
      if (unitFilter !== "todas") {
        const ticketUnit = t.unit?.trim() || "Não informada";
        if (ticketUnit !== unitFilter) return false;
      }

      if (daysMs !== null) {
        const refMs = getTicketReferenceTimestamp(t);
        if (refMs !== null && now - refMs > daysMs) {
          return false;
        }
      }

      return true;
    }) as DashboardTicket[];
  }, [tickets, periodFilter, unitFilter, agoraMs]);

  const availableListCategories = useMemo(() => {
    const set = new Set<string>();
    filteredTickets.forEach((t) => {
      set.add(t.category?.trim() || "Não categorizado");
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [filteredTickets]);

  const availableListAssignees = useMemo(() => {
    const set = new Set<string>();
    filteredTickets.forEach((t) => {
      set.add(t.assignedTo?.trim() || "Sem responsável");
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [filteredTickets]);

  const tableFilteredTickets = useMemo(() => {
    const q = listSearch.trim().toLowerCase();

    return filteredTickets.filter((t) => {
      if (listStatusFilter === "abertos") {
        if (t.status === "resolvido" || t.status === "cancelado") return false;
      } else if (listStatusFilter !== "todos") {
        if (t.status !== listStatusFilter) return false;
      }

      if (listPriorityFilter !== "todas" && t.priority !== listPriorityFilter) {
        return false;
      }

      if (listCategoryFilter !== "todas") {
        const cat = t.category?.trim() || "Não categorizado";
        if (cat !== listCategoryFilter) return false;
      }

      if (listAssigneeFilter !== "todos") {
        const resp = t.assignedTo?.trim() || "Sem responsável";
        if (resp !== listAssigneeFilter) return false;
      }

      if (!q) return true;

      const haystack = [
        t.code,
        t.internalSubject,
        t.titlePreview,
        t.unit,
        t.sector,
        t.category,
        t.assignedTo,
        t.requesterName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [
    filteredTickets,
    listSearch,
    listStatusFilter,
    listPriorityFilter,
    listCategoryFilter,
    listAssigneeFilter,
  ]);

  const paginaEfetiva = pagina.chave === filtrosChave ? pagina.numero : 1;
  const totalTableRecords = tableFilteredTickets.length;
  const totalPages = Math.max(1, Math.ceil(totalTableRecords / pageSize));
  const safeCurrentPage = Math.min(paginaEfetiva, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalTableRecords);
  const sortedTableTickets = sortTicketsByPrazo(tableFilteredTickets, cadastros);

  // Ordenação por coluna: sem coluna ativa, vale a ordenação padrão
  // (menor prazo de vencimento primeiro; sem prazo vai para o fim).
  // Clicar numa coluna ordena por ela; clicar de novo alterna
  // crescente/decrescente.
  const orderedTableTickets = useMemo(() => {
    if (!sortKey) return sortedTableTickets;
    const dir = sortDirection === "asc" ? 1 : -1;
    const valor = (t: DashboardTicket): string | number => {
      switch (sortKey) {
        case "codigo":
          return codigoNumero(t);
        case "situacao":
          return STATUS_ORDER.indexOf(t.status);
        case "prioridade":
          return PRIORITY_RANK[t.priority];
        case "unidade":
          return `${t.unit ?? ""} · ${t.sector ?? ""}`.toLowerCase();
        case "responsavel":
          return (t.assignedTo ?? "").toLowerCase();
        case "solicitante":
          return (t.requesterName ?? "").toLowerCase();
        case "prazo":
          return (
            calcularProgressoPrazo(t, cadastros)?.percentual ??
            Number.POSITIVE_INFINITY
          );
      }
    };
    return [...sortedTableTickets].sort((a, b) => {
      const va = valor(a);
      const vb = valor(b);
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "pt-BR");
      return cmp * dir || codigoNumero(a) - codigoNumero(b);
    });
  }, [sortedTableTickets, sortKey, sortDirection, cadastros]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setPagina({ chave: filtrosChave, numero: 1 });
  };

  const paginatedTickets = useMemo(
    () => orderedTableTickets.slice(startIndex, endIndex),
    [orderedTableTickets, startIndex, endIndex],
  );

  const hasActiveListFilters =
    listSearch.trim().length > 0 ||
    listStatusFilter !== "todos" ||
    listPriorityFilter !== "todas" ||
    listCategoryFilter !== "todas" ||
    listAssigneeFilter !== "todos";

  const handleResetListFilters = () => {
    setListSearch("");
    setListStatusFilter("todos");
    setListPriorityFilter("todas");
    setListCategoryFilter("todas");
    setListAssigneeFilter("todos");
    setPagina({ chave: filtrosChave, numero: 1 });
  };

  const metrics = useMemo(() => {
    const total = filteredTickets.length;

    const statusCounts: Record<TicketStatus, number> = {
      aberto: 0,
      em_atendimento: 0,
      aguardando_usuario: 0,
      resolvido: 0,
      cancelado: 0,
    };

    const priorityCounts: Record<TicketPriority, number> = {
      alta: 0,
      media: 0,
      baixa: 0,
    };

    const unitMap = new Map<string, number>();
    const categoryMap = new Map<string, number>();
    const techMap = new Map<
      string,
      { name: string; active: number; resolved: number; total: number }
    >();

    const resolvedDurations: number[] = [];
    let unassignedCount = 0;
    let unassignedAbertoCount = 0;
    let unassignedEmAtendimentoCount = 0;

    for (const t of filteredTickets) {
      statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
      priorityCounts[t.priority] = (priorityCounts[t.priority] ?? 0) + 1;

      const isUnassigned = !t.assignedTo?.trim();
      const isOpen = t.status !== "resolvido" && t.status !== "cancelado";
      if (isUnassigned && isOpen) {
        unassignedCount += 1;
        if (t.status === "aberto") {
          unassignedAbertoCount += 1;
        } else {
          unassignedEmAtendimentoCount += 1;
        }
      }

      const unitLabel = t.unit?.trim() || "Não informada";
      unitMap.set(unitLabel, (unitMap.get(unitLabel) ?? 0) + 1);

      const categoryLabel = t.category?.trim() || "Não categorizado";
      categoryMap.set(categoryLabel, (categoryMap.get(categoryLabel) ?? 0) + 1);

      const owner = t.assignedTo?.trim() || "Sem responsável";
      const isClosed = t.status === "resolvido" || t.status === "cancelado";
      const currentTech = techMap.get(owner) ?? {
        name: owner,
        active: 0,
        resolved: 0,
        total: 0,
      };
      currentTech.total += 1;
      if (t.status === "resolvido") currentTech.resolved += 1;
      if (!isClosed) currentTech.active += 1;
      techMap.set(owner, currentTech);

      if (t.startedAt && t.resolvedAt) {
        resolvedDurations.push(tempoLiquidoMs(t));
      }
    }

    const activeCount =
      statusCounts.aberto +
      statusCounts.em_atendimento +
      statusCounts.aguardando_usuario;
    const resolvedCount = statusCounts.resolvido;
    const cancelledCount = statusCounts.cancelado;
    const highPriorityCount = priorityCounts.alta;
    const resolutionRate =
      total > 0 ? Math.round((resolvedCount / total) * 100) : 0;

    const avgResolutionMs =
      resolvedDurations.length > 0
        ? Math.round(
            resolvedDurations.reduce((acc, v) => acc + v, 0) /
              resolvedDurations.length,
          )
        : null;

    const topUnits = Array.from(unitMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    const topCategories = Array.from(categoryMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    const technicians = Array.from(techMap.values()).sort(
      (a, b) => b.total - a.total,
    );

    return {
      total,
      activeCount,
      resolvedCount,
      cancelledCount,
      highPriorityCount,
      unassignedCount,
      unassignedAbertoCount,
      unassignedEmAtendimentoCount,
      resolutionRate,
      avgResolutionLabel:
        avgResolutionMs !== null
          ? formatDurationFromMs(avgResolutionMs)
          : "Sem dados",
      statusCounts,
      priorityCounts,
      topUnits,
      topCategories,
      technicians,
    };
  }, [filteredTickets]);

  const maxUnitCount = Math.max(
    1,
    ...(metrics.topUnits.length > 0 ? metrics.topUnits.map((u) => u.count) : [1]),
  );
  const maxCategoryCount = Math.max(
    1,
    ...(metrics.topCategories.length > 0
      ? metrics.topCategories.map((c) => c.count)
      : [1]),
  );

  return (
    <div
      ref={conteudoRef}
      onScroll={(e) => setMostrarVoltarTopo(e.currentTarget.scrollTop > 300)}
      className="app-scroll-area flex-1 min-h-0 overflow-y-auto bg-slate-100 p-3 sm:p-4"
    >
      <div className="max-w-7xl mx-auto space-y-3 pb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold leading-snug text-slate-900 flex items-start gap-2">
              <BarChart3 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>Indicadores e Desempenho da TI</span>
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
              <p className="text-xs text-slate-500">
                Visão consolidada da fila, tempos de atendimento, unidades,
                categorias e equipe técnica
              </p>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-800">
                <Clock size={12} className="text-indigo-600" />
                <span>
                  Tempo líquido médio:{" "}
                  <strong>{metrics.avgResolutionLabel}</strong>
                </span>
                <span className="font-normal text-indigo-600">
                  · baseado em início/término
                </span>
              </p>
            </div>
          </div>

          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <div className="inline-flex w-full sm:w-auto rounded-xl bg-slate-100 p-1 border border-slate-200">
              {(
                [
                  { id: "7d", label: "7 dias" },
                  { id: "30d", label: "30 dias" },
                  { id: "all", label: "Todos" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriodFilter(item.id)}
                  className={`flex-1 sm:flex-none px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    periodFilter === item.id
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              aria-label="Filtrar dashboard por unidade"
              className="w-full sm:w-auto rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              <option value="todas">Todas as unidades</option>
              {availableUnits.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
              {!availableUnits.includes("Não informada") && (
                <option value="Não informada">Não informada</option>
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          <button
            type="button"
            onClick={() =>
              applyListFilterAndScroll({ status: "todos", priority: "todas" })
            }
            title="Filtrar lista abaixo: Todos os chamados"
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-slate-400 hover:shadow-md active:scale-[0.99] p-2.5 shadow-2xs transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span className="group-hover:text-slate-900 transition">
                Total de Chamados
              </span>
              <Layers
                size={15}
                className="text-slate-400 group-hover:text-slate-700 transition"
              />
            </div>
            <p className="text-xl font-extrabold text-slate-900 mt-1.5">
              {metrics.total}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-between">
              <span>No recorte selecionado</span>
              <ArrowDownRight
                size={13}
                className="opacity-0 group-hover:opacity-100 text-slate-600 transition"
              />
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              applyListFilterAndScroll({ status: "abertos", priority: "todas" })
            }
            title="Filtrar lista abaixo: Em aberto / Fila"
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-amber-400 hover:shadow-md active:scale-[0.99] p-2.5 shadow-2xs transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-amber-700 text-xs font-medium">
              <span>Em Aberto / Fila</span>
              <Clock size={15} className="text-amber-500" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 mt-1.5">
              {metrics.activeCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
              <span>
                {metrics.statusCounts.aberto} abertos ·{" "}
                {metrics.statusCounts.em_atendimento} atend.
              </span>
              <ArrowDownRight
                size={13}
                className="opacity-0 group-hover:opacity-100 text-amber-700 transition shrink-0"
              />
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              applyListFilterAndScroll({
                status: "resolvido",
                priority: "todas",
              })
            }
            title="Filtrar lista abaixo: Resolvidos"
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 hover:shadow-md active:scale-[0.99] p-2.5 shadow-2xs transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-emerald-700 text-xs font-medium">
              <span>Resolvidos</span>
              <CheckCircle2 size={15} className="text-emerald-600" />
            </div>
            <p className="text-xl font-extrabold text-emerald-700 mt-1.5">
              {metrics.resolvedCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
              <span>
                Taxa de resolução: <strong>{metrics.resolutionRate}%</strong>
              </span>
              <ArrowDownRight
                size={13}
                className="opacity-0 group-hover:opacity-100 text-emerald-700 transition shrink-0"
              />
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              applyListFilterAndScroll({ status: "todos", priority: "alta" })
            }
            title="Filtrar lista abaixo: Prioridade Alta"
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-rose-400 hover:shadow-md active:scale-[0.99] p-2.5 shadow-2xs transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-rose-700 text-xs font-medium">
              <span>Prioridade Alta</span>
              <AlertTriangle size={15} className="text-rose-500" />
            </div>
            <p className="text-xl font-extrabold text-rose-700 mt-1.5">
              {metrics.highPriorityCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
              <span>Exigem atenção imediata</span>
              <ArrowDownRight
                size={13}
                className="opacity-0 group-hover:opacity-100 text-rose-700 transition shrink-0"
              />
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              applyListFilterAndScroll({
                status: "cancelado",
                priority: "todas",
              })
            }
            title="Filtrar lista abaixo: Cancelados"
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-rose-300 hover:shadow-md active:scale-[0.99] p-2.5 shadow-2xs transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-600 text-xs font-medium">
              <span>Cancelados</span>
              <XCircle size={15} className="text-rose-400" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 mt-1.5">
              {metrics.cancelledCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
              <span>Com motivo registrado</span>
              <ArrowDownRight
                size={13}
                className="opacity-0 group-hover:opacity-100 text-slate-600 transition shrink-0"
              />
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              applyListFilterAndScroll({
                status: "abertos",
                priority: "todas",
                assignedTo: "Sem responsável",
              })
            }
            title="Filtrar lista abaixo: Chamados em aberto sem atendente"
            className={`text-left rounded-2xl p-2.5 shadow-lg transition cursor-pointer group ${
              metrics.unassignedCount > 0
                ? "bg-rose-600 hover:bg-rose-700 ring-2 ring-rose-300 shadow-rose-500/50 motion-reduce:animate-none animate-pulse"
                : "bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-300 shadow-emerald-500/40"
            }`}
          >
            <div className="flex items-center justify-between text-white text-xs font-bold">
              <span>Sem Atendente</span>
              <UserCheck size={15} className="text-white" />
            </div>
            <p className="text-xl font-extrabold text-white mt-1.5">
              {metrics.unassignedCount}
            </p>
            <p className="text-[11px] text-rose-100 mt-0.5 flex items-center justify-between">
              <span>
                {metrics.unassignedCount > 0
                  ? `${metrics.unassignedAbertoCount} abertos · ${metrics.unassignedEmAtendimentoCount} em atend. sem responsável`
                  : "Todos os abertos têm responsável"}
              </span>
              <ArrowDownRight
                size={13}
                className="opacity-0 group-hover:opacity-100 text-white transition shrink-0"
              />
            </p>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Chamados por Situação
              </h3>
              <span className="text-xs text-slate-400">
                {metrics.total} no total
              </span>
            </div>

            <div className="space-y-1.5">
              {STATUS_META.map((st) => {
                const count = metrics.statusCounts[st.id] ?? 0;
                const pct =
                  metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;

                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      applyListFilterAndScroll({
                        status: st.id,
                        priority: "todas",
                      })
                    }
                    className="w-full text-left space-y-0.5 p-1 -mx-1 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {st.label}
                      </span>
                      <span className="text-slate-600 font-medium">
                        {count}{" "}
                        <span className="text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${st.barClass}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck size={16} className="text-slate-700" />
              <span>Carga por Responsável</span>
            </h3>

            {metrics.technicians.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {metrics.technicians.map((tech) => (
                  <button
                    key={tech.name}
                    type="button"
                    onClick={() =>
                      applyListFilterAndScroll({ assignedTo: tech.name })
                    }
                    className="w-full text-left py-2 px-1.5 -mx-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-between gap-2 text-xs transition cursor-pointer"
                  >
                    <span className="font-semibold text-slate-800 truncate">
                      {tech.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                        {tech.active} ativos
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                        {tech.resolved} resolv.
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">
                Nenhum técnico atribuído.
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Distribuição por Prioridade
              </h3>
            </div>

            <div className="space-y-2.5">
              {PRIORITY_META.map((pr) => {
                const count = metrics.priorityCounts[pr.id] ?? 0;
                const pct =
                  metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;

                return (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() =>
                      applyListFilterAndScroll({
                        status: "todos",
                        priority: pr.id,
                      })
                    }
                    className="w-full text-left rounded-xl border border-slate-100 hover:border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 p-1.5 space-y-1 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-md ${pr.pillClass}`}
                      >
                        {pr.label}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {count}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${pr.barClass}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setVolumesAbertos((v) => !v)}
            aria-expanded={volumesAbertos}
            title={
              volumesAbertos ? "Recolher volumes" : "Expandir volumes"
            }
            className="w-full bg-white rounded-2xl border border-slate-200 px-3 sm:px-4 py-2.5 shadow-2xs flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 transition"
          >
            <span className="text-sm font-bold text-slate-900">
              Volume por Unidade e Categoria
            </span>
            {volumesAbertos ? (
              <ChevronUp size={16} className="text-slate-500 shrink-0" />
            ) : (
              <ChevronDown size={16} className="text-slate-500 shrink-0" />
            )}
          </button>

          {volumesAbertos && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Building2 size={16} className="text-emerald-600" />
                <span>Volume por Unidade</span>
              </h3>

              {metrics.topUnits.length > 0 ? (
                <div className="space-y-2.5">
                  {metrics.topUnits.map((item) => {
                    const widthPct = Math.round((item.count / maxUnitCount) * 100);
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setUnitFilter(item.label);
                          setPagina({ chave: filtrosChave, numero: 1 });
                          scrollToList();
                        }}
                        className="w-full text-left space-y-0.5 py-0.5 px-1 -mx-1 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 truncate pr-2">
                            {item.label}
                          </span>
                          <span className="font-bold text-slate-900 shrink-0">
                            {item.count}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-emerald-600"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Sem dados suficientes.
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FolderKanban size={16} className="text-indigo-600" />
                <span>Volume por Categoria</span>
              </h3>

              {metrics.topCategories.length > 0 ? (
                <div className="space-y-2.5">
                  {metrics.topCategories.map((item) => {
                    const widthPct = Math.round(
                      (item.count / maxCategoryCount) * 100,
                    );
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() =>
                          applyListFilterAndScroll({ category: item.label })
                        }
                        className="w-full text-left space-y-0.5 py-0.5 px-1 -mx-1 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 truncate pr-2">
                            {item.label}
                          </span>
                          <span className="font-bold text-slate-900 shrink-0">
                            {item.count}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-indigo-500"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Sem dados suficientes.
                </p>
              )}
            </div>
            </div>
          )}
        </div>

        <div
          ref={listSectionRef}
          className="scroll-mt-4 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Chamados no Recorte ({totalTableRecords})
              </h3>
              <p className="text-[11px] text-slate-400">
                Clique em um chamado para abrir na fila
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {hasActiveListFilters && (
                <button
                  type="button"
                  onClick={handleResetListFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Limpar filtros</span>
                </button>
              )}

              <label className="inline-flex items-center gap-1.5 text-slate-600">
                <span>Registros por página:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  aria-label="Quantidade de registros por página no dashboard"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-1">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Buscar código ou assunto..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <select
              value={listStatusFilter}
              onChange={(e) =>
                setListStatusFilter(e.target.value as DashboardStatusFilter)
              }
              aria-label="Filtrar lista por situação"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              <option value="todos">Situação: Todas</option>
              <option value="abertos">Situação: Em aberto / Fila</option>
              {STATUS_META.map((st) => (
                <option key={st.id} value={st.id}>
                  Situação: {st.label}
                </option>
              ))}
            </select>

            <select
              value={listPriorityFilter}
              onChange={(e) =>
                setListPriorityFilter(
                  e.target.value as "todas" | TicketPriority,
                )
              }
              aria-label="Filtrar lista por prioridade"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              <option value="todas">Prioridade: Todas</option>
              {PRIORITY_META.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  Prioridade: {pr.label}
                </option>
              ))}
            </select>

            <select
              value={listCategoryFilter}
              onChange={(e) => setListCategoryFilter(e.target.value)}
              aria-label="Filtrar lista por categoria"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              <option value="todas">Categoria: Todas</option>
              {availableListCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={listAssigneeFilter}
              onChange={(e) => setListAssigneeFilter(e.target.value)}
              aria-label="Filtrar lista por responsável"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              <option value="todos">Responsável: Todos</option>
              {availableListAssignees.map((resp) => (
                <option key={resp} value={resp}>
                  {resp}
                </option>
              ))}
            </select>
          </div>

          {paginatedTickets.length > 0 ? (
            <>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <ThOrdenavel
                        label="Código / Assunto"
                        sortKey="codigo"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-4 text-left"
                      />
                      <ThOrdenavel
                        label="Situação"
                        sortKey="situacao"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-3 text-left"
                      />
                      <ThOrdenavel
                        label="Prioridade"
                        sortKey="prioridade"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-3 text-left"
                      />
                      <ThOrdenavel
                        label="Unidade / Setor"
                        sortKey="unidade"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-3 text-left"
                      />
                      <ThOrdenavel
                        label="Responsável"
                        sortKey="responsavel"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-3 text-left"
                      />
                      <ThOrdenavel
                        label="Solicitante"
                        sortKey="solicitante"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-3 text-left"
                      />
                      <ThOrdenavel
                        label="Prazo"
                        sortKey="prazo"
                        activeKey={sortKey}
                        direction={sortDirection}
                        onSort={handleSort}
                        className="py-2 px-3 text-left min-w-[140px]"
                      />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {paginatedTickets.map((t) => {
                      const statusInfo = STATUS_META.find(
                        (s) => s.id === t.status,
                      );
                      const priorityInfo = PRIORITY_META.find(
                        (p) => p.id === t.priority,
                      );
                      const title =
                        t.internalSubject?.trim() ||
                        t.titlePreview?.trim() ||
                        "Sem assunto";
                      const isUnassigned = !t.assignedTo?.trim();
                      const isUnassignedOpen =
                        isUnassigned &&
                        t.status !== "resolvido" &&
                        t.status !== "cancelado";

                      return (
                        <tr
                          key={t.id}
                          onClick={() => onOpenTicket(t.id)}
                          className={`transition cursor-pointer ${
                            isUnassignedOpen
                              ? "bg-rose-50/80 hover:bg-rose-100/80 border-l-4 border-l-rose-500"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="py-2 px-4 max-w-xs">
                            <div className="flex items-center gap-2">
                              <StatusCircle status={t.status} size="sm" />
                              <span className="font-bold text-slate-900 shrink-0">
                                {t.code}
                              </span>
                              <span className="text-slate-700 truncate">
                                {title}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                                statusInfo?.badgeClass ??
                                "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                            >
                              {statusInfo?.label ?? t.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                                priorityInfo?.pillClass ??
                                "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {priorityInfo?.label ?? t.priority}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            {[t.unit, t.sector].filter(Boolean).join(" · ") ||
                              "—"}
                          </td>
                          <td className="py-2 px-3 text-slate-700 font-medium whitespace-nowrap">
                            {isUnassigned ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold uppercase ring-2 ring-rose-300 shadow-md shadow-rose-500/50 motion-reduce:animate-none animate-pulse">
                                <AlertTriangle size={11} />
                                Sem atendente
                              </span>
                            ) : (
                              t.assignedTo
                            )}
                          </td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            {t.requesterName?.trim() || "—"}
                          </td>
                          <td className="py-2 px-3 min-w-[140px]">
                            {calcularProgressoPrazo(t, cadastros) ? (
                              <PrazoProgressBar
                                ticket={t}
                                cadastros={cadastros}
                                variante="compacta"
                              />
                            ) : (
                              <span className="text-slate-400 text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="sm:hidden divide-y divide-slate-100">
                {paginatedTickets.map((t) => {
                  const statusInfo = STATUS_META.find(
                    (s) => s.id === t.status,
                  );
                  const priorityInfo = PRIORITY_META.find(
                    (p) => p.id === t.priority,
                  );
                  const title =
                    t.internalSubject?.trim() ||
                    t.titlePreview?.trim() ||
                    "Sem assunto";
                  const isUnassigned = !t.assignedTo?.trim();
                  const isUnassignedOpen =
                    isUnassigned &&
                    t.status !== "resolvido" &&
                    t.status !== "cancelado";

                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenTicket(t.id)}
                      className={`w-full text-left px-4 py-3.5 flex items-start gap-3 active:bg-slate-50 cursor-pointer ${
                        isUnassignedOpen
                          ? "bg-rose-50/80 border-l-4 border-l-rose-500"
                          : ""
                      }`}
                    >
                      <StatusCircle status={t.status} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {t.code}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {t.updatedAt}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5 leading-snug">
                          {title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                              statusInfo?.badgeClass ??
                              "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {statusInfo?.label ?? t.status}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                              priorityInfo?.pillClass ??
                              "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {priorityInfo?.label ?? t.priority}
                          </span>
                          <span className="text-[11px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded truncate max-w-32">
                            {[t.unit, t.sector].filter(Boolean).join(" · ") ||
                              "—"}
                          </span>
                          {isUnassigned && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold uppercase ring-2 ring-rose-300 shadow-md shadow-rose-500/50 motion-reduce:animate-none animate-pulse">
                              <AlertTriangle size={11} />
                              Sem atendente
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 truncate">
                          Solic.: {t.requesterName?.trim() || "—"}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1.5 truncate">
                          {isUnassigned ? (
                            <span className="font-extrabold text-rose-700 uppercase">
                              Sem atendente — precisa de alguém para assumir
                            </span>
                          ) : (
                            <>Resp.: {t.assignedTo}</>
                          )}
                        </p>
                        <div className="mt-2">
                          <PrazoProgressBar ticket={t} cadastros={cadastros} />
                        </div>
                      </div>
                      <ChevronRight
                        size={16}
                        className="text-slate-300 shrink-0 mt-1"
                      />
                    </button>
                  );
                })}
              </div>

              <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Mostrando{" "}
                  <strong>
                    {startIndex + 1}–{endIndex}
                  </strong>{" "}
                  de <strong>{totalTableRecords}</strong>{" "}
                  {totalTableRecords === 1 ? "registro" : "registros"}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPagina({
                        chave: filtrosChave,
                        numero: Math.max(1, paginaEfetiva - 1),
                      })
                    }
                    disabled={safeCurrentPage <= 1}
                    aria-label="Página anterior"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  <span className="px-2.5 font-semibold text-slate-800">
                    Página {safeCurrentPage} de {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setPagina({
                        chave: filtrosChave,
                        numero: Math.min(totalPages, paginaEfetiva + 1),
                      })
                    }
                    disabled={safeCurrentPage >= totalPages}
                    aria-label="Próxima página"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-10 text-center text-xs text-slate-400 space-y-2">
              <p>Nenhum chamado encontrado para os filtros selecionados.</p>
              {hasActiveListFilters && (
                <button
                  type="button"
                  onClick={handleResetListFilters}
                  className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Limpar filtros da lista
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {mostrarVoltarTopo && (
        <button
          type="button"
          onClick={handleVoltarTopo}
          aria-label="Voltar ao topo"
          title="Voltar ao topo"
          className="fixed bottom-6 right-6 z-50 w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center cursor-pointer transition"
        >
          <ArrowUp size={20} />
        </button>
      )}
    </div>
  );
}