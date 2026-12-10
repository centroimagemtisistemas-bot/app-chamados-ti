// Cadastro de Usuários — quem pode ser técnico, solicitante ou diretor.
// Os usuários com perfil TI e ativos alimentam a lista de técnicos da TI.

import type { Cadastros, UsuarioCadastro } from "../../types/cadastros";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroUsuarios({ cadastros, onChange }: Props) {
  const unidadesAtivas = cadastros.unidades
    .filter((u) => u.ativo)
    .map((u) => u.nome);

  return (
    <CadastroCrud<UsuarioCadastro>
      titulo="Usuários"
      descricao="Pessoas que usam o sistema. Só usuários com perfil TI aparecem como técnicos para assumir chamados."
      itens={cadastros.usuarios}
      textoNovo="Novo usuário"
      campos={[
        {
          chave: "perfil",
          rotulo: "Perfil",
          tipo: "selecao",
          opcoes: ["TI", "Solicitante", "Diretor"],
          obrigatorio: true,
        },
        {
          chave: "unidade",
          rotulo: "Unidade",
          tipo: "selecao",
          opcoes: unidadesAtivas,
        },
      ]}
      renderDetalhe={(item) => (
        <>
          {item.perfil}
          {item.unidade ? ` · ${item.unidade}` : ""}
        </>
      )}
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          usuarios: cadastros.usuarios.some((u) => u.id === item.id)
            ? cadastros.usuarios.map((u) => (u.id === item.id ? item : u))
            : [...cadastros.usuarios, item],
        })
      }
      aoExcluir={(id) =>
        onChange({
          ...cadastros,
          usuarios: cadastros.usuarios.filter((u) => u.id !== id),
        })
      }
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          usuarios: cadastros.usuarios.map((u) =>
            u.id === id ? { ...u, ativo: !u.ativo } : u,
          ),
        })
      }
    />
  );
}
