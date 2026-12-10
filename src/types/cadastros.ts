// Tipos dos cadastros da área da TI.
//
// Cada cadastro tem o seu próprio arquivo em
// src/components/cadastros/Cadastro<Nome>.tsx. Para criar um novo cadastro,
// crie a interface aqui, acrescente o array em `Cadastros`, semeie os
// valores iniciais em src/utils/cadastros.ts e crie o componente.

export type PerfilUsuario = "TI" | "Solicitante" | "Diretor";

export interface UsuarioCadastro {
  id: string;
  nome: string;
  perfil: PerfilUsuario;
  unidade: string;
  ativo: boolean;
}

// O `id` da situação é o código fixo de TicketStatus
// (src/types/ticket.ts). O cadastro permite renomear o rótulo e
// ativar/desativar, mas não criar um código novo, porque o fluxo de
// atendimento (tempos, transições) depende desses códigos.
export interface SituacaoCadastro {
  id: string;
  nome: string;
  ativo: boolean;
}

// O `id` da prioridade é o código fixo de TicketPriority
// ('baixa' | 'media' | 'alta'). Vale a mesma regra da situação:
// renomear e ativar/desativar, sem criar código novo.
export interface PrioridadeCadastro {
  id: string;
  nome: string;
  ativo: boolean;
}

export interface CategoriaCadastro {
  id: string;
  nome: string;
  ativo: boolean;
}

export interface UnidadeCadastro {
  id: string;
  nome: string;
  cidade: string;
  ativo: boolean;
}

export interface SetorCadastro {
  id: string;
  nome: string;
  unidade: string;
  ativo: boolean;
}

export interface EquipamentoCadastro {
  id: string;
  nome: string;
  tipo: string;
  unidade: string;
  setor: string;
  ativo: boolean;
}

export interface Cadastros {
  usuarios: UsuarioCadastro[];
  situacoes: SituacaoCadastro[];
  prioridades: PrioridadeCadastro[];
  categorias: CategoriaCadastro[];
  unidades: UnidadeCadastro[];
  setores: SetorCadastro[];
  equipamentos: EquipamentoCadastro[];
}

export type SecaoCadastro =
  | "usuarios"
  | "situacoes"
  | "prioridades"
  | "categorias"
  | "unidades"
  | "setores"
  | "equipamentos";
