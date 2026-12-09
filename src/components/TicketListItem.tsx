import { Camera, FileText, Mic, Video } from 'lucide-react';
import type { Ticket, TicketStatus } from '../types/ticket';
import { StatusCircle } from './StatusCircle';

interface TicketListItemProps {
  ticket: Ticket;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

const STATUS_TEXT: Record<TicketStatus, string> = {
  aberto: 'Aberto',
  em_atendimento: 'Em atendimento',
  aguardando_usuario: 'Aguardando resposta',
  resolvido: 'Resolvido',
  cancelado: 'Cancelado'
};

const PRIORITY_BADGE: Record<Ticket['priority'], string> = {
  baixa: 'bg-slate-100 text-slate-600',
  media: 'bg-amber-50 text-amber-700',
  alta: 'bg-rose-100 text-rose-700'
};

export function TicketListItem({
  ticket,
  isSelected,
  onSelect
}: TicketListItemProps) {
  const lastMsg = ticket.messages[ticket.messages.length - 1];

  return (
    <button
      type="button"
      onClick={() => onSelect(ticket.id)}
      className={`w-full text-left px-4 py-3 flex items-center gap-3 border-b border-slate-100 transition cursor-pointer ${
        isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50 bg-white'
      }`}
    >
      <StatusCircle status={ticket.status} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-900 truncate text-sm">
            {ticket.code} · {ticket.titlePreview}
          </span>
          <span className="text-xs text-slate-400 shrink-0">
            {ticket.updatedAt}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 mt-1">
          <div className="text-xs text-slate-600 truncate flex items-center gap-1 min-w-0">
            {!lastMsg && <span className="truncate">{ticket.titlePreview}</span>}

            {lastMsg?.type === 'text' && (
              <span className="truncate">{lastMsg.content}</span>
            )}

            {lastMsg?.type === 'audio' && (
              <>
                <Mic size={13} className="shrink-0 text-slate-500" />
                <span className="truncate">
                  Áudio ({lastMsg.durationLabel ?? '0:00'})
                </span>
              </>
            )}

            {lastMsg?.type === 'image' && (
              <>
                <Camera size={13} className="shrink-0 text-slate-500" />
                <span className="truncate">
                  Foto: {lastMsg.fileName ?? 'imagem'}
                </span>
              </>
            )}

            {lastMsg?.type === 'video' && (
              <>
                <Video size={13} className="shrink-0 text-slate-500" />
                <span className="truncate">
                  Vídeo: {lastMsg.fileName ?? 'vídeo'}
                </span>
              </>
            )}

            {lastMsg?.type === 'pdf' && (
              <>
                <FileText size={13} className="shrink-0 text-rose-600" />
                <span className="truncate">
                  PDF: {lastMsg.fileName ?? 'documento.pdf'}
                </span>
              </>
            )}

            {lastMsg?.type === 'file' && (
              <>
                <FileText size={13} className="shrink-0 text-slate-500" />
                <span className="truncate">
                  Arquivo: {lastMsg.fileName ?? 'anexo'}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                PRIORITY_BADGE[ticket.priority]
              }`}
            >
              {ticket.priority}
            </span>

            {ticket.unreadCount && ticket.unreadCount > 0 ? (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center">
                {ticket.unreadCount}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                {STATUS_TEXT[ticket.status]}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}