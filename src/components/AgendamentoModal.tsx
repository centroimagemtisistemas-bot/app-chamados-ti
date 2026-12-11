// Modal de agendamento do serviço de um chamado.
//
// Define a data e a hora em que o serviço será executado (ex.:
// manutenção de servidor que para o fluxo), uma observação e as
// pessoas da TI que vão participar. Ao salvar, o prazo de resolução
// passa a contar a partir da data e hora agendadas.

import { useState } from "react";
import { CalendarClock, X } from "lucide-react";
import type { Ticket } from "../types/ticket";

export interface DadosAgendamento {
  scheduledAt?: string;
  scheduledNote?: string;
  scheduledParticipants?: string[];
}

interface AgendamentoModalProps {
  ticket: Ticket;
  tecnicos: string[];
  onClose: () => void;
  onSave: (dados: DadosAgendamento) => void;
  onRemove: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dataLocal(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function horaLocal(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function proximaHoraCheia(): Date {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
}

export function AgendamentoModal({
  ticket,
  tecnicos,
  onClose,
  onSave,
  onRemove,
}: AgendamentoModalProps) {
  const padrao = proximaHoraCheia();
  const [data, setData] = useState(
    () => dataLocal(ticket.scheduledAt) || dataLocal(padrao.toISOString()),
  );
  const [hora, setHora] = useState(
    () => horaLocal(ticket.scheduledAt) || horaLocal(padrao.toISOString()),
  );
  const [observacao, setObservacao] = useState(ticket.scheduledNote ?? "");
  const [participantes, setParticipantes] = useState<string[]>(
    ticket.scheduledParticipants ?? [],
  );
  const [erro, setErro] = useState<string | null>(null);

  const alternarParticipante = (nome: string) => {
    setParticipantes((prev) =>
      prev.includes(nome)
        ? prev.filter((p) => p !== nome)
        : [...prev, nome],
    );
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !hora) {
      setErro("Informe a data e a hora do agendamento.");
      return;
    }
    const agendado = new Date(`${data}T${hora}:00`);
    if (Number.isNaN(agendado.getTime())) {
      setErro("Data ou hora inválida.");
      return;
    }
    if (agendado.getTime() <= Date.now()) {
      setErro("O agendamento precisa ser para uma data e hora futura.");
      return;
    }
    onSave({
      scheduledAt: agendado.toISOString(),
      scheduledNote: observacao.trim() || undefined,
      scheduledParticipants: participantes.length > 0 ? participantes : [],
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="bg-indigo-700 text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock size={17} />
            <h3 className="font-semibold text-sm">
              Agendar serviço · {ticket.code}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de agendamento"
            className="text-indigo-100 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSalvar} className="p-4 space-y-3">
          <p className="text-xs text-slate-600 leading-relaxed">
            Defina quando o serviço será executado. O prazo de resolução
            passa a contar a partir dessa data e hora.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Data *
              </label>
              <input
                type="date"
                value={data}
                onChange={(e) => {
                  setData(e.target.value);
                  if (erro) setErro(null);
                }}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hora *
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => {
                  setHora(e.target.value);
                  if (erro) setErro(null);
                }}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          {erro && (
            <p className="text-xs text-rose-600 font-medium">{erro}</p>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observação
            </label>
            <textarea
              rows={3}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: Manutenção no servidor de Viçosa, vai parar o fluxo de exames durante o serviço..."
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quem vai participar
            </label>
            {tecnicos.length > 0 ? (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-40 overflow-y-auto">
                {tecnicos.map((nome) => {
                  const ativo = participantes.includes(nome);
                  return (
                    <label
                      key={nome}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={ativo}
                        onChange={() => alternarParticipante(nome)}
                        className="w-4 h-4 accent-indigo-600 cursor-pointer"
                      />
                      <span className={ativo ? "font-semibold" : ""}>
                        {nome}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Nenhum usuário da TI cadastrado. Cadastre a equipe em
                Cadastros &gt; Usuários.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {ticket.scheduledAt ? (
              <button
                type="button"
                onClick={onRemove}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
              >
                Remover agendamento
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                Salvar agendamento
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
