// Aba de Cadastros da área da TI.
//
// A navegação entre os cadastros vive na barra lateral (desktop) e nas
// pílulas no topo desta tela (celular). Cada cadastro é um arquivo
// próprio em src/components/cadastros/Cadastro<Nome>.tsx e todos usam o
// CRUD genérico de ./cadastroShared.tsx.

import { Database } from "lucide-react";
import type { Cadastros, SecaoCadastro } from "../../types/cadastros";
import { SECOES_CADASTRO } from "./secoesCadastro";
import { CadastroUsuarios } from "./CadastroUsuarios";
import { CadastroSituacoes } from "./CadastroSituacoes";
import { CadastroPrioridades } from "./CadastroPrioridades";
import { CadastroCategorias } from "./CadastroCategorias";
import { CadastroUnidades } from "./CadastroUnidades";
import { CadastroSetores } from "./CadastroSetores";
import { CadastroEquipamentos } from "./CadastroEquipamentos";
import { CadastroPrazos } from "./CadastroPrazos";

interface TiCadastrosProps {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
  secao: SecaoCadastro;
  onChangeSecao: (secao: SecaoCadastro) => void;
  onCarregarDemonstracao?: () => void;
}

export function TiCadastros({
  cadastros,
  onChange,
  secao,
  onChangeSecao,
  onCarregarDemonstracao,
}: TiCadastrosProps) {
  const secaoAtiva =
    SECOES_CADASTRO.find((s) => s.id === secao) ?? SECOES_CADASTRO[0];

  return (
    <div className="app-scroll-area flex-1 min-h-0 overflow-y-auto bg-slate-100 p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-4 pb-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Cadastros
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Listas usadas em todo o sistema: filtros, Ficha TI e abertura de
            chamados. O que for desativado some das sugestões, mas os
            chamados antigos não mudam.
          </p>

          <div className="app-scroll-area flex items-center gap-1.5 overflow-x-auto no-scrollbar mt-3 pb-0.5">
            {SECOES_CADASTRO.map(({ id, label, Icon }) => {
              const active = id === secao;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeSecao(id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {onCarregarDemonstracao && (
          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-amber-900 flex items-center gap-1.5">
                <Database size={15} />
                Dados de demonstração
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Carrega os 32 chamados de exemplo, substituindo a lista
                atual. Use para testar ou apresentar o sistema.
              </p>
            </div>
            <button
              type="button"
              onClick={onCarregarDemonstracao}
              className="px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 active:scale-95 transition cursor-pointer shrink-0"
            >
              Carregar dados de demonstração
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs">
          {secaoAtiva.id === "usuarios" && (
            <CadastroUsuarios cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "situacoes" && (
            <CadastroSituacoes cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "prioridades" && (
            <CadastroPrioridades cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "categorias" && (
            <CadastroCategorias cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "unidades" && (
            <CadastroUnidades cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "setores" && (
            <CadastroSetores cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "equipamentos" && (
            <CadastroEquipamentos cadastros={cadastros} onChange={onChange} />
          )}
          {secaoAtiva.id === "prazos" && (
            <CadastroPrazos cadastros={cadastros} onChange={onChange} />
          )}
        </div>
      </div>
    </div>
  );
}
