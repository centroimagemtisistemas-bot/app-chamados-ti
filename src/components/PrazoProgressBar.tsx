// Barra de progresso do tempo do prazo de resolução (SLA), só da área da TI.
//
// Percentual = tempo decorrido ÷ prazo total. Para prazo em horas, o
// tempo decorrido é o tempo líquido (desconta o período aguardando o
// usuário); para prazo por data de vencimento, é o tempo de relógio
// desde o início (ou a abertura) até o vencimento. Chamado resolvido
// ou cancelado mostra o percentual final, travado na resolução.
//
// Cores por percentual:
//   até 50% = verde · 50% a 80% = amarelo · acima de 80% = vermelho.
// Acima de 100% o prazo está vencido (a barra fica cheia, em vermelho).

import type { Ticket } from "../types/ticket";
import type { Cadastros } from "../types/cadastros";
import {
  formatarPrazo,
  inicioContagemPrazo,
  resolverPrazo,
  tempoLiquidoMs,
} from "../utils/prazos";
import { formatDurationFromMs } from "../utils/ticketWorkflow";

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

function corDaBarra(percentual: number): string {
  if (percentual >= 80) return "bg-rose-600";
  if (percentual >= 50) return "bg-amber-500";
  return "bg-emerald-500";
}

interface PrazoProgressBarProps {
  ticket: Ticket;
  cadastros: Cadastros;
  variante?: "completa" | "compacta";
}

export function PrazoProgressBar({
  ticket,
  cadastros,
  variante = "completa",
}: PrazoProgressBarProps) {
  const progresso = calcularProgressoPrazo(ticket, cadastros);
  if (!progresso) return null;

  const largura = Math.min(100, Math.max(0, progresso.percentual));
  const percentualExibido = Math.round(progresso.percentual);
  const cor = corDaBarra(progresso.percentual);

  if (variante === "compacta") {
    return (
      <div
        className="flex items-center gap-2 w-full"
        title={
          progresso.vencido
            ? `Prazo vencido · ${progresso.rotulo}`
            : `Prazo · ${progresso.rotulo}`
        }
      >
        <div className="h-2.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full rounded-full ${cor}`}
            style={{ width: `${largura}%` }}
          />
        </div>
        {progresso.vencido ? (
          <span className="text-[11px] font-extrabold shrink-0 text-rose-700 uppercase">
            Vencido
          </span>
        ) : (
          <span className="text-[11px] font-bold shrink-0 w-10 text-right text-slate-600">
            {percentualExibido}%
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="w-full"
      title={
        progresso.vencido
          ? `Prazo vencido · ${progresso.rotulo}`
          : `Prazo · ${progresso.rotulo}`
      }
    >
      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full rounded-full ${cor}`}
          style={{ width: `${largura}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-2 mt-1 text-[10px] font-semibold">
        <span className={progresso.vencido ? "text-rose-700" : "text-slate-500"}>
          {progresso.vencido ? "Prazo vencido" : "Prazo"}
        </span>
        <span className="text-slate-500 truncate">
          {progresso.vencido
            ? progresso.rotulo
            : `${progresso.rotulo} · ${percentualExibido}%`}
        </span>
      </div>
    </div>
  );
}
