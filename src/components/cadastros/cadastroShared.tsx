// Componente genérico de CRUD usado por todos os cadastros da TI.
//
// Cada cadastro (Usuários, Categorias, Unidades...) é só uma chamada a
// este componente, com os seus campos. Para mudar a aparência da lista,
// do formulário ou da confirmação de exclusão, mexa só aqui.

import { useMemo, useState, type ReactNode } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { gerarIdCadastro } from "../../utils/cadastrosStore";

export interface CampoCadastro {
  chave: string;
  rotulo: string;
  placeholder?: string;
  tipo?: "texto" | "selecao";
  opcoes?: string[];
  obrigatorio?: boolean;
}

export interface ItemCadastroBase {
  id: string;
  nome: string;
  ativo: boolean;
}

// Os campos extras de cada cadastro (perfil, unidade, tipo...) são
// acessados por chave através deste helper, para os tipos de cada
// cadastro não precisarem de índice genérico.
function campoValor(item: ItemCadastroBase, chave: string): string {
  const valor = (item as unknown as Record<string, string | boolean>)[chave];
  return typeof valor === "string" ? valor : "";
}

interface CadastroCrudProps<T extends ItemCadastroBase> {
  titulo: string;
  descricao: string;
  itens: T[];
  campos: CampoCadastro[];
  textoNovo?: string;
  /** Situação e Prioridade não permitem incluir nem excluir (códigos fixos). */
  permitirAdicionar?: boolean;
  permitirExcluir?: boolean;
  aoSalvar: (item: T) => void;
  aoExcluir: (id: string) => void;
  aoAlternarAtivo: (id: string) => void;
  renderDetalhe?: (item: T) => ReactNode;
}

type ValoresFormulario = Record<string, string>;

function valoresIniciais(
  item: ItemCadastroBase | null,
  campos: CampoCadastro[],
): ValoresFormulario {
  const valores: ValoresFormulario = { nome: item?.nome ?? "" };
  for (const campo of campos) {
    valores[campo.chave] = item ? campoValor(item, campo.chave) : "";
  }
  return valores;
}

export function CadastroCrud<T extends ItemCadastroBase>({
  titulo,
  descricao,
  itens,
  campos,
  textoNovo = "Novo item",
  permitirAdicionar = true,
  permitirExcluir = true,
  aoSalvar,
  aoExcluir,
  aoAlternarAtivo,
  renderDetalhe,
}: CadastroCrudProps<T>) {
  const [busca, setBusca] = useState("");
  const [itemEmEdicao, setItemEmEdicao] = useState<T | "novo" | null>(null);
  const [valores, setValores] = useState<ValoresFormulario>({});
  const [erro, setErro] = useState<string | null>(null);
  const [idParaExcluir, setIdParaExcluir] = useState<string | null>(null);

  const itensFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return itens;
    return itens.filter((item) => {
      const texto = [
        item.nome,
        ...campos.map((c) => campoValor(item, c.chave)),
      ]
        .join(" ")
        .toLowerCase();
      return texto.includes(q);
    });
  }, [itens, busca, campos]);

  const abrirNovo = () => {
    setItemEmEdicao("novo");
    setValores(valoresIniciais(null, campos));
    setErro(null);
  };

  const abrirEdicao = (item: T) => {
    setItemEmEdicao(item);
    setValores(valoresIniciais(item, campos));
    setErro(null);
  };

  const fecharFormulario = () => {
    setItemEmEdicao(null);
    setErro(null);
  };

  const confirmarSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    const nome = (valores.nome ?? "").trim();
    if (!nome) {
      setErro("Informe o nome.");
      return;
    }
    for (const campo of campos) {
      if (campo.obrigatorio && !(valores[campo.chave] ?? "").trim()) {
        setErro(`Informe: ${campo.rotulo}.`);
        return;
      }
    }

    if (itemEmEdicao === "novo") {
      aoSalvar({
        id: gerarIdCadastro(),
        nome,
        ativo: true,
        ...Object.fromEntries(
          campos.map((c) => [c.chave, (valores[c.chave] ?? "").trim()]),
        ),
      } as T);
    } else if (itemEmEdicao) {
      aoSalvar({
        ...itemEmEdicao,
        nome,
        ...Object.fromEntries(
          campos.map((c) => [c.chave, (valores[c.chave] ?? "").trim()]),
        ),
      } as T);
    }
    fecharFormulario();
  };

  const ativos = itens.filter((i) => i.ativo).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">{titulo}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{descricao}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {itens.length} {itens.length === 1 ? "item" : "itens"} · {ativos}{" "}
            {ativos === 1 ? "ativo" : "ativos"}
          </p>
        </div>
        {permitirAdicionar && (
          <button
            type="button"
            onClick={abrirNovo}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            <Plus size={14} />
            <span>{textoNovo}</span>
          </button>
        )}
      </div>

      <div className="relative">
        <Search
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={`Buscar em ${titulo.toLowerCase()}...`}
          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
        />
      </div>

      {itensFiltrados.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
          {busca.trim()
            ? "Nenhum item encontrado com essa busca."
            : "Nenhum item cadastrado ainda."}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {itensFiltrados.map((item) => (
            <li
              key={item.id}
              className={`px-3 py-2.5 flex items-center gap-2 ${
                item.ativo ? "" : "bg-slate-50 opacity-70"
              }`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {item.nome}
                  {!item.ativo && (
                    <span className="ml-2 text-[10px] font-semibold uppercase text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded">
                      Inativo
                    </span>
                  )}
                </p>
                {renderDetalhe ? (
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {renderDetalhe(item)}
                  </div>
                ) : (
                  campos.some((c) => campoValor(item, c.chave).trim()) && (
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {campos
                        .map((c) => campoValor(item, c.chave).trim())
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={() => aoAlternarAtivo(item.id)}
                title={item.ativo ? "Desativar" : "Ativar"}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                  item.ativo
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                }`}
              >
                {item.ativo ? "Ativo" : "Inativo"}
              </button>

              <button
                type="button"
                onClick={() => abrirEdicao(item)}
                title="Editar"
                aria-label={`Editar ${item.nome}`}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 shrink-0 cursor-pointer"
              >
                <Pencil size={14} />
              </button>

              {permitirExcluir &&
                (idParaExcluir === item.id ? (
                  <span className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        aoExcluir(item.id);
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
                    onClick={() => setIdParaExcluir(item.id)}
                    title="Excluir"
                    aria-label={`Excluir ${item.nome}`}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}

      {itemEmEdicao && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <h3 className="font-semibold text-sm">
                {itemEmEdicao === "novo" ? textoNovo : `Editar: ${itemEmEdicao.nome}`}
              </h3>
              <button
                type="button"
                onClick={fecharFormulario}
                aria-label="Fechar formulário"
                className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={confirmarSalvar} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome *
                </label>
                <input
                  type="text"
                  value={valores.nome ?? ""}
                  onChange={(e) => {
                    setValores((v) => ({ ...v, nome: e.target.value }));
                    if (erro) setErro(null);
                  }}
                  placeholder="Nome do item"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  autoFocus
                />
              </div>

              {campos.map((campo) =>
                campo.tipo === "selecao" ? (
                  <div key={campo.chave}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {campo.rotulo}
                      {campo.obrigatorio ? " *" : ""}
                    </label>
                    <select
                      value={valores[campo.chave] ?? ""}
                      onChange={(e) => {
                        setValores((v) => ({
                          ...v,
                          [campo.chave]: e.target.value,
                        }));
                        if (erro) setErro(null);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600"
                    >
                      <option value="">Selecionar</option>
                      {(campo.opcoes ?? []).map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {opcao}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div key={campo.chave}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {campo.rotulo}
                      {campo.obrigatorio ? " *" : ""}
                    </label>
                    <input
                      type="text"
                      value={valores[campo.chave] ?? ""}
                      onChange={(e) => {
                        setValores((v) => ({
                          ...v,
                          [campo.chave]: e.target.value,
                        }));
                        if (erro) setErro(null);
                      }}
                      placeholder={campo.placeholder ?? ""}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                ),
              )}

              {erro && (
                <p className="text-xs text-rose-600 font-medium">{erro}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={fecharFormulario}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
