export type TicketStatus =
  | 'aberto'
  | 'em_atendimento'
  | 'aguardando_usuario'
  | 'resolvido'
  | 'cancelado';

export type TicketPriority = 'baixa' | 'media' | 'alta';

export type MessageType = 'text' | 'audio' | 'image' | 'video' | 'pdf' | 'file';

export interface TicketMessage {
  id: string;
  sender: 'user' | 'ti';
  senderName: string;
  type: MessageType;
  content: string;
  fileName?: string;
  durationLabel?: string;
  createdAt: string;
  sentAt?: string;
  isInternalNote?: boolean;
}

export interface Ticket {
  id: string;
  code: string;
  titlePreview: string;
  status: TicketStatus;
  priority: TicketPriority;
  updatedAt: string;
  openedAt?: string;
  initialReportMessageId?: string;
  unreadCount?: number;
  messages: TicketMessage[];
  // Campos operacionais da equipe de TI
  internalSubject?: string;
  internalDescription?: string;
  category?: string;
  unit?: string;
  sector?: string;
  internalEquipment?: string;
  assignedTo?: string;
  resolutionNotes?: string;
  cancellationReason?: string;
  // Controle automático (com ajuste manual) de tempos
  startedAt?: string;
  waitingUserSince?: string;
  pausedDurationMs?: number;
  resolvedAt?: string;
}