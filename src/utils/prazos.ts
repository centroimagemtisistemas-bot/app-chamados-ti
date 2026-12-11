// Regra de prazo de resolução (SLA) do chamado.
//
// Ordem de preferência, da maior para a menor:
//   1. Prazo manual do chamado, definido pela diretoria na Ficha TI,
//      em duas formas (excludentes): uma data de vencimento ("até o dia
//      tal") ou uma duração em horas fora do padrão. Ignora todo o resto.
//   2. Prazo de Prioridade + Categoria, quando existe um cadastro ativo
//      para a combinação (prioridade, categoria) do chamado.
//   3. Prazo da Prioridade, quando existe um cadastro ativo para a
//      prioridade do chamado.
//   4. Sem prazo, quando nenhum dos três existe.
//
// O prazo em horas conta a partir do agendamento (`scheduledAt`),
// quando o chamado tem um; senão, a partir do início do atendimento
// (`startedAt`) e, se o chamado ainda não começou, da abertura
// (`openedAt`). O tempo decorrido é o tempo líquido: desconta o
// período em que o chamado ficou aguardando o usuário
// (`pausedDurationMs`). Já o prazo por data de vencimento é uma data
// fixa, comparada com o relógio.

import type { Ticket } from "../types/ticket";
import type { Cadastros } from "../types/cadastros";

export type OrigemPrazo = "manual" | "prioridade_categoria" | "prioridade";

export interface PrazoResolucao {
  /** Duração do prazo, em minutos. Null quando o prazo é uma data fixa. */
  minutos: number | null;
  /** Data/hora limite de resolução. Null quando não há base de tempo. */
  vencimento: Date | null;
  origem: OrigemPrazo;
  /** "data" = vencimento fixo definido pela diretoria; "duracao" = horas a partir do início. */
  tipo: "duracao" | "data";
}

export function resolverPrazo(
  ticket: Ticket,
  cadastros: Cadastros,
): PrazoResolucao | null {
  // Prazo manual por data: a diretoria definiu "até o dia tal".
  if (ticket.deadlineDueAt) {
    const vencimento = new Date(ticket.deadlineDueAt);
    if (!Number.isNaN(vencimento.getTime())) {
      return {
        minutos: null,
        vencimento,
        origem: "manual",
        tipo: "data",
      };
    }
  }

  // Prazo manual em horas: a diretoria definiu uma duração fora do padrão.
  if (ticket.deadlineMinutes != null && ticket.deadlineMinutes > 0) {
    return {
      minutos: ticket.deadlineMinutes,
      vencimento: calcularVencimento(ticket, ticket.deadlineMinutes),
      origem: "manual",
      tipo: "duracao",
    };
  }

  const categoria = ticket.category?.trim();
  if (categoria) {
    const especifico = cadastros.prazosPorPrioridadeCategoria.find(
      (p) =>
        p.ativo &&
        p.prioridade === ticket.priority &&
        p.categoria.trim() === categoria,
    );
    if (especifico && especifico.minutos > 0) {
      return {
        minutos: especifico.minutos,
        vencimento: calcularVencimento(ticket, especifico.minutos),
        origem: "prioridade_categoria",
        tipo: "duracao",
      };
    }
  }

  const porPrioridade = cadastros.prazosPorPrioridade.find(
    (p) => p.ativo && p.prioridade === ticket.priority,
  );
  if (porPrioridade && porPrioridade.minutos > 0) {
    return {
      minutos: porPrioridade.minutos,
      vencimento: calcularVencimento(ticket, porPrioridade.minutos),
      origem: "prioridade",
      tipo: "duracao",
    };
  }

  return null;
}

export function rotuloOrigemPrazo(origem: OrigemPrazo): string {
  if (origem === "manual") return "Manual (diretoria)";
  if (origem === "prioridade_categoria") return "Prioridade + Categoria";
  return "Prioridade";
}

export function formatarPrazo(minutos: number | null): string {
  if (minutos == null || !Number.isFinite(minutos) || minutos <= 0) {
    return "—";
  }
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${minutos}min`;
  if (resto === 0) return `${horas}h`;
  return `${horas}h ${resto}min`;
}

/** Início da contagem do prazo: agendamento, início do atendimento ou abertura. */
export function inicioContagemPrazo(ticket: Ticket): string | undefined {
  return ticket.scheduledAt ?? ticket.startedAt ?? ticket.openedAt;
}

/** Tempo líquido decorrido desde o início da contagem do prazo, em ms. */
export function tempoLiquidoMs(
  ticket: Ticket,
  agoraMs: number = Date.now(),
): number {
  const base = inicioContagemPrazo(ticket);
  if (!base) return 0;
  const inicioMs = new Date(base).getTime();
  if (Number.isNaN(inicioMs)) return 0;
  const fimMs = ticket.resolvedAt
    ? new Date(ticket.resolvedAt).getTime()
    : agoraMs;
  return Math.max(0, fimMs - inicioMs - (ticket.pausedDurationMs ?? 0));
}

/** Data/hora limite de resolução, ou null quando não há base de tempo. */
export function calcularVencimento(
  ticket: Ticket,
  minutos: number,
): Date | null {
  const base = inicioContagemPrazo(ticket);
  if (!base) return null;
  const baseMs = new Date(base).getTime();
  if (Number.isNaN(baseMs)) return null;
  return new Date(baseMs + minutos * 60_000);
}
