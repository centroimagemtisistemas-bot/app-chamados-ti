import { useEffect, useRef, useState, type WheelEvent } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { ChatView } from './components/ChatView';
import { NewTicketModal } from './components/NewTicketModal';
import { TicketListItem } from './components/TicketListItem';
import { INITIAL_TICKETS } from './mocks/mockTickets';
import type {
  MessageType,
  Ticket,
  TicketPriority
} from './types/ticket';

type FilterOption = 'abertos' | 'concluidos';

const FILTER_TABS: { id: FilterOption; label: string }[] = [
  { id: 'abertos', label: 'Abertos' },
  { id: 'concluidos', label: 'Concluídos' }
];

function formatNowTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function App() {
  const [tickets, setTickets] = useState<Ticket[]>(INITIAL_TICKETS);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FilterOption>('abertos');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  const previousSelectedTicketIdRef = useRef<string | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const filterBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedTicketId && !previousSelectedTicketIdRef.current) {
      window.history.pushState({ ticketView: true }, '', window.location.href);
    }

    previousSelectedTicketIdRef.current = selectedTicketId;
  }, [selectedTicketId]);

  useEffect(() => {
    const handlePopState = () => {
      if (selectedTicketId) {
        setSelectedTicketId(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedTicketId]);

  const selectedTicket =
    tickets.find((t) => t.id === selectedTicketId) ?? null;

  const filteredTickets =
    statusFilter === 'abertos'
      ? tickets.filter((t) => t.status !== 'resolvido')
      : tickets.filter((t) => t.status === 'resolvido');

  const getCountByFilter = (filter: FilterOption) => {
    if (filter === 'abertos') {
      return tickets.filter((t) => t.status !== 'resolvido').length;
    }
    return tickets.filter((t) => t.status === 'resolvido').length;
  };

  const handleSelectFilter = (filter: FilterOption) => {
    setStatusFilter(filter);
    const buttonEl = tabRefs.current[filter];
    buttonEl?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest'
    });
  };

  const handleWheelFilterBar = (e: WheelEvent<HTMLDivElement>) => {
    const el = filterBarRef.current;
    if (!el) return;

    const hasHorizontalOverflow = el.scrollWidth > el.clientWidth;
    if (!hasHorizontalOverflow) return;

    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  const handleSelectTicket = (id: string) => {
    setSelectedTicketId(id);
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t))
    );
  };

  const handleCreateTicket = (payload: {
    priority: TicketPriority;
    type: MessageType;
    content: string;
    fileName?: string;
    durationLabel?: string;
  }) => {
    const nowLabel = formatNowTime();
    const nextNumber = 1043 + tickets.length;
    const newId = String(Date.now());

    const titlePreview =
      payload.type === 'text'
        ? payload.content.slice(0, 52)
        : payload.type === 'audio'
        ? `Áudio (${payload.durationLabel ?? '0:12'})`
        : `${payload.type === 'image' ? 'Foto' : 'Vídeo'}: ${
            payload.fileName ?? 'anexo'
          }`;

    const newTicket: Ticket = {
      id: newId,
      code: `#${nextNumber}`,
      titlePreview,
      status: 'aberto',
      priority: payload.priority,
      updatedAt: nowLabel,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'user',
          senderName: 'Você',
          type: payload.type,
          content: payload.content,
          fileName: payload.fileName,
          durationLabel: payload.durationLabel,
          createdAt: nowLabel
        }
      ]
    };

    setTickets((prev) => [newTicket, ...prev]);
    handleSelectFilter('abertos');
    setSelectedTicketId(newId);
  };

  const handleSendMessage = (
    ticketId: string,
    payload: {
      type: MessageType;
      content: string;
      fileName?: string;
      durationLabel?: string;
    }
  ) => {
    const nowLabel = formatNowTime();

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          updatedAt: nowLabel,
          messages: [
            ...t.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'user',
              senderName: 'Você',
              type: payload.type,
              content: payload.content,
              fileName: payload.fileName,
              durationLabel: payload.durationLabel,
              createdAt: nowLabel
            }
          ]
        };
      })
    );
  };

  return (
    <div className="h-dvh w-full overflow-hidden bg-slate-100 flex flex-col">
      <div className="flex-1 min-h-0 flex overflow-hidden max-w-7xl w-full mx-auto bg-white shadow-sm md:my-3 md:rounded-xl md:border md:border-slate-200">
        {/* Coluna esquerda: lista de chamados */}
        <aside
          className={`relative w-full md:w-96 shrink-0 border-r border-slate-200 flex flex-col bg-white ${
            selectedTicket ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Cabeçalho */}
          <div className="bg-emerald-800 text-white px-4 py-3 flex items-center justify-between shrink-0">
            <div>
              <h1 className="font-bold text-base leading-tight">
                Chamados TI
              </h1>
              <p className="text-xs text-emerald-100">
                Seus chamados em andamento
              </p>
            </div>
          </div>

          {/* Barra de filtros em pílula com rolagem por roda do mouse e centralização */}
          <div
            ref={filterBarRef}
            onWheel={handleWheelFilterBar}
            className="px-3 py-2 bg-white border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0 no-scrollbar"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = statusFilter === tab.id;
              const count = getCountByFilter(tab.id);

              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  onClick={() => handleSelectFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] ${
                      isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Lista filtrada */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-20">
            {filteredTickets.length > 0 ? (
              filteredTickets.map((ticket) => (
                <TicketListItem
                  key={ticket.id}
                  ticket={ticket}
                  isSelected={ticket.id === selectedTicket?.id}
                  onSelect={handleSelectTicket}
                />
              ))
            ) : (
              <div className="p-8 text-center text-sm text-slate-400">
                Nenhum chamado nesta situação.
              </div>
            )}
          </div>

          {/* Botão flutuante estilo nova conversa do WhatsApp */}
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            title="Novo chamado"
            aria-label="Novo chamado"
            className="absolute bottom-5 right-5 w-14 h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white shadow-lg flex items-center justify-center transition cursor-pointer"
          >
            <MessageSquarePlus size={24} strokeWidth={2.2} />
          </button>
        </aside>

        {/* Coluna direita: conversa do chamado selecionado */}
        <main
          className={`flex-1 min-w-0 min-h-0 flex flex-col ${
            !selectedTicket ? 'hidden md:flex' : 'flex'
          }`}
        >
          <ChatView
            ticket={selectedTicket}
            onBack={() => setSelectedTicketId(null)}
            onSendMessage={handleSendMessage}
          />
        </main>
      </div>

      <NewTicketModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onCreate={handleCreateTicket}
      />
    </div>
  );
}

export default App;