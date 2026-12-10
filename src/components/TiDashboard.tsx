import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  FolderKanban,
  Layers,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { Ticket, TicketPriority, TicketStatus } from "../types/ticket";
import { formatDurationFromMs } from "../utils/ticketWorkflow";
import { StatusCircle } from "./StatusCircle";

type DashboardTicket = Ticket & {
  collaborators?: string[];
  requesterName?: string;
  openedByTi?: boolean;
  sourceTicketCode?: string;
};

interface TiDashboardProps {
  tickets: Ticket[];
  onOpenTicket: (ticketId: string) => void;
}

type PeriodFilter = "7d" | "30d" | "all";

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

function getNetDurationMs(ticket: Ticket): number | null {
  if (!ticket.startedAt || !ticket.resolvedAt) return null;
  const startMs = new Date(ticket.startedAt).getTime();
  const endMs = new Date(ticket.resolvedAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return null;
  }
  const pausedMs = ticket.pausedDurationMs ?? 0;
  return Math.max(0, endMs - startMs - pausedMs);
}

export function TiDashboard({ tickets, onOpenTicket }: TiDashboardProps) {
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all");
  const [unitFilter, setUnitFilter] = useState<string>("todas");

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
    const now = Date.now();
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
  }, [tickets, periodFilter, unitFilter]);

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

    for (const t of filteredTickets) {
      statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
      priorityCounts[t.priority] = (priorityCounts[t.priority] ?? 0) + 1;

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

      const netMs = getNetDurationMs(t);
      if (netMs !== null) {
        resolvedDurations.push(netMs);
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
    <div className="app-scroll-area flex-1 min-h-0 overflow-y-auto bg-slate-100 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5 pb-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 size={20} className="text-emerald-600 shrink-0" />
              <span>Indicadores e Desempenho da TI</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Visão consolidada da fila, tempos de atendimento, unidades,
              categorias e equipe técnica
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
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
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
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
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600"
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

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total de Chamados</span>
              <Layers size={15} className="text-slate-400" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {metrics.total}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              No recorte selecionado
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-amber-700 text-xs font-medium">
              <span>Em Aberto / Fila</span>
              <Clock size={15} className="text-amber-500" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {metrics.activeCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {metrics.statusCounts.aberto} abertos ·{" "}
              {metrics.statusCounts.em_atendimento} atend.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-emerald-700 text-xs font-medium">
              <span>Resolvidos</span>
              <CheckCircle2 size={15} className="text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1.5">
              {metrics.resolvedCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Taxa de resolução: <strong>{metrics.resolutionRate}%</strong>
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-rose-700 text-xs font-medium">
              <span>Prioridade Alta</span>
              <AlertTriangle size={15} className="text-rose-500" />
            </div>
            <p className="text-2xl font-extrabold text-rose-700 mt-1.5">
              {metrics.highPriorityCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Exigem atenção imediata
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-slate-600 text-xs font-medium">
              <span>Cancelados</span>
              <XCircle size={15} className="text-rose-400" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {metrics.cancelledCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Com motivo registrado
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-indigo-700 text-xs font-medium">
              <span>Tempo Líquido Médio</span>
              <Clock size={15} className="text-indigo-500" />
            </div>
            <p className="text-xl font-extrabold text-indigo-900 mt-2 truncate">
              {metrics.avgResolutionLabel}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Baseado em início/término
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Chamados por Situação
              </h3>
              <span className="text-xs text-slate-400">
                {metrics.total} no total
              </span>
            </div>

            <div className="space-y-3">
              {STATUS_META.map((st) => {
                const count = metrics.statusCounts[st.id] ?? 0;
                const pct =
                  metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;

                return (
                  <div key={st.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {st.label}
                      </span>
                      <span className="text-slate-600 font-medium">
                        {count}{" "}
                        <span className="text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${st.barClass}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Distribuição por Prioridade
              </h3>
            </div>

            <div className="space-y-3.5">
              {PRIORITY_META.map((pr) => {
                const count = metrics.priorityCounts[pr.id] ?? 0;
                const pct =
                  metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;

                return (
                  <div
                    key={pr.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-2"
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
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 size={16} className="text-emerald-600" />
              <span>Volume por Unidade</span>
            </h3>

            {metrics.topUnits.length > 0 ? (
              <div className="space-y-2.5">
                {metrics.topUnits.map((item) => {
                  const widthPct = Math.round((item.count / maxUnitCount) * 100);
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 truncate pr-2">
                          {item.label}
                        </span>
                        <span className="font-bold text-slate-900 shrink-0">
                          {item.count}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-emerald-600"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">
                Sem dados suficientes.
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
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
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 truncate pr-2">
                          {item.label}
                        </span>
                        <span className="font-bold text-slate-900 shrink-0">
                          {item.count}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-indigo-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">
                Sem dados suficientes.
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck size={16} className="text-slate-700" />
              <span>Carga por Responsável</span>
            </h3>

            {metrics.technicians.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {metrics.technicians.map((tech) => (
                  <div
                    key={tech.name}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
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
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">
                Nenhum técnico atribuído.
              </p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Chamados no Recorte ({filteredTickets.length})
            </h3>
            <span className="text-[11px] text-slate-400">
              Clique em um chamado para abrir na fila
            </span>
          </div>

          {filteredTickets.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Código / Assunto</th>
                    <th className="py-2.5 px-3">Situação</th>
                    <th className="py-2.5 px-3">Prioridade</th>
                    <th className="py-2.5 px-3">Unidade / Setor</th>
                    <th className="py-2.5 px-3">Responsável</th>
                    <th className="py-2.5 px-4 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredTickets.map((t) => {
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

                    return (
                      <tr
                        key={t.id}
                        onClick={() => onOpenTicket(t.id)}
                        className="hover:bg-slate-50 transition cursor-pointer"
                      >
                        <td className="py-2.5 px-4 max-w-xs">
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
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                              statusInfo?.badgeClass ??
                              "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {statusInfo?.label ?? t.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                              priorityInfo?.pillClass ??
                              "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {priorityInfo?.label ?? t.priority}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {[t.unit, t.sector].filter(Boolean).join(" · ") ||
                            "—"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium whitespace-nowrap">
                          {t.assignedTo || "Sem responsável"}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTicket(t.id);
                            }}
                            className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                          >
                            <span>Abrir</span>
                            <ArrowUpRight size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-10 text-center text-xs text-slate-400">
              Nenhum chamado encontrado para os filtros selecionados.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}