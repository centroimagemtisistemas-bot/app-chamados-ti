// Sessão do login do WhatsHelp (demonstração, sem backend).
//
// Com "Lembrar de mim" marcado, a sessão fica no localStorage e
// sobrevive ao fechar o navegador; sem marcar, fica no sessionStorage
// e some ao fechar a aba. Quando houver backend, só estas funções
// precisam mudar.

export interface Sessao {
  nome: string;
  email: string;
  logadoEm: string;
}

const SESSAO_STORAGE_KEY = "whatshelp_sessao_v1";

function lerSessao(): Sessao | null {
  for (const store of [localStorage, sessionStorage]) {
    try {
      const raw = store.getItem(SESSAO_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Sessao;
      if (parsed?.email) return parsed;
    } catch {
      // Ignora sessão inválida
    }
  }
  return null;
}

export function carregarSessao(): Sessao | null {
  try {
    return lerSessao();
  } catch {
    return null;
  }
}

export function salvarSessao(
  dados: { nome: string; email: string },
  lembrar: boolean,
): Sessao {
  const sessao: Sessao = {
    nome: dados.nome,
    email: dados.email,
    logadoEm: new Date().toISOString(),
  };
  try {
    if (lembrar) {
      sessionStorage.removeItem(SESSAO_STORAGE_KEY);
      localStorage.setItem(SESSAO_STORAGE_KEY, JSON.stringify(sessao));
    } else {
      localStorage.removeItem(SESSAO_STORAGE_KEY);
      sessionStorage.setItem(SESSAO_STORAGE_KEY, JSON.stringify(sessao));
    }
  } catch {
    // Ignora falha de armazenamento
  }
  return sessao;
}

export function limparSessao(): void {
  try {
    localStorage.removeItem(SESSAO_STORAGE_KEY);
    sessionStorage.removeItem(SESSAO_STORAGE_KEY);
  } catch {
    // Ignora falha de armazenamento
  }
}
