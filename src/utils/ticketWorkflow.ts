import type { Ticket, TicketStatus } from '../types/ticket';

export function isTiRoutePath(): boolean {
  const pathname = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.toLowerCase();
  return pathname.endsWith('/ti') || hash === '#/ti' || hash.startsWith('#/ti/');
}

export function navigateToRoute(mode: 'user' | 'ti'): void {
  const basePath = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const targetPath = mode === 'ti' ? `${basePath}/ti` : `${basePath}/`;
  window.history.pushState({ viewMode: mode }, '', targetPath);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function toDatetimeLocalValue(isoOrDateStr?: string): string {
  if (!isoOrDateStr) return '';
  const parsed = new Date(isoOrDateStr);
  if (Number.isNaN(parsed.getTime())) return '';

  const offsetMs = parsed.getTimezoneOffset() * 60_000;
  const localDate = new Date(parsed.getTime() - offsetMs);
  return localDate.toISOString().slice(0, 16);
}

export function fromDatetimeLocalValue(localValue: string): string | undefined {
  if (!localValue) return undefined;
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export function applyStatusTransitionTimestamps(
  ticket: Ticket,
  nextStatus: TicketStatus,
  nowIso: string = new Date().toISOString()
): Ticket {
  const prevStatus = ticket.status;
  if (prevStatus === nextStatus) return ticket;

  const nowMs = new Date(nowIso).getTime();
  let startedAt = ticket.startedAt;
  let waitingUserSince = ticket.waitingUserSince;
  let pausedDurationMs = ticket.pausedDurationMs ?? 0;
  let resolvedAt = ticket.resolvedAt;

  // Se estava aguardando usuário e saiu desse estado, acumula o tempo de espera
  if (prevStatus === 'aguardando_usuario' && waitingUserSince) {
    const waitingMs = Math.max(0, nowMs - new Date(waitingUserSince).getTime());
    pausedDurationMs += waitingMs;
    waitingUserSince = undefined;
  }

  if (nextStatus === 'em_atendimento') {
    if (!startedAt) {
      startedAt = nowIso;
    }
    resolvedAt = undefined;
  } else if (nextStatus === 'aguardando_usuario') {
    if (!startedAt) {
      startedAt = nowIso;
    }
    waitingUserSince = nowIso;
  } else if (nextStatus === 'resolvido' || nextStatus === 'cancelado') {
    if (!startedAt) {
      startedAt = nowIso;
    }
    resolvedAt = nowIso;
  } else if (nextStatus === 'aberto') {
    resolvedAt = undefined;
  }

  return {
    ...ticket,
    status: nextStatus,
    startedAt,
    waitingUserSince,
    pausedDurationMs,
    resolvedAt
  };
}

export function formatDurationFromMs(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return '0min';
  const totalMinutes = Math.round(durationMs / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}