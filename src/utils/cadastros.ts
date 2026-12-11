// Persistência e valores iniciais dos cadastros da área da TI.
//
// Os cadastros ficam salvos no localStorage do navegador, na mesma chave
// em que os chamados ficam (`whatshelp_tickets_v1` é a dos chamados; esta
// aqui é só dos cadastros). Quando o backend existir, este arquivo é o
// lugar certo para trocar o localStorage pela chamada à API: só
// `carregarCadastros` e `salvarCadastros` precisam mudar.

import type {
  Cadastros,
  EquipamentoCadastro,
} from "../types/cadastros";

export const CADASTROS_STORAGE_KEY = "whatshelp_cadastros_v1";

export function gerarIdCadastro(): string {
  return `cad-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const TIPO_EQUIPAMENTO_OPCOES = [
  "Computador",
  "Impressora",
  "Equipamento de imagem",
  "Rede",
  "Software / Sistema",
  "Servidor",
  "Outro",
];

export const TIPOS_EQUIPAMENTO = TIPO_EQUIPAMENTO_OPCOES;

export const PERFIS_USUARIO = ["TI", "Solicitante", "Diretor"] as const;

function inferirTipoEquipamento(nome: string): string {
  const n = nome.toLowerCase();
  if (n.includes("impressora") || n.includes("zebra")) return "Impressora";
  if (
    n.includes("tomógrafo") ||
    n.includes("mamógrafo") ||
    n.includes("console rx") ||
    n.includes("estação rm") ||
    n.includes("estação do")
  )
    return "Equipamento de imagem";
  if (
    n.includes("ap unifi") ||
    n.includes("vpn") ||
    n.includes("telefone ip")
  )
    return "Rede";
  if (n.includes("servidor")) return "Servidor";
  if (
    n.includes("animati") ||
    n.includes("x-clinic") ||
    n.includes("sistema financeiro") ||
    n.includes("portal de resultados") ||
    n.includes("e-mail") ||
    n.includes("pasta compartilhada")
  )
    return "Software / Sistema";
  if (
    n.includes("computador") ||
    n.includes("notebook") ||
    n.includes("teclado") ||
    n.includes("mouse") ||
    n.includes("monitor") ||
    n.includes("estação")
  )
    return "Computador";
  return "Outro";
}

const EQUIPAMENTOS_INICIAIS = [
  "AP UniFi – Recepção PN",
  "AP UniFi – Sala de reuniões",
  "Animati – Recepção Filial",
  "Computador – Recepção Matriz",
  "Console RX – Ponte Nova",
  "Dell OptiPlex 7010 – Laudos 2",
  "E-mail corporativo – Laudos",
  "E-mail corporativo – Laudos PN",
  "Estação DO – Filial",
  "Estação RM – Laudos",
  "HP LaserJet – Laudos",
  "Impressora – Recepção Filial",
  "Impressora US – Ponte Nova",
  "Mamógrafo – Filial",
  "Monitor LG 24\" + Notebook Dell – Agendamento",
  "Mouse – Agendamento Filial",
  "Notebook Lenovo – Recepção PN",
  "Notebook novo – Administrativo PN",
  "Pasta compartilhada – Financeiro",
  "Portal de resultados – Recepção",
  "Servidor – Administrativo",
  "Sistema financeiro – Matriz",
  "Teclado Logitech K400 – Financeiro",
  "Telefone IP – Recepção Filial",
  "Tomógrafo – Sala TC",
  "VPN – Administrativo",
  "VPN – Laudos PN",
  "X-Clinic – Agendamento",
  "Zebra ZD421 – Recepção",
];

export function cadastrosIniciais(): Cadastros {
  return {
    usuarios: [
      {
        id: "usuario-william",
        nome: "William",
        perfil: "TI",
        unidade: "Viçosa – Matriz",
        ativo: true,
      },
      {
        id: "usuario-henrique",
        nome: "Henrique",
        perfil: "TI",
        unidade: "Viçosa – Matriz",
        ativo: true,
      },
      {
        id: "usuario-bruno",
        nome: "Bruno",
        perfil: "TI",
        unidade: "Viçosa – Matriz",
        ativo: true,
      },
    ],
    situacoes: [
      { id: "aberto", nome: "Aberto", ativo: true },
      { id: "em_atendimento", nome: "Em atendimento", ativo: true },
      { id: "aguardando_usuario", nome: "Aguardando usuário", ativo: true },
      { id: "resolvido", nome: "Resolvido", ativo: true },
      { id: "cancelado", nome: "Cancelado", ativo: true },
    ],
    prioridades: [
      { id: "baixa", nome: "Baixa", ativo: true },
      { id: "media", nome: "Média", ativo: true },
      { id: "alta", nome: "Alta", ativo: true },
    ],
    categorias: [
      "Sistemas / Software",
      "Hardware / Equipamento",
      "Impressora / Periféricos",
      "Rede / Internet / VPN",
      "Acessos / Permissões",
      "Outros",
    ].map((nome, index) => ({
      id: `categoria-${index + 1}`,
      nome,
      ativo: true,
    })),
    unidades: [
      { id: "unidade-matriz", nome: "Viçosa – Matriz", cidade: "Viçosa-MG" },
      { id: "unidade-filial", nome: "Viçosa – Filial", cidade: "Viçosa-MG" },
      { id: "unidade-ponte-nova", nome: "Ponte Nova – MG", cidade: "Ponte Nova-MG" },
    ].map((u) => ({ ...u, ativo: true })),
    setores: [
      "Recepção",
      "Laudos",
      "Tomografia",
      "Ressonância Magnética",
      "Raio-X",
      "Ultrassonografia",
      "Mamografia",
      "Densitometria Óssea",
      "Financeiro",
      "Agendamento",
      "Administrativo",
    ].map((nome, index) => ({
      id: `setor-${index + 1}`,
      nome,
      unidade: "",
      ativo: true,
    })),
    equipamentos: EQUIPAMENTOS_INICIAIS.map(
      (nome, index): EquipamentoCadastro => ({
        id: `equipamento-${index + 1}`,
        nome,
        tipo: inferirTipoEquipamento(nome),
        unidade: "",
        setor: "",
        ativo: true,
      }),
    ),
    // Prazos padrão por prioridade (sugestão inicial — ajuste na aba
    // Cadastros > Prazos): Alta 4h, Média 8h, Baixa 24h.
    prazosPorPrioridade: [
      { id: "prazo-prioridade-alta", prioridade: "alta", minutos: 240 },
      { id: "prazo-prioridade-media", prioridade: "media", minutos: 480 },
      { id: "prazo-prioridade-baixa", prioridade: "baixa", minutos: 1440 },
    ].map((p) => ({ ...p, ativo: true })),
    // Exemplos de prazo específico por prioridade e categoria. Quando
    // existe um cadastro ativo para a combinação, ele vale mais que o
    // prazo só da prioridade.
    prazosPorPrioridadeCategoria: [
      {
        id: "prazo-alta-rede",
        prioridade: "alta",
        categoria: "Rede / Internet / VPN",
        minutos: 120,
      },
      {
        id: "prazo-media-impressora",
        prioridade: "media",
        categoria: "Impressora / Periféricos",
        minutos: 240,
      },
    ].map((p) => ({ ...p, ativo: true })),
  };
}

function garantirSecoesFixas(cadastros: Cadastros): Cadastros {
  // Situação e prioridade têm códigos fixos usados pelo fluxo de
  // atendimento. Se algum código sumir do cadastro salvo, ele volta com
  // o rótulo padrão, para o sistema não quebrar.
  const padrao = cadastrosIniciais();
  const situacoes = [...cadastros.situacoes];
  for (const s of padrao.situacoes) {
    if (!situacoes.some((x) => x.id === s.id)) situacoes.push(s);
  }
  const prioridades = [...cadastros.prioridades];
  for (const p of padrao.prioridades) {
    if (!prioridades.some((x) => x.id === p.id)) prioridades.push(p);
  }
  // O prazo por prioridade também tem uma linha por prioridade. Se
  // alguma faltar no cadastro salvo, ela volta com o prazo padrão.
  const prazosPorPrioridade = [...cadastros.prazosPorPrioridade];
  for (const p of padrao.prazosPorPrioridade) {
    if (!prazosPorPrioridade.some((x) => x.prioridade === p.prioridade)) {
      prazosPorPrioridade.push(p);
    }
  }
  return { ...cadastros, situacoes, prioridades, prazosPorPrioridade };
}

export function carregarCadastros(): Cadastros {
  try {
    const raw = localStorage.getItem(CADASTROS_STORAGE_KEY);
    if (!raw) return cadastrosIniciais();
    const parsed = JSON.parse(raw) as Partial<Cadastros>;
    const padrao = cadastrosIniciais();
    const merged: Cadastros = {
      usuarios: Array.isArray(parsed.usuarios)
        ? parsed.usuarios
        : padrao.usuarios,
      situacoes: Array.isArray(parsed.situacoes)
        ? parsed.situacoes
        : padrao.situacoes,
      prioridades: Array.isArray(parsed.prioridades)
        ? parsed.prioridades
        : padrao.prioridades,
      categorias: Array.isArray(parsed.categorias)
        ? parsed.categorias
        : padrao.categorias,
      unidades: Array.isArray(parsed.unidades)
        ? parsed.unidades
        : padrao.unidades,
      setores: Array.isArray(parsed.setores)
        ? parsed.setores
        : padrao.setores,
      equipamentos: Array.isArray(parsed.equipamentos)
        ? parsed.equipamentos
        : padrao.equipamentos,
      prazosPorPrioridade: Array.isArray(parsed.prazosPorPrioridade)
        ? parsed.prazosPorPrioridade
        : padrao.prazosPorPrioridade,
      prazosPorPrioridadeCategoria: Array.isArray(
        parsed.prazosPorPrioridadeCategoria,
      )
        ? parsed.prazosPorPrioridadeCategoria
        : padrao.prazosPorPrioridadeCategoria,
    };
    return garantirSecoesFixas(merged);
  } catch {
    return cadastrosIniciais();
  }
}

export function salvarCadastros(cadastros: Cadastros): void {
  try {
    localStorage.setItem(CADASTROS_STORAGE_KEY, JSON.stringify(cadastros));
  } catch {
    // Armazenamento cheio ou indisponível: os cadastros continuam
    // valendo só nesta sessão.
  }
}
