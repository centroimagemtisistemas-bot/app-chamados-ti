// Cadastro de Categoria — categorias usadas para classificar o chamado.
// As categorias ativas aparecem na Ficha TI e nos filtros.

import type { Cadastros, CategoriaCadastro } from "../../types/cadastros";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroCategorias({ cadastros, onChange }: Props) {
  return (
    <CadastroCrud<CategoriaCadastro>
      titulo="Categoria"
      descricao="Categorias de classificação do chamado. Só as ativas aparecem na Ficha TI e nos filtros."
      itens={cadastros.categorias}
      textoNovo="Nova categoria"
      campos={[]}
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          categorias: cadastros.categorias.some((c) => c.id === item.id)
            ? cadastros.categorias.map((c) => (c.id === item.id ? item : c))
            : [...cadastros.categorias, item],
        })
      }
      aoExcluir={(id) =>
        onChange({
          ...cadastros,
          categorias: cadastros.categorias.filter((c) => c.id !== id),
        })
      }
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          categorias: cadastros.categorias.map((c) =>
            c.id === id ? { ...c, ativo: !c.ativo } : c,
          ),
        })
      }
    />
  );
}
