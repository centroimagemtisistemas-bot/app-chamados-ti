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
  unreadCount?: number; // mensagens da TI ainda não lidas pelo usuário
  unreadCountTi?: number; // mensagens do usuário ainda não lidas pela TI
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
  delayJustification?: string; // justificativa obrigatória ao finalizar um chamado com o prazo vencido
  // Controle automático (com ajuste manual) de tempos
  scheduledAt?: string; // data/hora agendada para executar o serviço; o prazo passa a contar a partir daqui
  scheduledNote?: string; // observação do agendamento (ex.: motivo da manutenção)
  scheduledParticipants?: string[]; // pessoas da TI que vão participar do serviço agendado
  startedAt?: string;
  waitingUserSince?: string;
  pausedDurationMs?: number;
  resolvedAt?: string;
  // Prazo manual de resolução, em minutos. Quando definido, vale ele
  // (definido pela diretoria na Ficha TI) e ignora o prazo automático
  // dos cadastros de Prazos. Quando vazio, o prazo vem dos cadastros
  // (ver src/utils/prazos.ts): Prioridade + Categoria primeiro,
  // senão o prazo da Prioridade.
  deadlineMinutes?: number;
  // Vencimento manual de resolução, em ISO. Quando definido, vale ele
  // (a diretoria definiu "até o dia tal") e ignora o prazo em horas e
  // o prazo automático. Os dois manuais são excludentes: ao definir
  // um, o outro é limpo.
  deadlineDueAt?: string;
}