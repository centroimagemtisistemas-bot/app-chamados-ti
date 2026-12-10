// Cadastro de Setor — setores da empresa (Recepção, Laudos, etc.).
// Os setores ativos aparecem como sugestão na Ficha TI e na abertura
// de chamado em nome de outra pessoa.

import type { Cadastros, SetorCadastro } from "../../types/cadastros";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroSetores({ cadastros, onChange }: Props) {
  const unidadesAtivas = cadastros.unidades
    .filter((u) => u.ativo)
    .map((u) => u.nome);

  return (
    <CadastroCrud<SetorCadastro>
      titulo="Setor"
      descricao="Setores da empresa. Deixe a unidade em branco quando o setor existir em mais de uma unidade."
      itens={cadastros.setores}
      textoNovo="Novo setor"
      campos={[
        {
          chave: "unidade",
          rotulo: "Unidade",
          tipo: "selecao",
          opcoes: unidadesAtivas,
        },
      ]}
      renderDetalhe={(item) => item.unidade || "Todas as unidades"}
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          setores: cadastros.setores.some((s) => s.id === item.id)
            ? cadastros.setores.map((s) => (s.id === item.id ? item : s))
            : [...cadastros.setores, item],
        })
      }
      aoExcluir={(id) =>
        onChange({
          ...cadastros,
          setores: cadastros.setores.filter((s) => s.id !== id),
        })
      }
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          setores: cadastros.setores.map((s) =>
            s.id === id ? { ...s, ativo: !s.ativo } : s,
          ),
        })
      }
    />
  );
}
