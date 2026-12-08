import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2
} from 'lucide-react';
import type { TicketStatus } from '../types/ticket';

interface StatusCircleProps {
  status: TicketStatus;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  TicketStatus,
  {
    label: string;
    Icon: typeof AlertCircle;
    classes: string;
    spin?: boolean;
  }
> = {
  aberto: {
    label: 'Aberto',
    Icon: AlertCircle,
    classes: 'bg-white text-slate-700 border-slate-400'
  },
  em_atendimento: {
    label: 'Em atendimento',
    Icon: Loader2,
    classes: 'bg-white text-amber-800 border-amber-400',
    spin: true
  },
  aguardando_usuario: {
    label: 'Aguardando você',
    Icon: Clock,
    classes: 'bg-white text-sky-800 border-sky-400'
  },
  resolvido: {
    label: 'Resolvido',
    Icon: CheckCircle2,
    classes: 'bg-white text-emerald-800 border-emerald-500'
  }
};

export function StatusCircle({ status, size = 'md' }: StatusCircleProps) {
  const cfg = STATUS_CONFIG[status];
  const IconComponent = cfg.Icon;
  const dimensions = size === 'sm' ? 'w-9 h-9' : 'w-12 h-12';
  const iconSize = size === 'sm' ? 18 : 22;

  return (
    <div
      title={`Situação: ${cfg.label}`}
      aria-label={`Situação: ${cfg.label}`}
      className={`${dimensions} rounded-full border-2 flex items-center justify-center shrink-0 select-none ${cfg.classes}`}
    >
      <IconComponent
        size={iconSize}
        strokeWidth={2.2}
        className={cfg.spin ? 'animate-spin' : ''}
      />
    </div>
  );
}