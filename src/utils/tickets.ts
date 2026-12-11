// Utilitários de chamados: geração de código e de IDs.
//
// O código do chamado é o identificador visível (#NNNN). Há um único
// gerador para os dois pontos de criação (visão do usuário e TI): lê
// o maior número entre os códigos existentes e o último número usado
// (guardado no localStorage), e gera o próximo. Um número nunca é
// reutilizado, mesmo que o chamado seja apagado.

import type { Ticket } from "../types/ticket";

const ULTIMO_CODIGO_KEY = "whatshelp_ultimo_codigo_v1";

function extrairNumeroCodigo(code?: string): number {
  if (!code) return 0;
  const digitos = code.replace(/\D/g, "");
  const n = Number.parseInt(digitos, 10);
  return Number.isNaN(n) ? 0 : n;
}

function lerUltimoCodigoUsado(): number {
  try {
    const raw = localStorage.getItem(ULTIMO_CODIGO_KEY);
    if (!raw) return 0;
    const n = Number.parseInt(raw, 10);
    return Number.isNaN(n) ? 0 : Math.max(0, n);
  } catch {
    return 0;
  }
}

function salvarUltimoCodigoUsado(numero: number): void {
  try {
    localStorage.setItem(ULTIMO_CODIGO_KEY, String(numero));
  } catch {
    // Ignora falha de armazenamento
  }
}

/** Próximo código de chamado, formato #NNNN. Nunca reutiliza número. */
export function gerarCodigoChamado(tickets: Ticket[]): string {
  let maior = lerUltimoCodigoUsado();
  for (const t of tickets) {
    maior = Math.max(maior, extrairNumeroCodigo(t.code));
  }
  const proximo = maior + 1;
  salvarUltimoCodigoUsado(proximo);
  return `#${String(proximo).padStart(4, "0")}`;
}

/** ID interno único (não é o código visível do chamado). */
export function gerarId(prefixo = "id"): string {
  return `${prefixo}-${crypto.randomUUID()}`;
}
