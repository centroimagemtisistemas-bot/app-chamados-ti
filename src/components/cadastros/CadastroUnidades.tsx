// Cadastro de Unidade — unidades da empresa (Viçosa e Ponte Nova).
// As unidades ativas aparecem nos filtros, na Ficha TI e na abertura
// de chamado em nome de outra pessoa.

import type { Cadastros, UnidadeCadastro } from "../../types/cadastros";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroUnidades({ cadastros, onChange }: Props) {
  return (
    <CadastroCrud<UnidadeCadastro>
      titulo="Unidade"
      descricao="Unidades da empresa. Só as ativas aparecem nos filtros e nos formulários da TI."
      itens={cadastros.unidades}
      textoNovo="Nova unidade"
      campos={[
        {
          chave: "cidade",
          rotulo: "Cidade",
          placeholder: "Ex.: Viçosa-MG",
        },
      ]}
      renderDetalhe={(item) => item.cidade || "Sem cidade informada"}
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          unidades: cadastros.unidades.some((u) => u.id === item.id)
            ? cadastros.unidades.map((u) => (u.id === item.id ? item : u))
            : [...cadastros.unidades, item],
        })
      }
      aoExcluir={(id) =>
        onChange({
          ...cadastros,
          unidades: cadastros.unidades.filter((u) => u.id !== id),
        })
      }
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          unidades: cadastros.unidades.map((u) =>
            u.id === id ? { ...u, ativo: !u.ativo } : u,
          ),
        })
      }
    />
  );
}
