// Cadastro de Equipamento — equipamentos, sistemas e patrimônios.
// Os equipamentos ativos aparecem como sugestão no campo
// "Equipamento / Patrimônio / IP" da Ficha TI.

import type { Cadastros, EquipamentoCadastro } from "../../types/cadastros";
import { TIPOS_EQUIPAMENTO } from "../../utils/cadastrosStore";
import { CadastroCrud } from "./cadastroShared";

interface Props {
  cadastros: Cadastros;
  onChange: (next: Cadastros) => void;
}

export function CadastroEquipamentos({ cadastros, onChange }: Props) {
  const unidadesAtivas = cadastros.unidades
    .filter((u) => u.ativo)
    .map((u) => u.nome);
  const setoresAtivos = cadastros.setores
    .filter((s) => s.ativo)
    .map((s) => s.nome);

  return (
    <CadastroCrud<EquipamentoCadastro>
      titulo="Equipamento"
      descricao="Equipamentos, sistemas e patrimônios. Só os ativos aparecem como sugestão na Ficha TI."
      itens={cadastros.equipamentos}
      textoNovo="Novo equipamento"
      campos={[
        {
          chave: "tipo",
          rotulo: "Tipo",
          tipo: "selecao",
          opcoes: TIPOS_EQUIPAMENTO,
          obrigatorio: true,
        },
        {
          chave: "unidade",
          rotulo: "Unidade",
          tipo: "selecao",
          opcoes: unidadesAtivas,
        },
        {
          chave: "setor",
          rotulo: "Setor",
          tipo: "selecao",
          opcoes: setoresAtivos,
        },
      ]}
      renderDetalhe={(item) =>
        [item.tipo, item.unidade, item.setor].filter(Boolean).join(" · ")
      }
      aoSalvar={(item) =>
        onChange({
          ...cadastros,
          equipamentos: cadastros.equipamentos.some((e) => e.id === item.id)
            ? cadastros.equipamentos.map((e) => (e.id === item.id ? item : e))
            : [...cadastros.equipamentos, item],
        })
      }
      aoExcluir={(id) =>
        onChange({
          ...cadastros,
          equipamentos: cadastros.equipamentos.filter((e) => e.id !== id),
        })
      }
      aoAlternarAtivo={(id) =>
        onChange({
          ...cadastros,
          equipamentos: cadastros.equipamentos.map((e) =>
            e.id === id ? { ...e, ativo: !e.ativo } : e,
          ),
        })
      }
    />
  );
}
