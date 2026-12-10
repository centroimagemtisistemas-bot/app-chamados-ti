// Cadastro de Prioridade — rótulos das prioridades do chamado.
//
// Os códigos são fixos (baixa, media, alta). Aqui só dá para renomear
// o rótulo e ativar/desativar; não dá para incluir nem excluir prioridade.

import type { Cadastros, PrioridadeCadastro } from "../../types/cadastros";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroPrioridades({ cadastros, onChange }: Props) {
  return (
    <CadastroCrud<PrioridadeCadastro>
      titulo="Prioridade"
      descricao="Rótulos das prioridades do chamado. O código de cada prioridade é fixo e não pode ser criado nem excluído."
      itens={cadastros.prioridades}
      campos={[]}
      permitirAdicionar={false}
      permitirExcluir={false}
      renderDetalhe={(item) => `Código: ${item.id}`}
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          prioridades: cadastros.prioridades.map((p) =>
            p.id === item.id ? item : p,
          ),
        })
      }
      aoExcluir={() => undefined}
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          prioridades: cadastros.prioridades.map((p) =>
            p.id === id ? { ...p, ativo: !p.ativo } : p,
          ),
        })
      }
    />
  );
}
