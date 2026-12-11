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
import { formatDurationFromMs } from "./ticketWorkflow";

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

export interface ProgressoPrazo {
  percentual: number;
  vencido: boolean;
  rotulo: string;
}

function formatarDataCurta(data: Date): string {
  const dia = data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
  const hora = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${dia} ${hora}`;
}

// Progresso do tempo do prazo de resolução (SLA), só da área da TI.
//
// Percentual = tempo decorrido ÷ prazo total. Para prazo em horas, o
// tempo decorrido é o tempo líquido (desconta o período aguardando o
// usuário); para prazo por data de vencimento, é o tempo de relógio
// desde o início (ou a abertura) até o vencimento. Chamado resolvido
// ou cancelado mostra o percentual final, travado na resolução.
export function calcularProgressoPrazo(
  ticket: Ticket,
  cadastros: Cadastros,
  agoraMs: number = Date.now(),
): ProgressoPrazo | null {
  const prazo = resolverPrazo(ticket, cadastros);
  if (!prazo) return null;

  const referenciaMs = ticket.resolvedAt
    ? new Date(ticket.resolvedAt).getTime()
    : agoraMs;

  if (prazo.tipo === "data") {
    if (!prazo.vencimento) return null;
    const base = inicioContagemPrazo(ticket);
    if (!base) return null;
    const baseMs = new Date(base).getTime();
    const totalMs = prazo.vencimento.getTime() - baseMs;
    if (totalMs <= 0) {
      return {
        percentual: 100,
        vencido: referenciaMs > prazo.vencimento.getTime(),
        rotulo: `até ${formatarDataCurta(prazo.vencimento)}`,
      };
    }
    const decorridoMs = Math.max(0, referenciaMs - baseMs);
    const percentual = (decorridoMs / totalMs) * 100;
    return {
      percentual,
      vencido: percentual > 100,
      rotulo: `até ${formatarDataCurta(prazo.vencimento)}`,
    };
  }

  const minutos = prazo.minutos ?? 0;
  if (minutos <= 0) return null;
  if (!inicioContagemPrazo(ticket)) {
    return {
      percentual: 0,
      vencido: false,
      rotulo: `0min de ${formatarPrazo(minutos)}`,
    };
  }
  const decorridoMs = tempoLiquidoMs(ticket, agoraMs);
  const percentual = (decorridoMs / (minutos * 60_000)) * 100;
  return {
    percentual,
    vencido: percentual > 100,
    rotulo: `${formatDurationFromMs(decorridoMs)} de ${formatarPrazo(minutos)}`,
  };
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
