// Seções da aba Cadastros da área da TI.
//
// Fica num arquivo próprio (sem componente) porque a barra lateral da
// TI também usa esta lista para os subitens de Cadastros.

import {
  Building2,
  Clock,
  Flag,
  FolderKanban,
  Layers,
  ListChecks,
  Monitor,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { SecaoCadastro } from "../../types/cadastros";

export const SECOES_CADASTRO: {
  id: SecaoCadastro;
  label: string;
  descricao: string;
  Icon: LucideIcon;
}[] = [
  {
    id: "usuarios",
    label: "Usuários",
    descricao: "Quem usa o sistema",
    Icon: Users,
  },
  {
    id: "situacoes",
    label: "Situação",
    descricao: "Rótulos das situações",
    Icon: ListChecks,
  },
  {
    id: "prioridades",
    label: "Prioridade",
    descricao: "Rótulos das prioridades",
    Icon: Flag,
  },
  {
    id: "categorias",
    label: "Categoria",
    descricao: "Classificação do chamado",
    Icon: FolderKanban,
  },
  {
    id: "unidades",
    label: "Unidade",
    descricao: "Unidades da empresa",
    Icon: Building2,
  },
  {
    id: "setores",
    label: "Setor",
    descricao: "Setores da empresa",
    Icon: Layers,
  },
  {
    id: "equipamentos",
    label: "Equipamento",
    descricao: "Equipamentos e sistemas",
    Icon: Monitor,
  },
  {
    id: "prazos",
    label: "Prazos",
    descricao: "Tempo de resolução (SLA)",
    Icon: Clock,
  },
];
