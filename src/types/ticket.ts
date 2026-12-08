export type TicketStatus =
  | 'aberto'
  | 'em_atendimento'
  | 'aguardando_usuario'
  | 'resolvido';

export type TicketPriority = 'baixa' | 'media' | 'alta';

export type MessageType = 'text' | 'audio' | 'image' | 'video' | 'pdf' | 'file';

export interface TicketMessage {
  id: string;
  sender: 'user' | 'ti';
  senderName: string;
  type: MessageType;
  content: string; // texto, URL de objeto/preview de mídia ou transcrição simulada
  fileName?: string;
  durationLabel?: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  code: string;
  titlePreview: string; // resumo curto gerado da primeira fala para a lista
  status: TicketStatus;
  priority: TicketPriority;
  updatedAt: string;
  unreadCount?: number;
  messages: TicketMessage[];
  // Campos internos (preenchidos pela TI em etapas futuras; ocultos na abertura do usuário)
  internalSubject?: string;
  internalEquipment?: string;
}