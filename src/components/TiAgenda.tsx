// Aba Agenda da área da TI: calendário mensal com os serviços
// agendados dos chamados, com filtro por participante da TI.
//
// Cada agendamento é um chamado com `scheduledAt` (e, quando houver,
// `scheduledParticipants` e `scheduledNote`). Chamados cancelados não
// aparecem. Clicar num agendamento abre o chamado na fila da TI.

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Users,
} from "lucide-react";
import type { Ticket } from "../types/ticket";
import type { Cadastros } from "../types/cadastros";

interface TiAgendaProps {
  tickets: Ticket[];
  cadastros: Cadastros;
  onOpenTicket: (ticketId: string) => void;
}

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function chaveDiaLocal(data: Date): string {
  return `${data.getFullYear()}-${pad2(data.getMonth() + 1)}-${pad2(data.getDate())}`;
}

function chaveDiaIso(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return chaveDiaLocal(d);
}

function horaCurta(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function dataLonga(chave: string): string {
  const [ano, mes, dia] = chave.split("-").map(Number);
  return new Date(ano, mes - 1, dia).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function TiAgenda({ tickets, cadastros, onOpenTicket }: TiAgendaProps) {
  const hoje = new Date();
  const [mesAtual, setMesAtual] = useState(
    () => new Date(hoje.getFullYear(), hoje.getMonth(), 1),
  );
  const [diaSelecionado, setDiaSelecionado] = useState(() =>
    chaveDiaLocal(hoje),
  );
  const [filtroParticipante, setFiltroParticipante] = useState("todos");

  // Pessoas da TI: usuários do cadastro com perfil TI e ativos, mais
  // quem já aparece como participante ou responsável de agendamentos.
  const participantes = useMemo(() => {
    const nomes = new Set<string>();
    cadastros.usuarios
      .filter((u) => u.perfil === "TI" && u.ativo)
      .forEach((u) => nomes.add(u.nome.trim()));
    tickets.forEach((t) => {
      if (!t.scheduledAt) return;
      (t.scheduledParticipants ?? []).forEach((p) => nomes.add(p.trim()));
      if (t.assignedTo) nomes.add(t.assignedTo.trim());
    });
    return Array.from(nomes)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [cadastros, tickets]);

  const agendamentos = useMemo(() => {
    return tickets
      .filter((t) => t.scheduledAt && t.status !== "cancelado")
      .filter((t) => {
        if (filtroParticipante === "todos") return true;
        const lista = t.scheduledParticipants ?? [];
        if (lista.length > 0) return lista.includes(filtroParticipante);
        return t.assignedTo === filtroParticipante;
      })
      .sort(
        (a, b) =>
          new Date(a.scheduledAt!).getTime() -
          new Date(b.scheduledAt!).getTime(),
      );
  }, [tickets, filtroParticipante]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, Ticket[]>();
    agendamentos.forEach((t) => {
      const chave = chaveDiaIso(t.scheduledAt);
      if (!chave) return;
      const lista = mapa.get(chave) ?? [];
      lista.push(t);
      mapa.set(chave, lista);
    });
    return mapa;
  }, [agendamentos]);

  const ano = mesAtual.getFullYear();
  const mes = mesAtual.getMonth();
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const inicioSemana = new Date(ano, mes, 1).getDay();
  const tituloMes = mesAtual.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  const mudarMes = (delta: number) => {
    const proximo = new Date(ano, mes + delta, 1);
    setMesAtual(proximo);
    setDiaSelecionado(chaveDiaLocal(proximo));
  };

  const irParaHoje = () => {
    const agora = new Date();
    setMesAtual(new Date(agora.getFullYear(), agora.getMonth(), 1));
    setDiaSelecionado(chaveDiaLocal(agora));
  };

  const celulas: (number | null)[] = [
    ...Array<null>(inicioSemana).fill(null),
    ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
  ];

  const doDiaSelecionado = porDia.get(diaSelecionado) ?? [];

  return (
    <div className="app-scroll-area flex-1 min-h-0 overflow-y-auto bg-slate-100 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5 pb-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold leading-snug text-slate-900 flex items-start gap-2">
              <CalendarDays
                size={20}
                className="text-indigo-600 shrink-0 mt-0.5"
              />
              <span>Agenda da TI</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Serviços agendados dos chamados, por dia. Clique num
              agendamento para abrir o chamado na fila.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
              <Users size={13} />
              Participante:
            </label>
            <select
              value={filtroParticipante}
              onChange={(e) => setFiltroParticipante(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-indigo-600 focus:bg-white"
            >
              <option value="todos">Todos</option>
              {participantes.map((nome) => (
                <option key={nome} value={nome}>
                  {nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
            <button
              type="button"
              onClick={() => mudarMes(-1)}
              aria-label="Mês anterior"
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 capitalize">
                {tituloMes}
              </h3>
              <button
                type="button"
                onClick={irParaHoje}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
              >
                Hoje
              </button>
            </div>
            <button
              type="button"
              onClick={() => mudarMes(1)}
              aria-label="Próximo mês"
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
            {DIAS_SEMANA.map((dia) => (
              <div
                key={dia}
                className="py-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                {dia}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {celulas.map((dia, idx) => {
              if (dia === null) {
                return (
                  <div
                    key={`vazio-${idx}`}
                    className="min-h-20 sm:min-h-24 border-b border-r border-slate-100 bg-slate-50/40"
                  />
                );
              }
              const chave = chaveDiaLocal(new Date(ano, mes, dia));
              const itens = porDia.get(chave) ?? [];
              const selecionado = chave === diaSelecionado;
              const ehHoje = chave === chaveDiaLocal(new Date());
              return (
                <button
                  key={chave}
                  type="button"
                  onClick={() => setDiaSelecionado(chave)}
                  className={`min-h-20 sm:min-h-24 border-b border-r border-slate-100 p-1.5 text-left align-top cursor-pointer transition ${
                    selecionado
                      ? "bg-indigo-50 ring-2 ring-inset ring-indigo-400"
                      : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                      ehHoje
                        ? "bg-indigo-600 text-white"
                        : "text-slate-700"
                    }`}
                  >
                    {dia}
                  </span>
                  <div className="mt-1 space-y-1">
                    {itens.slice(0, 2).map((t) => (
                      <span
                        key={t.id}
                        className="block truncate rounded px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-semibold"
                      >
                        {horaCurta(t.scheduledAt!)} · {t.code}
                      </span>
                    ))}
                    {itens.length > 2 && (
                      <span className="block text-[10px] font-semibold text-slate-500 px-1">
                        +{itens.length - 2} mais
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 capitalize">
              {dataLonga(diaSelecionado)}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {doDiaSelecionado.length === 0
                ? "Nenhum serviço agendado neste dia."
                : `${doDiaSelecionado.length} serviço(s) agendado(s).`}
            </p>
          </div>
          {doDiaSelecionado.length > 0 && (
            <div className="divide-y divide-slate-100">
              {doDiaSelecionado.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenTicket(t.id)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      <Clock size={12} />
                      {horaCurta(t.scheduledAt!)}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {t.code}
                    </span>
                    <span className="text-sm text-slate-700 truncate">
                      {t.internalSubject?.trim() ||
                        t.titlePreview?.trim() ||
                        "Sem assunto"}
                    </span>
                    {t.status === "resolvido" && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Resolvido
                      </span>
                    )}
                  </div>
                  {(t.scheduledParticipants?.length ?? 0) > 0 && (
                    <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Users size={12} />
                      {t.scheduledParticipants!.join(", ")}
                    </p>
                  )}
                  {t.scheduledNote?.trim() && (
                    <p className="text-xs text-slate-600 mt-1 whitespace-pre-wrap">
                      {t.scheduledNote}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
