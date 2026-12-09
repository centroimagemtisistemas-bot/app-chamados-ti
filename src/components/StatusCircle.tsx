import {
  ChatCircleDots,
  Clock,
  Prohibit,
  SealCheck,
  Ticket,
  type Icon
} from '@phosphor-icons/react';
import type { TicketStatus } from '../types/ticket';

interface StatusCircleProps {
  status: TicketStatus;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  TicketStatus,
  {
    label: string;
    IconComponent: Icon;
    containerClasses: string;
  }
> = {
  aberto: {
    label: 'Aberto',
    IconComponent: Ticket,
    containerClasses:
      'bg-slate-100 text-slate-700 border-slate-300 shadow-2xs'
  },
  em_atendimento: {
    label: 'Em atendimento',
    IconComponent: Clock,
    containerClasses:
      'bg-amber-100 text-amber-800 border-amber-400 shadow-2xs'
  },
  aguardando_usuario: {
    label: 'Aguardando você',
    IconComponent: ChatCircleDots,
    containerClasses:
      'bg-sky-100 text-sky-800 border-sky-400 shadow-2xs'
  },
  resolvido: {
    label: 'Resolvido',
    IconComponent: SealCheck,
    containerClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-500 shadow-2xs'
  },
  cancelado: {
    label: 'Cancelado',
    IconComponent: Prohibit,
    containerClasses:
      'bg-rose-100 text-rose-800 border-rose-400 shadow-2xs'
  }
};

export function StatusCircle({ status, size = 'md' }: StatusCircleProps) {
  const cfg = STATUS_CONFIG[status];
  const IconElement = cfg.IconComponent;
  const dimensions = size === 'sm' ? 'w-9 h-9' : 'w-12 h-12';
  const iconSize = size === 'sm' ? 20 : 25;

  return (
    <div
      title={`Situação: ${cfg.label}`}
      aria-label={`Situação: ${cfg.label}`}
      className={`relative ${dimensions} rounded-full border-2 flex items-center justify-center shrink-0 select-none ${cfg.containerClasses}`}
    >
      <IconElement size={iconSize} weight="duotone" />
    </div>
  );
}