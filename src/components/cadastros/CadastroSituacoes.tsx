// Cadastro de Situação — rótulos das situações do chamado.
//
// Os códigos são fixos (aberto, em_atendimento, aguardando_usuario,
// resolvido, cancelado) porque o fluxo de atendimento e os tempos
// dependem deles. Aqui só dá para renomear o rótulo e ativar/desativar;
// não dá para incluir nem excluir situação.

import type { Cadastros, SituacaoCadastro } from "../../types/cadastros";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroSituacoes({ cadastros, onChange }: Props) {
  return (
    <CadastroCrud<SituacaoCadastro>
      titulo="Situação"
      descricao="Rótulos das situações do chamado. O código de cada situação é fixo e não pode ser criado nem excluído."
      itens={cadastros.situacoes}
      campos={[]}
      permitirAdicionar={false}
      permitirExcluir={false}
      renderDetalhe={(item) => `Código: ${item.id}`}
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          situacoes: cadastros.situacoes.map((s) =>
            s.id === item.id ? item : s,
          ),
        })
      }
      aoExcluir={() => undefined}
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          situacoes: cadastros.situacoes.map((s) =>
            s.id === id ? { ...s, ativo: !s.ativo } : s,
          ),
        })
      }
    />
  );
}
