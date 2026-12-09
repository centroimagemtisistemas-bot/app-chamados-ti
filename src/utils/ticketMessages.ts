import type { TicketMessage } from '../types/ticket';

type MessagePreview = Pick<
  TicketMessage,
  'type' | 'content' | 'fileName' | 'durationLabel'
>;

export function parseMessageTimestamp(
  value: string,
  referenceDate = new Date()
): string {
  const timeOnly = value.match(/^(\d{1,2}):(\d{2})$/);
  const yesterdayTime = value.match(/^Ontem,\s*(\d{1,2}):(\d{2})$/i);
  const datedTime = value.match(
    /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?,\s*(\d{1,2}):(\d{2})$/
  );

  if (!timeOnly && !yesterdayTime && !datedTime) {
    const parsedValue = new Date(value);
    if (!Number.isNaN(parsedValue.getTime())) {
      return parsedValue.toISOString();
    }
    return referenceDate.toISOString();
  }

  let year = referenceDate.getFullYear();
  let month = referenceDate.getMonth();
  let day = referenceDate.getDate();
  let hours: number;
  let minutes: number;

  if (yesterdayTime) {
    const yesterday = new Date(referenceDate);
    yesterday.setDate(yesterday.getDate() - 1);
    year = yesterday.getFullYear();
    month = yesterday.getMonth();
    day = yesterday.getDate();
    hours = Number(yesterdayTime[1]);
    minutes = Number(yesterdayTime[2]);
  } else if (datedTime) {
    day = Number(datedTime[1]);
    month = Number(datedTime[2]) - 1;
    year = datedTime[3] ? Number(datedTime[3]) : year;
    hours = Number(datedTime[4]);
    minutes = Number(datedTime[5]);
  } else if (timeOnly) {
    hours = Number(timeOnly[1]);
    minutes = Number(timeOnly[2]);
  } else {
    return referenceDate.toISOString();
  }

  const result = new Date(year, month, day, hours, minutes);
  if (
    Number.isNaN(result.getTime()) ||
    result.getHours() !== hours ||
    result.getMinutes() !== minutes
  ) {
    return referenceDate.toISOString();
  }

  if (datedTime && !datedTime[3] && result.getTime() > referenceDate.getTime()) {
    result.setFullYear(result.getFullYear() - 1);
  }

  return result.toISOString();
}

export function formatMessageTimestamp(timestamp?: string): string | undefined {
  if (!timestamp) return undefined;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return undefined;

  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function getMessagePreviewLabel(message: MessagePreview): string {
  if (message.type === 'text') {
    return message.content.slice(0, 52);
  }
  if (message.type === 'audio') {
    return `Áudio (${message.durationLabel ?? '0:12'})`;
  }
  if (message.type === 'image') {
    return `Foto: ${message.fileName ?? 'anexo'}`;
  }
  if (message.type === 'video') {
    return `Vídeo: ${message.fileName ?? 'anexo'}`;
  }
  if (message.type === 'pdf') {
    return `PDF: ${message.fileName ?? 'documento.pdf'}`;
  }
  return `Arquivo: ${message.fileName ?? 'anexo'}`;
}
