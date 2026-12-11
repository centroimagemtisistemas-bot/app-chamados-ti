import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent,
} from "react";
import { LogOut, MessageSquarePlus, RefreshCw, Wrench } from "lucide-react";
import whatsHelpLogo from "./assets/WhatsHelpFull.png";
import { ChatView } from "./components/ChatView";
import { LoginScreen } from "./components/LoginScreen";
import type { DadosLogin } from "./components/LoginScreen";
import { NewTicketModal } from "./components/NewTicketModal";
import { TicketListItem } from "./components/TicketListItem";
import { TiWorkspace } from "./components/TiWorkspace";
import { INITIAL_TICKETS } from "./mocks/mockTickets";
import { gerarCodigoChamado, gerarId } from "./utils/tickets";
import type { MessageType, Ticket, TicketPriority } from "./types/ticket";
import { scrollItemToHorizontalCenter } from "./utils/scroll";
import {
  getMessagePreviewLabel,
  parseMessageTimestamp,
} from "./utils/ticketMessages";
import { isTiRoutePath, navigateToRoute } from "./utils/ticketWorkflow";
import {
  carregarSessao,
  limparSessao,
  salvarSessao,
} from "./utils/sessao";
import type { Sessao } from "./utils/sessao";

type UserFilterOption = "abertos" | "nao-lidos" | "concluidos" | "cancelados";

type TicketWithOrigin = Ticket & {
  openedByTi?: boolean;
  openedByName?: string;
  sourceTicketId?: string;
  sourceTicketCode?: string;
  sourceMessageId?: string;
  spawnedTicketCodes?: Record<string, string>;
};

const USER_FILTER_TABS: { id: UserFilterOption; label: string }[] = [
  { id: "abertos", label: "Abertos" },
  { id: "nao-lidos", label: "Não lidos" },
  { id: "concluidos", label: "Concluídos" },
  { id: "cancelados", label: "Cancelados" },
];

const SWIPE_THRESHOLD_RATIO = 0.14;
const MIN_SWIPE_VELOCITY = 0.35;
const TICKETS_STORAGE_KEY = "whatshelp_tickets_v1";

// Largura do painel esquerdo (lista de chamados) no desktop: o
// usuário arrasta a borda direita para ajustar, entre 280 e 520 px,
// e a largura fica salva no navegador.
const PAINEL_LARGURA_KEY = "whatshelp_painel_largura";
const PAINEL_LARGURA_MIN = 280;
const PAINEL_LARGURA_MAX = 520;
const PAINEL_LARGURA_PADRAO = 384;

// Ordenação estilo WhatsApp: a conversa com a mensagem mais recente fica
// no topo. Usa a última mensagem (sentAt/createdAt) e, como reserva,
// updatedAt e as datas do chamado.
function getTicketLastActivityMs(ticket: Ticket): number {
  const lastMessage = ticket.messages[ticket.messages.length - 1];
  const candidates = [
    lastMessage?.sentAt,
    lastMessage?.createdAt,
    ticket.updatedAt,
    ticket.openedAt,
    ticket.startedAt,
    ticket.resolvedAt,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const ms = new Date(parseMessageTimestamp(raw)).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return 0;
}

function sortTicketsByRecentActivity<T extends Ticket>(tickets: T[]): T[] {
  return [...tickets].sort(
    (a, b) => getTicketLastActivityMs(b) - getTicketLastActivityMs(a),
  );
}

function formatNowTime(): string {
  const now = new Date();
  return now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPreviewLabelForPayload(payload: {
  type: MessageType;
  content: string;
  fileName?: string;
  durationLabel?: string;
}): string {
  return getMessagePreviewLabel(payload);
}

function normalizeTickets(tickets: Ticket[]): Ticket[] {
  return tickets.map((ticket) => {
    const messages = ticket.messages.map((message) => ({
      ...message,
      sentAt: parseMessageTimestamp(message.sentAt ?? message.createdAt),
    }));
    const initialReportMessage = messages.find(
      (message) => message.id === ticket.initialReportMessageId,
    );

    return {
      ...ticket,
      messages,
      openedAt: initialReportMessage
        ? initialReportMessage.sentAt
        : ticket.initialReportMessageId && ticket.openedAt
          ? parseMessageTimestamp(ticket.openedAt)
          : undefined,
    };
  });
}

// Carrega os chamados salvos no navegador. Quando não há nada salvo
// (ou o JSON está corrompido), começa com a lista vazia — os dados
// de demonstração só entram pelo botão "Carregar dados de
// demonstração" da aba Cadastros, nunca sozinhos.
function loadInitialTickets(): Ticket[] {
  try {
    const raw = localStorage.getItem(TICKETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeTickets(parsed as Ticket[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [sessao, setSessao] = useState<Sessao | null>(() => carregarSessao());
  const [isTiRoute, setIsTiRoute] = useState<boolean>(() => isTiRoutePath());
  const [tickets, setTickets] = useState<Ticket[]>(loadInitialTickets);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<UserFilterOption>("abertos");
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [larguraPainel, setLarguraPainel] = useState<number>(() => {
    const salvo = Number(localStorage.getItem(PAINEL_LARGURA_KEY));
    return Number.isFinite(salvo) &&
      salvo >= PAINEL_LARGURA_MIN &&
      salvo <= PAINEL_LARGURA_MAX
      ? salvo
      : PAINEL_LARGURA_PADRAO;
  });
  const [isDesktop, setIsDesktop] = useState<boolean>(
    () => window.matchMedia("(min-width: 768px)").matches,
  );
  const larguraPainelRef = useRef(larguraPainel);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    larguraPainelRef.current = larguraPainel;
  }, [larguraPainel]);

  // Arrastar a borda direita do painel esquerdo ajusta a largura
  // (só no desktop). A largura é salva ao soltar o mouse.
  const handlePainelResizePointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (!isDesktop) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = larguraPainelRef.current;
    let larguraAtual = startWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(
        PAINEL_LARGURA_MAX,
        Math.max(PAINEL_LARGURA_MIN, startWidth + ev.clientX - startX),
      );
      larguraAtual = next;
      setLarguraPainel(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      localStorage.setItem(PAINEL_LARGURA_KEY, String(larguraAtual));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handlePainelResizeKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? -10 : 10;
    const next = Math.min(
      PAINEL_LARGURA_MAX,
      Math.max(PAINEL_LARGURA_MIN, larguraPainelRef.current + delta),
    );
    larguraPainelRef.current = next;
    setLarguraPainel(next);
    localStorage.setItem(PAINEL_LARGURA_KEY, String(next));
  };

  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingFilter, setIsDraggingFilter] = useState(false);
  const [isHorizontalLock, setIsHorizontalLock] = useState(false);

  const previousSelectedTicketIdRef = useRef<string | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const pagerViewportRef = useRef<HTMLDivElement | null>(null);
  const suppressTicketClickRef = useRef(false);

  const swipeStateRef = useRef<{
    active: boolean;
    lockedHorizontal: boolean | null;
    startX: number;
    startY: number;
    currentDeltaX: number;
    viewportWidth: number;
    lastX: number;
    lastTimestamp: number;
    velocityX: number;
  }>({
    active: false,
    lockedHorizontal: null,
    startX: 0,
    startY: 0,
    currentDeltaX: 0,
    viewportWidth: 0,
    lastX: 0,
    lastTimestamp: 0,
    velocityX: 0,
  });

  useEffect(() => {
    try {
      localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // Ignora falha de armazenamento se o navegador bloquear ou exceder quota
    }
  }, [tickets]);

  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== TICKETS_STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (Array.isArray(parsed)) {
          setTickets(normalizeTickets(parsed as Ticket[]));
        }
      } catch {
        // Ignora JSON inválido
      }
    };

    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, []);

  useEffect(() => {
    const handleRouteChange = () => {
      const nextIsTi = isTiRoutePath();
      setIsTiRoute(nextIsTi);
      if (!nextIsTi && selectedTicketId) {
        setSelectedTicketId(null);
      }
    };

    window.addEventListener("popstate", handleRouteChange);
    window.addEventListener("hashchange", handleRouteChange);
    return () => {
      window.removeEventListener("popstate", handleRouteChange);
      window.removeEventListener("hashchange", handleRouteChange);
    };
  }, [selectedTicketId]);

  useEffect(() => {
    if (!isTiRoute && selectedTicketId && !previousSelectedTicketIdRef.current) {
      window.history.pushState({ ticketView: true }, "", window.location.href);
    }

    previousSelectedTicketIdRef.current = selectedTicketId;
  }, [isTiRoute, selectedTicketId]);

  useEffect(() => {
    const visualViewport = window.visualViewport;
    if (!visualViewport) return;

    type VirtualKeyboard = EventTarget & {
      boundingRect: DOMRect;
      overlaysContent: boolean;
    };
    const virtualKeyboard = (
      navigator as Navigator & { virtualKeyboard?: VirtualKeyboard }
    ).virtualKeyboard;
    const isStandalone = window.matchMedia(
      "(display-mode: standalone)",
    ).matches;
    const previousOverlaysContent = virtualKeyboard?.overlaysContent;

    if (isStandalone && virtualKeyboard) {
      virtualKeyboard.overlaysContent = true;
    }

    const updateViewportHeight = () => {
      const keyboardRect = virtualKeyboard?.boundingRect;
      const keyboardIsOpen = Boolean(keyboardRect && keyboardRect.height > 0);
      const viewportHeight =
        keyboardIsOpen && keyboardRect
          ? Math.min(visualViewport.height, keyboardRect.top)
          : visualViewport.height;

      document.documentElement.style.setProperty(
        "--app-viewport-height",
        `${viewportHeight}px`,
      );
    };

    updateViewportHeight();
    visualViewport.addEventListener("resize", updateViewportHeight);
    window.addEventListener("resize", updateViewportHeight);
    if (isStandalone && virtualKeyboard) {
      virtualKeyboard.addEventListener("geometrychange", updateViewportHeight);
    }

    return () => {
      visualViewport.removeEventListener("resize", updateViewportHeight);
      window.removeEventListener("resize", updateViewportHeight);
      if (isStandalone && virtualKeyboard) {
        virtualKeyboard.removeEventListener(
          "geometrychange",
          updateViewportHeight,
        );
        virtualKeyboard.overlaysContent = previousOverlaysContent ?? false;
      }
      document.documentElement.style.removeProperty("--app-viewport-height");
    };
  }, []);

  const handleUpdateTicket = (updatedTicket: Ticket) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === updatedTicket.id ? updatedTicket : t)),
    );
  };

  const handleCreateTicketFromTi = (newTicket: Ticket) => {
    setTickets((prev) => [
      { ...newTicket, unreadCount: 0, unreadCountTi: 0 },
      ...prev,
    ]);
  };

  const handleSendTiMessage = (
    ticketId: string,
    payload: {
      sender: "user" | "ti";
      senderName: string;
      type: MessageType;
      content: string;
      fileName?: string;
      durationLabel?: string;
      isInternalNote?: boolean;
    },
  ) => {
    const sentAt = new Date().toISOString();
    const nowLabel = formatNowTime();

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        const isPublicTiReply =
          payload.sender === "ti" && !payload.isInternalNote;
        // Se o usuário está com o chamado aberto na visão dele, a
        // resposta já foi vista e não conta como não lida.
        const usuarioVendoChamado =
          !isTiRoute && t.id === selectedTicketId;

        return {
          ...t,
          updatedAt: nowLabel,
          unreadCount:
            isPublicTiReply && !usuarioVendoChamado
              ? (t.unreadCount ?? 0) + 1
              : t.unreadCount,
          unreadCountTi:
            payload.sender === "ti"
              ? 0
              : (t.unreadCountTi ?? 0) + 1,
          messages: [
            ...t.messages,
            {
              id: gerarId("msg"),
              sender: payload.sender,
              senderName: payload.senderName,
              type: payload.type,
              content: payload.content,
              fileName: payload.fileName,
              durationLabel: payload.durationLabel,
              createdAt: nowLabel,
              sentAt,
              isInternalNote: payload.isInternalNote,
            },
          ],
        };
      }),
    );
  };

  const handleNavigateToTicketCode = (ticketCode: string) => {
    const normalizedTarget = ticketCode.trim().toLowerCase();
    const targetTicket = tickets.find(
      (t) => t.code?.trim().toLowerCase() === normalizedTarget,
    );
    if (!targetTicket) return;

    if (targetTicket.status === "resolvido") {
      handleSelectFilter("concluidos");
    } else if (targetTicket.status === "cancelado") {
      handleSelectFilter("cancelados");
    } else {
      handleSelectFilter("abertos");
    }

    setSelectedTicketId(targetTicket.id);
    setTickets((prev) =>
      prev.map((t) => (t.id === targetTicket.id ? { ...t, unreadCount: 0 } : t)),
    );
  };

  const handleLogin = (dados: DadosLogin) => {
    setSessao(salvarSessao(dados, dados.lembrar));
  };

  // Carrega os 32 chamados de demonstração, substituindo a lista
  // atual (com confirmação). É o único caminho para os mocks
  // entrarem no app — eles nunca carregam sozinhos.
  const handleCarregarDemonstracao = () => {
    if (
      !window.confirm(
        "Carregar os dados de demonstração? A lista atual de chamados será substituída pelos 32 chamados de exemplo.",
      )
    ) {
      return;
    }
    setTickets(normalizeTickets(INITIAL_TICKETS));
  };

  const handleLogout = () => {
    limparSessao();
    setSessao(null);
    setSelectedTicketId(null);
  };

  if (!sessao) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  if (isTiRoute) {
    return (
      <TiWorkspace
        tickets={tickets}
        onUpdateTicket={handleUpdateTicket}
        onCreateTicket={handleCreateTicketFromTi}
        onSendMessage={handleSendTiMessage}
        onSwitchToUserView={() => {
          setSelectedTicketId(null);
          navigateToRoute("user");
        }}
        onLogout={handleLogout}
        nomeUsuario={sessao.nome}
        onCarregarDemonstracao={handleCarregarDemonstracao}
      />
    );
  }

  const userVisibleTickets: TicketWithOrigin[] = tickets.map((t) => {
    const rawWithOrigin = t as TicketWithOrigin;
    const visibleMessages = t.messages.filter((m) => !m.isInternalNote);
    const hasCancelNotice = visibleMessages.some(
      (m) =>
        m.sender === "ti" &&
        m.type === "text" &&
        m.content.startsWith("Chamado cancelado pela TI."),
    );

    if (t.status === "cancelado" && t.cancellationReason && !hasCancelNotice) {
      visibleMessages.push({
        id: `cancel-notice-${t.id}`,
        sender: "ti",
        senderName: t.assignedTo || "Suporte TI",
        type: "text",
        content: `Chamado cancelado pela TI.\nMotivo: ${t.cancellationReason}`,
        createdAt: t.updatedAt,
        sentAt: parseMessageTimestamp(t.updatedAt),
      });
    }

    const firstUserText = t.messages
      .find((m) => m.sender === "user" && m.type === "text")
      ?.content.trim()
      .split("\n")[0]
      .trim();

    return {
      ...t,
      openedByTi: rawWithOrigin.openedByTi,
      openedByName: rawWithOrigin.openedByName,
      sourceTicketId: rawWithOrigin.sourceTicketId,
      sourceTicketCode: rawWithOrigin.sourceTicketCode,
      sourceMessageId: rawWithOrigin.sourceMessageId,
      spawnedTicketCodes: rawWithOrigin.spawnedTicketCodes,
      titlePreview:
        t.internalSubject?.trim() ||
        t.titlePreview?.trim() ||
        (firstUserText ? firstUserText.slice(0, 60) : "") ||
        "Chamado sem assunto",
      messages: visibleMessages,
    };
  });

  const selectedTicket =
    userVisibleTickets.find((t) => t.id === selectedTicketId) ?? null;

  const totalNaoLidosUsuario = userVisibleTickets.reduce(
    (acc, t) => acc + (t.unreadCount ?? 0),
    0,
  );

  const openTickets = sortTicketsByRecentActivity(
    userVisibleTickets.filter(
      (t) => t.status !== "resolvido" && t.status !== "cancelado",
    ),
  );
  // Aba "Não lidos": todos os chamados com respostas da TI ainda
  // não lidas, independente da situação (aberto, resolvido ou
  // cancelado), ordenados pela conversa mais recente.
  const unreadTickets = sortTicketsByRecentActivity(
    userVisibleTickets.filter((t) => (t.unreadCount ?? 0) > 0),
  );
  const resolvedTickets = sortTicketsByRecentActivity(
    userVisibleTickets.filter((t) => t.status === "resolvido"),
  );
  const cancelledTickets = sortTicketsByRecentActivity(
    userVisibleTickets.filter((t) => t.status === "cancelado"),
  );

  const getCountByFilter = (filter: UserFilterOption) => {
    if (filter === "abertos") return openTickets.length;
    if (filter === "nao-lidos") return totalNaoLidosUsuario;
    if (filter === "concluidos") return resolvedTickets.length;
    return cancelledTickets.length;
  };

  const handleSelectFilter = (filter: UserFilterOption) => {
    setStatusFilter(filter);
    scrollItemToHorizontalCenter(
      filterBarRef.current,
      tabRefs.current[filter],
    );
  };

  const clampDeltaForCurrentFilter = (
    rawDeltaX: number,
    viewportWidth: number,
  ): number => {
    if (statusFilter === "abertos" && rawDeltaX > 0) {
      return rawDeltaX * 0.2;
    }
    if (statusFilter === "cancelados" && rawDeltaX < 0) {
      return rawDeltaX * 0.2;
    }

    const maxWidth = viewportWidth || 360;
    const sign = rawDeltaX < 0 ? -1 : 1;
    const clampedAbs = Math.min(Math.abs(rawDeltaX), maxWidth);
    return sign * clampedAbs;
  };

  const handleListPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, input, textarea, select")) {
      return;
    }

    suppressTicketClickRef.current = false;
    const viewportWidth =
      pagerViewportRef.current?.clientWidth ||
      e.currentTarget.clientWidth ||
      360;

    swipeStateRef.current = {
      active: true,
      lockedHorizontal: null,
      startX: e.clientX,
      startY: e.clientY,
      currentDeltaX: 0,
      viewportWidth,
      lastX: e.clientX,
      lastTimestamp: e.timeStamp,
      velocityX: 0,
    };
    setIsHorizontalLock(false);
    setIsDraggingFilter(false);
  };

  const handleListPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = swipeStateRef.current;
    if (!st.active) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const elapsed = e.timeStamp - st.lastTimestamp;
    if (elapsed > 0) {
      st.velocityX = (e.clientX - st.lastX) / elapsed;
      st.lastX = e.clientX;
      st.lastTimestamp = e.timeStamp;
    }

    if (st.lockedHorizontal === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;

      const isHorizontal = Math.abs(dx) > Math.abs(dy) * 1.15;
      st.lockedHorizontal = isHorizontal;
      setIsHorizontalLock(isHorizontal);

      if (!isHorizontal) {
        st.active = false;
        setIsDraggingFilter(false);
        setDragOffsetX(0);
        return;
      }

      suppressTicketClickRef.current = true;
      setIsDraggingFilter(true);
    }

    const allowedDelta = clampDeltaForCurrentFilter(dx, st.viewportWidth);
    st.currentDeltaX = allowedDelta;
    setDragOffsetX(allowedDelta);
  };

  const handleListClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressTicketClickRef.current) return;

    e.preventDefault();
    e.stopPropagation();
    suppressTicketClickRef.current = false;
  };

  const finishSwipeGesture = () => {
    const st = swipeStateRef.current;
    if (!st.active) return;

    const finalDelta = st.currentDeltaX;
    const wasHorizontal = st.lockedHorizontal === true;
    const threshold = Math.max(
      32,
      (st.viewportWidth || 360) * SWIPE_THRESHOLD_RATIO,
    );
    const goNext =
      wasHorizontal &&
      (finalDelta <= -threshold || st.velocityX <= -MIN_SWIPE_VELOCITY);
    const goPrev =
      wasHorizontal &&
      (finalDelta >= threshold || st.velocityX >= MIN_SWIPE_VELOCITY);

    st.active = false;
    st.lockedHorizontal = null;
    st.currentDeltaX = 0;

    setIsHorizontalLock(false);
    setIsDraggingFilter(false);
    setDragOffsetX(0);

    if (goNext) {
      if (statusFilter === "abertos") {
        handleSelectFilter("nao-lidos");
      } else if (statusFilter === "nao-lidos") {
        handleSelectFilter("concluidos");
      } else if (statusFilter === "concluidos") {
        handleSelectFilter("cancelados");
      }
    } else if (goPrev) {
      if (statusFilter === "cancelados") {
        handleSelectFilter("concluidos");
      } else if (statusFilter === "concluidos") {
        handleSelectFilter("nao-lidos");
      } else if (statusFilter === "nao-lidos") {
        handleSelectFilter("abertos");
      }
    }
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
      prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)),
    );
  };

  const handleCreateTicket = (payload: {
    priority: TicketPriority;
    type: MessageType;
    content: string;
    fileName?: string;
    durationLabel?: string;
  }) => {
    const sentAt = new Date().toISOString();
    const nowLabel = formatNowTime();
    const newId = gerarId("ticket");
    const firstMessageId = gerarId("msg");
    const messagePreview = getPreviewLabelForPayload(payload);
    const firstLine =
      payload.type === "text"
        ? payload.content.trim().split("\n")[0].trim()
        : "";

    const newTicket: Ticket = {
      id: newId,
      code: gerarCodigoChamado(tickets),
      titlePreview: firstLine ? firstLine.slice(0, 60) : messagePreview,
      status: "aberto",
      priority: payload.priority,
      updatedAt: nowLabel,
      unreadCount: 0,
      unreadCountTi: 1,
      initialReportMessageId: undefined,
      openedAt: undefined,
      messages: [
        {
          id: firstMessageId,
          sender: "user",
          senderName: "Você",
          type: payload.type,
          content: payload.content,
          fileName: payload.fileName,
          durationLabel: payload.durationLabel,
          createdAt: nowLabel,
          sentAt,
        },
      ],
    };

    setTickets((prev) => [newTicket, ...prev]);
    handleSelectFilter("abertos");
    setSelectedTicketId(newId);
  };

  const handleSendMessage = (
    ticketId: string,
    payload: {
      type: MessageType;
      content: string;
      fileName?: string;
      durationLabel?: string;
    },
  ) => {
    const sentAt = new Date().toISOString();
    const nowLabel = formatNowTime();

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          updatedAt: nowLabel,
          unreadCountTi: (t.unreadCountTi ?? 0) + 1,
          messages: [
            ...t.messages,
            {
              id: gerarId("msg"),
              sender: "user",
              senderName: "Você",
              type: payload.type,
              content: payload.content,
              fileName: payload.fileName,
              durationLabel: payload.durationLabel,
              createdAt: nowLabel,
              sentAt,
            },
          ],
        };
      }),
    );
  };

  const renderTicketColumn = (items: Ticket[], emptyMessage: string) => (
    <div className="app-scroll-area w-1/4 shrink-0 h-full overflow-y-auto divide-y divide-slate-100 pb-20 flex flex-col">
      {items.length > 0 ? (
        items.map((ticket) => (
          <TicketListItem
            key={ticket.id}
            ticket={ticket}
            isSelected={ticket.id === selectedTicket?.id}
            onSelect={handleSelectTicket}
          />
        ))
      ) : (
        <div className="p-8 text-center text-sm text-slate-400 flex-1 flex items-center justify-center">
          {emptyMessage}
        </div>
      )}
    </div>
  );

  const tabIndex = USER_FILTER_TABS.findIndex((t) => t.id === statusFilter);
  const basePercent = -(tabIndex * 25);
  const trackTransform = isDraggingFilter
    ? `translate3d(calc(${basePercent}% + ${dragOffsetX}px), 0, 0)`
    : `translate3d(${basePercent}%, 0, 0)`;

  const headerSubtitle =
    statusFilter === "abertos"
      ? "Seus chamados em andamento"
      : statusFilter === "nao-lidos"
        ? "Seus chamados com respostas não lidas"
        : statusFilter === "concluidos"
          ? "Seus chamados resolvidos"
          : "Seus chamados cancelados";

  return (
    <div className="app-viewport w-full overflow-hidden bg-slate-100 flex flex-col">
      <div className="flex-1 min-h-0 flex overflow-hidden max-w-7xl w-full mx-auto bg-white shadow-sm md:my-3 md:rounded-xl md:border md:border-slate-200">
        <aside
          style={isDesktop ? { width: larguraPainel } : undefined}
          className={`group relative w-full md:w-96 shrink-0 border-r border-slate-200 flex flex-col bg-white overflow-hidden ${
            selectedTicket ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="bg-emerald-800 text-white px-3 py-2 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <img
                src={whatsHelpLogo}
                alt="Logo WhatsHelp"
                className="h-15 w-auto shrink-0 object-contain"
              />
              <div>
                <h1 className="font-bold text-base leading-tight">
                  Chamados de T.I.
                </h1>
                <p className="text-xs text-emerald-100">
                  Olá, {sessao.nome} · {headerSubtitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleLogout}
                title={`Sair (${sessao.nome})`}
                aria-label="Sair"
                className="px-2 py-2 rounded-lg text-white hover:bg-emerald-700 active:scale-95 transition cursor-pointer flex items-center gap-1.5"
              >
                <LogOut size={17} />
                <span className="text-xs font-semibold hidden sm:inline">
                  Sair
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigateToRoute("ti")}
                title="Acessar área da TI"
                aria-label="Acessar área da TI"
                className="px-2 py-2 rounded-lg text-white hover:bg-emerald-700 active:scale-95 transition cursor-pointer flex items-center gap-1.5"
              >
                <Wrench size={17} />
                <span className="text-xs font-semibold">TI</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const updateUrl = new URL(
                    import.meta.env.BASE_URL,
                    window.location.origin,
                  );
                  updateUrl.searchParams.set("refresh", String(Date.now()));
                  window.location.replace(updateUrl);
                }}
                title="Atualizar aplicativo"
                aria-label="Atualizar aplicativo"
                className="p-2 rounded-lg text-white hover:bg-emerald-700 active:scale-95 transition cursor-pointer shrink-0"
              >
                <RefreshCw size={18} />
              </button>
            </div>
          </div>

          <div
            ref={filterBarRef}
            onWheel={handleWheelFilterBar}
            className="app-scroll-area px-3 py-2 bg-white border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0 no-scrollbar"
          >
            {USER_FILTER_TABS.map((tab) => {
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
                      ? tab.id === "cancelados"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={
                      tab.id === "nao-lidos" && count > 0
                        ? "min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center bg-emerald-600 text-white"
                        : `text-[11px] ${
                            isActive
                              ? tab.id === "cancelados"
                                ? "text-rose-700"
                                : "text-emerald-700"
                              : "text-slate-400"
                          }`
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            ref={pagerViewportRef}
            onPointerDown={handleListPointerDown}
            onPointerMove={handleListPointerMove}
            onPointerUp={finishSwipeGesture}
            onPointerCancel={finishSwipeGesture}
            onClickCapture={handleListClickCapture}
            style={{ touchAction: isHorizontalLock ? "none" : "pan-y" }}
            className="flex-1 min-h-0 overflow-hidden select-none"
          >
            <div
              style={{
                transform: trackTransform,
                transition: isDraggingFilter
                  ? "none"
                  : "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="w-[400%] h-full flex will-change-transform"
            >
              {renderTicketColumn(openTickets, "Nenhum chamado nesta situação.")}
              {renderTicketColumn(unreadTickets, "Nenhum chamado não lido.")}
              {renderTicketColumn(resolvedTickets, "Nenhum chamado nesta situação.")}
              {renderTicketColumn(cancelledTickets, "Nenhum chamado nesta situação.")}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            title="Novo chamado"
            aria-label="Novo chamado"
            className="app-floating-button fixed bottom-5 right-5 md:absolute md:bottom-5 md:right-5 w-14 h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white shadow-lg flex items-center justify-center transition cursor-pointer z-10"
          >
            <MessageSquarePlus size={24} strokeWidth={2.2} />
          </button>

          {/* Borda de ajuste da largura do painel (só no desktop):
              arrastar com o mouse ou usar as setas do teclado. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Arrastar para ajustar a largura da lista de chamados"
            title="Arrastar para ajustar a largura da lista (280 a 520 px)"
            tabIndex={0}
            onPointerDown={handlePainelResizePointerDown}
            onKeyDown={handlePainelResizeKeyDown}
            className="hidden md:flex absolute top-0 right-0 h-full w-2 cursor-ew-resize items-center justify-center focus:outline-none z-20"
          >
            <span className="h-10 w-1 rounded-full bg-slate-300 group-hover:bg-emerald-500 transition" />
          </div>
        </aside>

        <main
          className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
            !selectedTicket ? "hidden md:flex" : "flex"
          }`}
        >
          <ChatView
            ticket={selectedTicket}
            onBack={() => setSelectedTicketId(null)}
            onSendMessage={handleSendMessage}
            onNavigateToTicketCode={handleNavigateToTicketCode}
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