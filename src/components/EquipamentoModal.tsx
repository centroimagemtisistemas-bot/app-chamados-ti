// Modal de cadastro rápido de equipamento, aberto da Ficha TI.
//
// Quando o técnico está preenchendo o campo "Equipamento / Patrimônio
// / IP" e o equipamento ainda não existe no cadastro, ele cadastra
// aqui mesmo, sem sair da ficha: ao salvar, o equipamento entra no
// cadastro (e passa a aparecer nas sugestões) e já fica selecionado
// no chamado.

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { TIPOS_EQUIPAMENTO } from "../utils/cadastrosStore";

export interface DadosEquipamento {
  nome: string;
  tipo: string;
  unidade: string;
  setor: string;
}

interface EquipamentoModalProps {
  nomeInicial?: string;
  unidades: string[];
  setores: string[];
  nomesExistentes: string[];
  onClose: () => void;
  onSave: (dados: DadosEquipamento) => void;
}

export function EquipamentoModal({
  nomeInicial,
  unidades,
  setores,
  nomesExistentes,
  onClose,
  onSave,
}: EquipamentoModalProps) {
  const [nome, setNome] = useState(nomeInicial?.trim() ?? "");
  const [tipo, setTipo] = useState("");
  const [unidade, setUnidade] = useState("");
  const [setor, setSetor] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro("Informe o nome do equipamento.");
      return;
    }
    if (!tipo) {
      setErro("Selecione o tipo do equipamento.");
      return;
    }
    if (
      nomesExistentes.some(
        (n) => n.trim().toLowerCase() === nomeLimpo.toLowerCase(),
      )
    ) {
      setErro("Já existe um equipamento cadastrado com esse nome.");
      return;
    }
    onSave({ nome: nomeLimpo, tipo, unidade, setor });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="bg-emerald-600 text-white px-4 py-3 flex items-center justify-between">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <Plus size={16} />
            Cadastrar equipamento
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1 rounded-lg hover:bg-emerald-700 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSalvar} className="p-4 space-y-3">
          <p className="text-xs text-slate-600 leading-relaxed">
            O equipamento entra no cadastro e já fica selecionado neste
            chamado.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nome *
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                if (erro) setErro(null);
              }}
              placeholder="Ex.: Zebra Recepção · PAT-0412"
              className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo *
            </label>
            <select
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value);
                if (erro) setErro(null);
              }}
              className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600 bg-white cursor-pointer"
            >
              <option value="">Selecione o tipo</option>
              {TIPOS_EQUIPAMENTO.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unidade
              </label>
              <select
                value={unidade}
                onChange={(e) => setUnidade(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600 bg-white cursor-pointer"
              >
                <option value="">Sem unidade</option>
                {unidades.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Setor
              </label>
              <select
                value={setor}
                onChange={(e) => setSetor(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600 bg-white cursor-pointer"
              >
                <option value="">Sem setor</option>
                {setores.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {erro && (
            <p className="text-xs text-rose-600 font-medium">{erro}</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer transition"
            >
              Cadastrar e selecionar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer transition"
            >
              Voltar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
