// Cadastro de Prazos — tempo de resolução dos atendimentos (SLA).
//
// Regra de preferência, da maior para a menor:
//   1. Prazo manual do chamado, definido pela diretoria na Ficha TI.
//   2. Prazo de Prioridade + Categoria (esta tela, segunda parte).
//   3. Prazo da Prioridade (esta tela, primeira parte).
// Sem nenhum dos três, o chamado fica sem prazo.
//
// Os prazos são contados a partir do início do atendimento e usam o
// tempo líquido (desconta o período aguardando o usuário).

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  Cadastros,
  PrazoPrioridade,
  PrazoPrioridadeCategoria,
} from "../../types/cadastros";
import { gerarIdCadastro } from "../../utils/cadastrosStore";
import { formatarPrazo } from "../../utils/prazos";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

function horasParaMinutos(horas: string): number | null {
  const valor = Number.parseFloat(horas.replace(",", "."));
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return Math.round(valor * 60);
}

export function CadastroPrazos({ cadastros, onChange }: Props) {
  const [prioridadeDraft, setPrioridadeDraft] = useState("");
  const [categoriaDraft, setCategoriaDraft] = useState("");
  const [horasDraft, setHorasDraft] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [idParaExcluir, setIdParaExcluir] = useState<string | null>(null);

  const prioridadesAtivas = cadastros.prioridades.filter((p) => p.ativo);
  const categoriasAtivas = cadastros.categorias.filter((c) => c.ativo);

  const atualizarPrazoPrioridade = (
    prazo: PrazoPrioridade,
    minutos: number,
  ) => {
    onChange({
      ...cadastros,
      prazosPorPrioridade: cadastros.prazosPorPrioridade.map((p) =>
        p.id === prazo.id ? { ...p, minutos } : p,
      ),
    });
  };

  const alternarAtivoPrioridade = (prazo: PrazoPrioridade) => {
    onChange({
      ...cadastros,
      prazosPorPrioridade: cadastros.prazosPorPrioridade.map((p) =>
        p.id === prazo.id ? { ...p, ativo: !p.ativo } : p,
      ),
    });
  };

  const atualizarPrazoEspecifico = (
    prazo: PrazoPrioridadeCategoria,
    minutos: number,
  ) => {
    onChange({
      ...cadastros,
      prazosPorPrioridadeCategoria:
        cadastros.prazosPorPrioridadeCategoria.map((p) =>
          p.id === prazo.id ? { ...p, minutos } : p,
        ),
    });
  };

  const alternarAtivoEspecifico = (prazo: PrazoPrioridadeCategoria) => {
    onChange({
      ...cadastros,
      prazosPorPrioridadeCategoria:
        cadastros.prazosPorPrioridadeCategoria.map((p) =>
          p.id === prazo.id ? { ...p, ativo: !p.ativo } : p,
        ),
    });
  };

  const adicionarPrazoEspecifico = () => {
    const minutos = horasParaMinutos(horasDraft);
    if (!prioridadeDraft || !categoriaDraft) {
      setErro("Escolha a prioridade e a categoria.");
      return;
    }
    if (minutos == null) {
      setErro("Informe o prazo em horas (maior que zero).");
      return;
    }
    const duplicado = cadastros.prazosPorPrioridadeCategoria.some(
      (p) =>
        p.prioridade === prioridadeDraft && p.categoria === categoriaDraft,
    );
    if (duplicado) {
      setErro(
        "Já existe um prazo para essa combinação de prioridade e categoria. Edite o prazo existente.",
      );
      return;
    }
    onChange({
      ...cadastros,
      prazosPorPrioridadeCategoria: [
        ...cadastros.prazosPorPrioridadeCategoria,
        {
          id: gerarIdCadastro(),
          prioridade: prioridadeDraft,
          categoria: categoriaDraft,
          minutos,
          ativo: true,
        },
      ],
    });
    setPrioridadeDraft("");
    setCategoriaDraft("");
    setHorasDraft("");
    setErro(null);
  };

  const nomePrioridade = (id: string) =>
    cadastros.prioridades.find((p) => p.id === id)?.nome ?? id;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-bold text-slate-900">Prazos</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Tempo de resolução dos atendimentos. Vale nesta ordem: prazo manual
          do chamado (diretoria, na Ficha TI), depois Prioridade + Categoria,
          depois só a Prioridade. Sem nenhum deles, o chamado fica sem prazo.
        </p>
      </div>

      <section className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Por Prioridade
        </h4>
        <p className="text-[11px] text-slate-500">
          Prazo padrão de cada prioridade. É usado quando a categoria do
          chamado não tem prazo específico.
        </p>
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {cadastros.prazosPorPrioridade.map((prazo) => (
            <li
              key={prazo.id}
              className={`px-3 py-2.5 flex items-center gap-2 ${
                prazo.ativo ? "" : "bg-slate-50 opacity-70"
              }`}
            >
              <span className="flex-1 min-w-0 text-xs font-bold text-slate-900 truncate">
                {nomePrioridade(prazo.prioridade)}
                {!prazo.ativo && (
                  <span className="ml-2 text-[10px] font-semibold uppercase text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded">
                    Inativo
                  </span>
                )}
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-500 shrink-0">
                <input
                  key={`${prazo.id}-${prazo.minutos}`}
                  type="number"
                  min="0"
                  step="0.5"
                  defaultValue={prazo.minutos / 60}
                  onBlur={(e) => {
                    const minutos = horasParaMinutos(e.target.value);
                    if (minutos != null && minutos !== prazo.minutos) {
                      atualizarPrazoPrioridade(prazo, minutos);
                    }
                  }}
                  aria-label={`Prazo em horas para prioridade ${nomePrioridade(prazo.prioridade)}`}
                  className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
                />
                <span>h</span>
              </label>
              <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">
                {formatarPrazo(prazo.minutos)}
              </span>
              <button
                type="button"
                onClick={() => alternarAtivoPrioridade(prazo)}
                title={prazo.ativo ? "Desativar" : "Ativar"}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                  prazo.ativo
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                }`}
              >
                {prazo.ativo ? "Ativo" : "Inativo"}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Por Prioridade e Categoria
        </h4>
        <p className="text-[11px] text-slate-500">
          Prazo específico para uma combinação de prioridade e categoria. Ele
          tem preferência sobre o prazo só da prioridade.
        </p>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Prioridade *
              </label>
              <select
                value={prioridadeDraft}
                onChange={(e) => {
                  setPrioridadeDraft(e.target.value);
                  if (erro) setErro(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
              >
                <option value="">Selecionar...</option>
                {prioridadesAtivas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Categoria *
              </label>
              <select
                value={categoriaDraft}
                onChange={(e) => {
                  setCategoriaDraft(e.target.value);
                  if (erro) setErro(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
              >
                <option value="">Selecionar...</option>
                {categoriasAtivas.map((c) => (
                  <option key={c.id} value={c.nome}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Prazo (horas) *
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={horasDraft}
                onChange={(e) => {
                  setHorasDraft(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="Ex.: 2"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          {erro && (
            <p className="text-xs text-rose-600 font-medium">{erro}</p>
          )}
          <button
            type="button"
            onClick={adicionarPrazoEspecifico}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={14} />
            <span>Adicionar prazo</span>
          </button>
        </div>

        {cadastros.prazosPorPrioridadeCategoria.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
            Nenhum prazo específico cadastrado. Sem ele, vale o prazo da
            prioridade.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {cadastros.prazosPorPrioridadeCategoria.map((prazo) => (
              <li
                key={prazo.id}
                className={`px-3 py-2.5 flex items-center gap-2 ${
                  prazo.ativo ? "" : "bg-slate-50 opacity-70"
                }`}
              >
                <span className="flex-1 min-w-0 text-xs font-bold text-slate-900 truncate">
                  {nomePrioridade(prazo.prioridade)} · {prazo.categoria}
                  {!prazo.ativo && (
                    <span className="ml-2 text-[10px] font-semibold uppercase text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded">
                      Inativo
                    </span>
                  )}
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-500 shrink-0">
                  <input
                    key={`${prazo.id}-${prazo.minutos}`}
                    type="number"
                    min="0"
                    step="0.5"
                    defaultValue={prazo.minutos / 60}
                    onBlur={(e) => {
                      const minutos = horasParaMinutos(e.target.value);
                      if (minutos != null && minutos !== prazo.minutos) {
                        atualizarPrazoEspecifico(prazo, minutos);
                      }
                    }}
                    aria-label={`Prazo em horas para ${nomePrioridade(prazo.prioridade)} e ${prazo.categoria}`}
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
                  />
                  <span>h</span>
                </label>
                <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">
                  {formatarPrazo(prazo.minutos)}
                </span>
                <button
                  type="button"
                  onClick={() => alternarAtivoEspecifico(prazo)}
                  title={prazo.ativo ? "Desativar" : "Ativar"}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                    prazo.ativo
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                      : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                  }`}
                >
                  {prazo.ativo ? "Ativo" : "Inativo"}
                </button>
                {idParaExcluir === prazo.id ? (
                  <span className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          ...cadastros,
                          prazosPorPrioridadeCategoria:
                            cadastros.prazosPorPrioridadeCategoria.filter(
                              (p) => p.id !== prazo.id,
                            ),
                        });
                        setIdParaExcluir(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setIdParaExcluir(null)}
                      className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      Voltar
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIdParaExcluir(prazo.id)}
                    title="Excluir"
                    aria-label={`Excluir prazo de ${nomePrioridade(prazo.prioridade)} e ${prazo.categoria}`}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
