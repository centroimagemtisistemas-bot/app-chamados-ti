import { forwardRef } from 'react';
import {
  ChatCircleDots,
  Prohibit,
  SealCheck,
  Ticket,
  type Icon,
  type IconProps
} from '@phosphor-icons/react';
import type { TicketStatus } from '../types/ticket';

interface StatusCircleProps {
  status: TicketStatus;
  size?: 'sm' | 'md';
}

const MonitorActivity: Icon = forwardRef<SVGSVGElement, IconProps>(
  ({ size = 24, weight = 'regular', mirrored, alt, ...props }, ref) => (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight === 'bold' ? 2 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={alt ? undefined : true}
      aria-label={alt}
      {...props}
    >
      <g transform={mirrored ? 'translate(24 0) scale(-1 1)' : undefined}>
        <rect x="3" y="3.5" width="18" height="13" rx="1.5" />
        <path d="M8 20h8m-4-3.5V20" />
        <path d="M6.5 10h2L10 7.5l2.5 5 1.5-2.5h3.5" />
      </g>
    </svg>
  )
);

const STATUS_CONFIG: Record<
  TicketStatus,
  {
    label: string;
    IconComponent: Icon;
    containerClasses: string;
    badgeClasses?: string;
  }
> = {
  aberto: {
    label: 'Aberto',
    IconComponent: Ticket,
    containerClasses:
      'bg-slate-100 text-slate-700 border-slate-300 shadow-2xs',
    badgeClasses: 'bg-slate-600'
  },
  em_atendimento: {
    label: 'Em atendimento',
    IconComponent: MonitorActivity,
    containerClasses:
      'bg-amber-100 text-amber-800 border-amber-400 shadow-2xs',
    badgeClasses: 'bg-amber-500 animate-pulse'
  },
  aguardando_usuario: {
    label: 'Aguardando você',
    IconComponent: ChatCircleDots,
    containerClasses:
      'bg-sky-100 text-sky-800 border-sky-400 shadow-2xs',
    badgeClasses: 'bg-sky-500'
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

      {cfg.badgeClasses && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${cfg.badgeClasses}`}
        />
      )}
    </div>
  );
}