import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type WheelEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Ban,
  BarChart3,
  CalendarClock,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Filter,
  Flame,
  Lock,
  LogOut,
  Menu,
  Mic,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  Square,
  Trash2,
  Tv,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wrench,
  X,
} from "lucide-react";
import type {
  MessageType,
  Ticket,
  TicketMessage,
  TicketPriority,
  TicketStatus,
} from "../types/ticket";
import {
  formatMessageTimestamp,
  getMessagePreviewLabel,
  parseMessageTimestamp,
} from "../utils/ticketMessages";
import {
  applyStatusTransitionTimestamps,
  formatDurationFromMs,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "../utils/ticketWorkflow";
import { scrollItemToHorizontalCenter } from "../utils/scroll";
import { useAutoScrollToBottom } from "../hooks/useAutoScrollToBottom";
import {
  carregarCadastros,
  gerarIdCadastro,
  salvarCadastros,
} from "../utils/cadastrosStore";
import {
  formatarPrazo,
  resolverPrazo,
  rotuloOrigemPrazo,
  tempoLiquidoMs,
} from "../utils/prazos";
import type {
  Cadastros,
  EquipamentoCadastro,
  SecaoCadastro,
} from "../types/cadastros";
import { CameraModal } from "./CameraModal";
import { StatusCircle } from "./StatusCircle";
import { TiDashboard } from "./TiDashboard";
import { TiAgenda } from "./TiAgenda";
import { TiTvDashboard } from "./TiTvDashboard";
import { AgendamentoModal } from "./AgendamentoModal";
import { EquipamentoModal } from "./EquipamentoModal";
import type { DadosEquipamento } from "./EquipamentoModal";
import { TiCadastros } from "./cadastros/TiCadastros";
import { SECOES_CADASTRO } from "./cadastros/secoesCadastro";
import { gerarCodigoChamado, gerarId } from "../utils/tickets";
import { PrazoProgressBar } from "./PrazoProgressBar";

type TiTicket = Ticket & {
  collaborators?: string[];
  requesterName?: string;
  openedByTi?: boolean;
  openedByName?: string;
  sourceTicketId?: string;
  sourceTicketCode?: string;
  sourceMessageId?: string;
  spawnedTicketCodes?: Record<string, string>;
};

interface TiWorkspaceProps {
  tickets: Ticket[];
  onUpdateTicket: (updatedTicket: Ticket) => void;
  onCreateTicket?: (
    newTicket: Ticket,
    context?: { sourceTicketId?: string; sourceMessageId?: string },
  ) => void;
  onLogout?: () => void;
  nomeUsuario?: string;
  onCarregarDemonstracao?: () => void;
  onSendMessage: (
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
  ) => void;
  onSwitchToUserView: () => void;
}

type TiStatusFilter = "todos" | "abertos" | "nao-lidos" | TicketStatus;

const TI_FILTER_TABS: { id: TiStatusFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "abertos", label: "Em fila" },
  { id: "nao-lidos", label: "Não lidos" },
  { id: "aberto", label: "Abertos" },
  { id: "em_atendimento", label: "Em atendimento" },
  { id: "aguardando_usuario", label: "Aguardando usuário" },
  { id: "resolvido", label: "Resolvidos" },
  { id: "cancelado", label: "Cancelados" },
];

// Largura da fila de chamados (coluna esquerda da TI) no desktop: o
// usuário arrasta a borda direita para ajustar, entre 280 e 520 px,
// e a largura fica salva no navegador.
const FILA_LARGURA_KEY = "whatshelp_fila_largura";
const FILA_LARGURA_MIN = 280;
const FILA_LARGURA_MAX = 520;
const FILA_LARGURA_PADRAO = 384;

const STATUS_OPTIONS: { id: TicketStatus; label: string }[] = [
  { id: "aberto", label: "Aberto" },
  { id: "em_atendimento", label: "Em atendimento" },
  { id: "aguardando_usuario", label: "Aguardando usuário" },
  { id: "resolvido", label: "Resolvido" },
  { id: "cancelado", label: "Cancelado" },
];

const PRIORITY_OPTIONS: { id: TicketPriority; label: string }[] = [
  { id: "baixa", label: "Baixa" },
  { id: "media", label: "Média" },
  { id: "alta", label: "Alta" },
];

const CATEGORY_SUGGESTIONS = [
  "Sistemas / Software",
  "Hardware / Equipamento",
  "Impressora / Periféricos",
  "Rede / Internet / VPN",
  "Acessos / Permissões",
  "Outros",
];

const SWIPE_THRESHOLD_RATIO = 0.14;
const MIN_SWIPE_VELOCITY = 0.35;
const ASSUME_TICKET_BUTTON_CLASSES =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/50 ring-2 ring-rose-300 hover:bg-rose-700 hover:shadow-rose-600/60 motion-reduce:animate-none animate-pulse shrink-0 cursor-pointer";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function detectFileMessageType(file: File): MessageType {
  if (
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  ) {
    return "pdf";
  }
  if (file.type.startsWith("video/")) {
    return "video";
  }
  if (file.type.startsWith("image/")) {
    return "image";
  }
  return "file";
}

function formatReadableDateTime(isoString?: string): string {
  if (!isoString) return "Não registrado";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Data inválida";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function hasInitialReportDefined(ticket: Ticket): boolean {
  return Boolean(
    ticket.initialReportMessageId?.trim() || ticket.titlePreview?.trim(),
  );
}

function normalizePersonName(name?: string): string {
  return (name ?? "").trim().toLowerCase();
}

function resolveRequesterName(
  ticket: TiTicket,
  message: TicketMessage,
): string {
  if (message.sender === "user" && message.senderName?.trim()) {
    return message.senderName.trim();
  }
  if (ticket.requesterName?.trim()) {
    return ticket.requesterName.trim();
  }
  const firstUserMsg = ticket.messages.find(
    (m) => m.sender === "user" && m.senderName?.trim(),
  );
  return firstUserMsg?.senderName?.trim() || "Solicitante";
}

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

// Chamado aberto com o prazo já vencido, na data/hora atual.
function estaComPrazoVencido(ticket: Ticket, cadastros: Cadastros): boolean {
  const prazo = resolverPrazo(ticket, cadastros);
  if (!prazo) return false;
  if (prazo.tipo === "data") {
    return prazo.vencimento ? Date.now() > prazo.vencimento.getTime() : false;
  }
  return tempoLiquidoMs(ticket, Date.now()) > (prazo.minutos ?? 0) * 60_000;
}

function getMissingClosingFields(
  ticket: Ticket,
  cadastros?: Cadastros,
): string[] {
  const missing: string[] = [];

  if (
    cadastros &&
    estaComPrazoVencido(ticket, cadastros) &&
    !ticket.delayJustification?.trim()
  ) {
    missing.push("Justificativa do atraso");
  }
  if (!ticket.assignedTo?.trim()) {
    missing.push("Técnico Responsável");
  }
  if (!ticket.internalSubject?.trim()) {
    missing.push("Assunto Oficial");
  }
  if (!ticket.category?.trim()) {
    missing.push("Categoria");
  }
  if (!ticket.resolutionNotes?.trim()) {
    missing.push("Solução Aplicada");
  }
  if (!hasInitialReportDefined(ticket)) {
    missing.push("Relato Inicial");
  }
  if (!ticket.unit?.trim()) {
    missing.push("Unidade");
  }
  if (!ticket.sector?.trim()) {
    missing.push("Setor");
  }

  return missing;
}

export function TiWorkspace({
  tickets,
  onUpdateTicket,
  onCreateTicket,
  onLogout,
  nomeUsuario,
  onCarregarDemonstracao,
  onSendMessage,
  onSwitchToUserView,
}: TiWorkspaceProps) {
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<
    "dashboard" | "tv" | "tickets" | "agenda" | "cadastros"
  >("dashboard");
  const [activeCadastro, setActiveCadastro] =
    useState<SecaoCadastro>("usuarios");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem("ti_sidebar_collapsed") === "1",
  );
  // Na aba Painel TV, entrar em tela cheia esconde o cabeçalho e a
  // barra lateral, para a TV mostrar só o painel.
  const [emTelaCheia, setEmTelaCheia] = useState(false);
  useEffect(() => {
    const sincronizar = () =>
      setEmTelaCheia(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sincronizar);
    return () => document.removeEventListener("fullscreenchange", sincronizar);
  }, []);
  const [cadastros, setCadastros] = useState<Cadastros>(() =>
    carregarCadastros(),
  );
  // "Agora" da área da TI, atualizado a cada 30 s: os cálculos de
  // tempo líquido e de prazo vencido usam este valor em vez de
  // Date.now() direto no render.
  const [agoraMs, setAgoraMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setAgoraMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TiStatusFilter>("abertos");
  const [larguraFila, setLarguraFila] = useState<number>(() => {
    const salvo = Number(localStorage.getItem(FILA_LARGURA_KEY));
    return Number.isFinite(salvo) &&
      salvo >= FILA_LARGURA_MIN &&
      salvo <= FILA_LARGURA_MAX
      ? salvo
      : FILA_LARGURA_PADRAO;
  });
  const [isDesktop, setIsDesktop] = useState<boolean>(
    () => window.matchMedia("(min-width: 1024px)").matches,
  );
  const larguraFilaRef = useRef(larguraFila);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    larguraFilaRef.current = larguraFila;
  }, [larguraFila]);

  // Arrastar a borda direita da fila ajusta a largura (só no desktop).
  // A largura é salva ao soltar o mouse.
  const handleFilaResizePointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (!isDesktop) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = larguraFilaRef.current;
    let larguraAtual = startWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(
        FILA_LARGURA_MAX,
        Math.max(FILA_LARGURA_MIN, startWidth + ev.clientX - startX),
      );
      larguraAtual = next;
      setLarguraFila(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      localStorage.setItem(FILA_LARGURA_KEY, String(larguraAtual));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleFilaResizeKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? -10 : 10;
    const next = Math.min(
      FILA_LARGURA_MAX,
      Math.max(FILA_LARGURA_MIN, larguraFilaRef.current + delta),
    );
    larguraFilaRef.current = next;
    setLarguraFila(next);
    localStorage.setItem(FILA_LARGURA_KEY, String(next));
  };
  const [priorityFilter, setPriorityFilter] = useState<
    "todas" | TicketPriority
  >("todas");
  const [unitFilter, setUnitFilter] = useState<string>("todas");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("todos");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [technicianName, setTechnicianName] = useState<string>(() => {
    return localStorage.getItem("ti_technician_name") || "Analista TI";
  });

  const [draft, setDraft] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [showMobileCameraMenu, setShowMobileCameraMenu] = useState(false);
  const [isInternalNoteMode, setIsInternalNoteMode] = useState(false);
  const [isDetailsPanelCollapsed, setIsDetailsPanelCollapsed] = useState(false);
  const [prazoManualAberto, setPrazoManualAberto] = useState(false);
  // Campos obrigatorios que faltaram na ultima tentativa de finalizar:
  // ficam vermelhos na ficha ate serem preenchidos, sem caixa de
  // mensagem no fim (que gerava barra de rolagem).
  const [camposPendentes, setCamposPendentes] = useState<string[]>([]);
  const [prazoManualTicketId, setPrazoManualTicketId] =
    useState(selectedTicketId);

  // O prazo manual começa recolhido a cada chamado aberto.
  if (prazoManualTicketId !== selectedTicketId) {
    setPrazoManualTicketId(selectedTicketId);
    setPrazoManualAberto(false);
    setCamposPendentes([]);
  }
  const [mobileDetailTab, setMobileDetailTab] = useState<"chat" | "details">(
    "chat",
  );
  const [timeValidationError, setTimeValidationError] = useState<string | null>(
    null,
  );

  const [openMessageMenuId, setOpenMessageMenuId] = useState<string | null>(
    null,
  );
  const [messageForNewTicket, setMessageForNewTicket] =
    useState<TicketMessage | null>(null);
  const [newTicketPriority, setNewTicketPriority] =
    useState<TicketPriority>("media");

  // Abrir chamado em nome de outra pessoa (a TI abre, o solicitante é outro)
  const [isOpenOnBehalfModalOpen, setIsOpenOnBehalfModalOpen] = useState(false);
  const [onBehalfRequester, setOnBehalfRequester] = useState("");
  const [onBehalfSubject, setOnBehalfSubject] = useState("");
  const [onBehalfDescription, setOnBehalfDescription] = useState("");
  const [onBehalfUnit, setOnBehalfUnit] = useState("");
  const [onBehalfSector, setOnBehalfSector] = useState("");
  const [onBehalfCategory, setOnBehalfCategory] = useState("");
  const [onBehalfPriority, setOnBehalfPriority] =
    useState<TicketPriority>("media");
  const [onBehalfError, setOnBehalfError] = useState<string | null>(null);

  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingFilter, setIsDraggingFilter] = useState(false);
  const [isHorizontalLock, setIsHorizontalLock] = useState(false);

  const [detailDragOffsetX, setDetailDragOffsetX] = useState(0);
  const [isDraggingDetailTab, setIsDraggingDetailTab] = useState(false);
  const [isDetailHorizontalLock, setIsDetailHorizontalLock] = useState(false);

  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pagerViewportRef = useRef<HTMLDivElement | null>(null);
  const detailPagerViewportRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const secondsRef = useRef(0);
  const suppressClickRef = useRef(false);
  const suppressDetailClickRef = useRef(false);
  const pushedMobileTicketHistoryRef = useRef(false);
  const ignoreNextPopstateRef = useRef(false);
  const sessionBlobUrlsRef = useRef<string[]>([]);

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

  const detailSwipeStateRef = useRef<{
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

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isAgendamentoModalOpen, setIsAgendamentoModalOpen] = useState(false);
  const [isEquipamentoModalOpen, setIsEquipamentoModalOpen] = useState(false);
  // Aviso de colagem bloqueada no campo Assunto Oficial.
  const [assuntoColarAviso, setAssuntoColarAviso] = useState(false);
  const [cancelReasonDraft, setCancelReasonDraft] = useState("");
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(
    null,
  );

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferTargetDraft, setTransferTargetDraft] = useState("");
  const [transferNoteDraft, setTransferNoteDraft] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteTargetDraft, setInviteTargetDraft] = useState("");
  const [inviteReasonDraft, setInviteReasonDraft] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const trackBlobUrl = (url: string): string => {
    if (url.startsWith("blob:")) {
      sessionBlobUrlsRef.current.push(url);
    }
    return url;
  };

  useEffect(() => {
    localStorage.setItem("ti_technician_name", technicianName);
  }, [technicianName]);

  useEffect(() => {
    salvarCadastros(cadastros);
  }, [cadastros]);

  useEffect(() => {
    localStorage.setItem(
      "ti_sidebar_collapsed",
      isSidebarCollapsed ? "1" : "0",
    );
  }, [isSidebarCollapsed]);

  const navegarPara = (
    aba: "dashboard" | "tv" | "tickets" | "agenda" | "cadastros",
    cadastro?: SecaoCadastro,
  ) => {
    if (cadastro) setActiveCadastro(cadastro);
    setActiveWorkspaceTab(aba);
    setIsSidebarOpen(false);
  };

  useEffect(() => {
    if (!isRecording) return;

    const timer = window.setInterval(() => {
      secondsRef.current += 1;
      setRecordingSeconds(secondsRef.current);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      sessionBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      sessionBlobUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!openMessageMenuId) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-message-action-menu]")) return;
      setOpenMessageMenuId(null);
    };
    window.addEventListener("click", handleOutsideClick);
    return () => window.removeEventListener("click", handleOutsideClick);
  }, [openMessageMenuId]);

  const selectedTicket = useMemo(
    () => (tickets.find((t) => t.id === selectedTicketId) as TiTicket) ?? null,
    [tickets, selectedTicketId],
  );

  // Chamado fechado (resolvido ou cancelado): a ficha fica travada
  // para edição, o envio de mensagens públicas fica bloqueado e só
  // notas internas da TI continuam permitidas. Depois de fechado,
  // permanece fechado — não há como reabrir.
  const isTicketClosed =
    selectedTicket?.status === "resolvido" ||
    selectedTicket?.status === "cancelado";

  // Destaque vermelho dos campos pendentes: some sozinho conforme o
  // tecnico preenche cada campo.
  const pendentesAtuais =
    camposPendentes.length > 0 && selectedTicket
      ? getMissingClosingFields(selectedTicket, cadastros).filter((campo) =>
          camposPendentes.includes(campo),
        )
      : [];
  const campoPendente = (nome: string) => pendentesAtuais.includes(nome);
  const estiloCampo = (nome: string, base: string) =>
    `${base} ${
      campoPendente(nome)
        ? "border-rose-500 bg-rose-50 focus:border-rose-600"
        : "border-slate-300 bg-white focus:border-emerald-600"
    }`;
  const estiloRotulo = (nome: string, base: string) =>
    `${base} ${campoPendente(nome) ? "text-rose-600" : "text-slate-600"}`;

  // Modo efetivo do compositor: em chamado fechado só existem notas
  // internas, então o modo público fica indisponível (derivado, sem
  // setState em efeito).
  const modoNotaInterna = isTicketClosed || isInternalNoteMode;

  // Igual ao WhatsApp: abrir o chamado marca as mensagens do usuário
  // como lidas pela TI. Também vale quando chega mensagem nova com o
  // chamado já aberto — nesse caso a TI está vendo a conversa.
  useEffect(() => {
    if (selectedTicket && (selectedTicket.unreadCountTi ?? 0) > 0) {
      onUpdateTicket({ ...selectedTicket, unreadCountTi: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTicket]);

  const knownTechnicians = useMemo(() => {
    const names = new Set<string>();
    if (technicianName.trim()) {
      names.add(technicianName.trim());
    }
    cadastros.usuarios.forEach((u) => {
      if (u.ativo && u.perfil === "TI" && u.nome.trim()) {
        names.add(u.nome.trim());
      }
    });
    tickets.forEach((t) => {
      const tiTicket = t as TiTicket;
      if (tiTicket.assignedTo?.trim()) {
        names.add(tiTicket.assignedTo.trim());
      }
      tiTicket.collaborators?.forEach((c) => {
        if (c.trim()) names.add(c.trim());
      });
      tiTicket.messages.forEach((m) => {
        if (
          m.sender === "ti" &&
          m.senderName?.trim() &&
          m.senderName.trim() !== "Suporte TI"
        ) {
          names.add(m.senderName.trim());
        }
      });
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [tickets, technicianName, cadastros]);

  // Rótulos de situação e prioridade vêm dos cadastros (só os ativos).
  // Os códigos são fixos; se o cadastro estiver vazio, volta o padrão.
  const statusOptions = useMemo(() => {
    const ativos = cadastros.situacoes.filter((s) => s.ativo);
    if (ativos.length === 0) return STATUS_OPTIONS;
    return ativos.map((s) => ({
      id: s.id as TicketStatus,
      label: s.nome,
    }));
  }, [cadastros]);

  const priorityOptions = useMemo(() => {
    const ativos = cadastros.prioridades.filter((p) => p.ativo);
    if (ativos.length === 0) return PRIORITY_OPTIONS;
    return ativos.map((p) => ({
      id: p.id as TicketPriority,
      label: p.nome,
    }));
  }, [cadastros]);

  const availableUnits = useMemo(() => {
    const fromCadastros = cadastros.unidades
      .filter((u) => u.ativo)
      .map((u) => u.nome.trim())
      .filter(Boolean);
    if (fromCadastros.length > 0) {
      return Array.from(new Set(fromCadastros)).sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      );
    }
    const set = new Set<string>();
    tickets.forEach((t) => {
      if (t.unit?.trim()) set.add(t.unit.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [tickets, cadastros]);

  const availableCategories = useMemo(() => {
    const fromCadastros = cadastros.categorias
      .filter((c) => c.ativo)
      .map((c) => c.nome.trim())
      .filter(Boolean);
    const set = new Set<string>(fromCadastros);
    if (set.size === 0) {
      CATEGORY_SUGGESTIONS.forEach((c) => set.add(c));
    }
    tickets.forEach((t) => {
      if (t.category?.trim()) set.add(t.category.trim());
    });
    return Array.from(set);
  }, [tickets, cadastros]);

  const knownRequesters = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => {
      const tiTicket = t as TiTicket;
      if (tiTicket.requesterName?.trim()) {
        set.add(tiTicket.requesterName.trim());
      }
      tiTicket.messages.forEach((m) => {
        if (m.sender === "user" && m.senderName?.trim()) {
          set.add(m.senderName.trim());
        }
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [tickets]);

  const availableSectors = useMemo(() => {
    const fromCadastros = cadastros.setores
      .filter((s) => s.ativo)
      .map((s) => s.nome.trim())
      .filter(Boolean);
    const set = new Set<string>(fromCadastros);
    tickets.forEach((t) => {
      if (t.sector?.trim()) set.add(t.sector.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [tickets, cadastros]);

  const availableEquipments = useMemo(() => {
    return cadastros.equipamentos
      .filter((e) => e.ativo)
      .map((e) => e.nome.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [cadastros]);

  useAutoScrollToBottom(
    messagesContainerRef,
    selectedTicket?.id,
    selectedTicket?.messages.length,
  );

  // Reseta o estado da Ficha e dos modais quando outro chamado é
  // selecionado (ou quando o motivo de cancelamento do chamado muda).
  // Padrão "ajustar o estado durante o render" do React: evita o
  // efeito que sincronizava estado e causava renders em cascata.
  const [chamadoAnteriorId, setChamadoAnteriorId] = useState(selectedTicketId);
  const [motivoCancelamentoAnterior, setMotivoCancelamentoAnterior] = useState(
    selectedTicket?.cancellationReason ?? "",
  );
  const motivoCancelamentoAtual = selectedTicket?.cancellationReason ?? "";
  if (
    chamadoAnteriorId !== selectedTicketId ||
    motivoCancelamentoAnterior !== motivoCancelamentoAtual
  ) {
    setChamadoAnteriorId(selectedTicketId);
    setMotivoCancelamentoAnterior(motivoCancelamentoAtual);
    setTimeValidationError(null);
    setCamposPendentes([]);
    setIsCancelModalOpen(false);
    setCancelReasonError(null);
    setCancelReasonDraft(motivoCancelamentoAtual);
    setIsTransferModalOpen(false);
    setTransferTargetDraft("");
    setTransferNoteDraft("");
    setTransferError(null);
    setIsInviteModalOpen(false);
    setInviteTargetDraft("");
    setInviteReasonDraft("");
    setInviteError(null);
    setOpenMessageMenuId(null);
    setMessageForNewTicket(null);
    setShowMobileCameraMenu(false);
  }

  useEffect(() => {
    const isMobileViewport = window.innerWidth < 1024;
    if (isMobileViewport && selectedTicketId) {
      if (!pushedMobileTicketHistoryRef.current) {
        window.history.pushState(
          { tiTicketView: true, ticketId: selectedTicketId },
          "",
          window.location.href,
        );
        pushedMobileTicketHistoryRef.current = true;
      }
    } else {
      pushedMobileTicketHistoryRef.current = false;
    }
  }, [selectedTicketId]);

  useEffect(() => {
    const handlePopState = () => {
      if (ignoreNextPopstateRef.current) {
        ignoreNextPopstateRef.current = false;
        return;
      }

      if (window.innerWidth < 1024 && selectedTicketId) {
        if (mobileDetailTab === "details") {
          setMobileDetailTab("chat");
          window.history.pushState(
            { tiTicketView: true, ticketId: selectedTicketId },
            "",
            window.location.href,
          );
          return;
        }

        pushedMobileTicketHistoryRef.current = false;
        setSelectedTicketId(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [selectedTicketId, mobileDetailTab]);

  const handleBackToQueue = () => {
    setSelectedTicketId(null);
    if (pushedMobileTicketHistoryRef.current) {
      pushedMobileTicketHistoryRef.current = false;
      ignoreNextPopstateRef.current = true;
      window.history.back();
    }
  };

  const matchesStatusFilter = (ticket: Ticket, filter: TiStatusFilter) => {
    if (filter === "todos") return true;
    if (filter === "abertos") {
      return ticket.status !== "resolvido" && ticket.status !== "cancelado";
    }
    if (filter === "nao-lidos") {
      return ((ticket as TiTicket).unreadCountTi ?? 0) > 0;
    }
    return ticket.status === filter;
  };

  const matchesAttributeFilters = (ticket: TiTicket) => {
    const q = searchQuery.trim().toLowerCase();

    if (priorityFilter !== "todas" && ticket.priority !== priorityFilter) {
      return false;
    }

    if (unitFilter !== "todas") {
      const normalizedUnit = ticket.unit?.trim() || "Não informada";
      if (normalizedUnit !== unitFilter) return false;
    }

    if (categoryFilter !== "todas") {
      const normalizedCategory = ticket.category?.trim() || "Não categorizado";
      if (normalizedCategory !== categoryFilter) return false;
    }

    if (assigneeFilter !== "todos") {
      const normalizedAssignee = ticket.assignedTo?.trim() || "Sem responsável";
      if (normalizedAssignee !== assigneeFilter) return false;
    }

    if (!q) return true;

    const haystack = [
      ticket.code,
      ticket.titlePreview,
      ticket.internalSubject,
      ticket.internalDescription,
      ticket.unit,
      ticket.sector,
      ticket.category,
      ticket.internalEquipment,
      ticket.assignedTo,
      ticket.requesterName,
      ticket.sourceTicketCode,
      ...(ticket.collaborators ?? []),
      ticket.cancellationReason,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  };

  const getTicketsForFilter = (filter: TiStatusFilter) => {
    return sortTicketsByRecentActivity(
      tickets.filter((ticket) => {
        const tiTicket = ticket as TiTicket;
        if (!matchesStatusFilter(tiTicket, filter)) {
          return false;
        }
        return matchesAttributeFilters(tiTicket);
      }),
    );
  };

  const counts = useMemo(() => {
    const attributeFiltered = tickets.filter((t) =>
      matchesAttributeFilters(t as TiTicket),
    );
    return {
      todos: attributeFiltered.length,
      abertos: attributeFiltered.filter(
        (t) => t.status !== "resolvido" && t.status !== "cancelado",
      ).length,
      "nao-lidos": attributeFiltered.filter(
        (t) => ((t as TiTicket).unreadCountTi ?? 0) > 0,
      ).length,
      aberto: attributeFiltered.filter((t) => t.status === "aberto").length,
      em_atendimento: attributeFiltered.filter(
        (t) => t.status === "em_atendimento",
      ).length,
      aguardando_usuario: attributeFiltered.filter(
        (t) => t.status === "aguardando_usuario",
      ).length,
      resolvido: attributeFiltered.filter((t) => t.status === "resolvido")
        .length,
      cancelado: attributeFiltered.filter((t) => t.status === "cancelado")
        .length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tickets,
    priorityFilter,
    unitFilter,
    categoryFilter,
    assigneeFilter,
    searchQuery,
  ]);

  const activeStatusItems = useMemo(
    () => getTicketsForFilter(statusFilter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      tickets,
      statusFilter,
      priorityFilter,
      unitFilter,
      categoryFilter,
      assigneeFilter,
      searchQuery,
    ],
  );

  const totalFilteredRecords = activeStatusItems.length;

  const hasActiveExtraFilters =
    priorityFilter !== "todas" ||
    unitFilter !== "todas" ||
    categoryFilter !== "todas" ||
    assigneeFilter !== "todos" ||
    searchQuery.trim().length > 0;

  const activeExtraFilterCount = [
    priorityFilter !== "todas",
    unitFilter !== "todas",
    categoryFilter !== "todas",
    assigneeFilter !== "todos",
  ].filter(Boolean).length;

  const handleResetFilters = () => {
    setPriorityFilter("todas");
    setUnitFilter("todas");
    setCategoryFilter("todas");
    setAssigneeFilter("todos");
    setSearchQuery("");
  };

  const handleSelectFilter = (nextFilter: TiStatusFilter) => {
    setStatusFilter(nextFilter);
    scrollItemToHorizontalCenter(
      filterBarRef.current,
      tabRefs.current[nextFilter],
    );
  };

  const handleNavigateToTicketCode = (ticketCode: string) => {
    const normalized = ticketCode.trim().toLowerCase();
    const target = tickets.find(
      (t) => t.code?.trim().toLowerCase() === normalized,
    );
    if (!target) return;

    handleResetFilters();
    if (target.status === "resolvido" || target.status === "cancelado") {
      handleSelectFilter(target.status);
    } else {
      handleSelectFilter("abertos");
    }

    setActiveWorkspaceTab("tickets");
    setSelectedTicketId(target.id);
    setMobileDetailTab("chat");
  };

  const handleWheelFilterBar = (e: WheelEvent<HTMLDivElement>) => {
    const el = filterBarRef.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth) return;

    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  const activeTabIndex = TI_FILTER_TABS.findIndex((t) => t.id === statusFilter);

  const clampDeltaForCurrentFilter = (
    rawDeltaX: number,
    viewportWidth: number,
  ): number => {
    if (activeTabIndex <= 0 && rawDeltaX > 0) {
      return rawDeltaX * 0.2;
    }
    if (activeTabIndex >= TI_FILTER_TABS.length - 1 && rawDeltaX < 0) {
      return rawDeltaX * 0.2;
    }
    const maxWidth = viewportWidth || 360;
    const sign = rawDeltaX < 0 ? -1 : 1;
    return sign * Math.min(Math.abs(rawDeltaX), maxWidth);
  };

  const handleListPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, input, textarea, select")) {
      return;
    }

    suppressClickRef.current = false;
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

      suppressClickRef.current = true;
      setIsDraggingFilter(true);
    }

    const allowedDelta = clampDeltaForCurrentFilter(dx, st.viewportWidth);
    st.currentDeltaX = allowedDelta;
    setDragOffsetX(allowedDelta);
  };

  const handleListClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClickRef.current = false;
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

    if (goNext && activeTabIndex < TI_FILTER_TABS.length - 1) {
      handleSelectFilter(TI_FILTER_TABS[activeTabIndex + 1].id);
    } else if (goPrev && activeTabIndex > 0) {
      handleSelectFilter(TI_FILTER_TABS[activeTabIndex - 1].id);
    }
  };

  const handleDetailPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 1024) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        "input, textarea, select, iframe, video, audio, [data-message-action-menu]",
      )
    ) {
      return;
    }

    suppressDetailClickRef.current = false;
    const viewportWidth =
      detailPagerViewportRef.current?.clientWidth ||
      e.currentTarget.clientWidth ||
      360;

    detailSwipeStateRef.current = {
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
    setIsDetailHorizontalLock(false);
    setIsDraggingDetailTab(false);
  };

  const handleDetailPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = detailSwipeStateRef.current;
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
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;

      const isHorizontal = Math.abs(dx) > Math.abs(dy) * 1.25;
      st.lockedHorizontal = isHorizontal;
      setIsDetailHorizontalLock(isHorizontal);

      if (!isHorizontal) {
        st.active = false;
        setIsDraggingDetailTab(false);
        setDetailDragOffsetX(0);
        return;
      }

      suppressDetailClickRef.current = true;
      setIsDraggingDetailTab(true);
    }

    let allowedDelta: number;
    if (mobileDetailTab === "chat" && dx > 0) {
      allowedDelta = dx * 0.2;
    } else if (mobileDetailTab === "details" && dx < 0) {
      allowedDelta = dx * 0.2;
    } else {
      const maxWidth = st.viewportWidth || 360;
      const sign = dx < 0 ? -1 : 1;
      allowedDelta = sign * Math.min(Math.abs(dx), maxWidth);
    }

    st.currentDeltaX = allowedDelta;
    setDetailDragOffsetX(allowedDelta);
  };

  const handleDetailClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressDetailClickRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    suppressDetailClickRef.current = false;
  };

  const finishDetailSwipeGesture = () => {
    const st = detailSwipeStateRef.current;
    if (!st.active) return;

    const finalDelta = st.currentDeltaX;
    const wasHorizontal = st.lockedHorizontal === true;
    const threshold = Math.max(
      40,
      (st.viewportWidth || 360) * SWIPE_THRESHOLD_RATIO,
    );

    const goDetails =
      wasHorizontal &&
      mobileDetailTab === "chat" &&
      (finalDelta <= -threshold || st.velocityX <= -MIN_SWIPE_VELOCITY);
    const goChat =
      wasHorizontal &&
      mobileDetailTab === "details" &&
      (finalDelta >= threshold || st.velocityX >= MIN_SWIPE_VELOCITY);

    st.active = false;
    st.lockedHorizontal = null;
    st.currentDeltaX = 0;

    setIsDetailHorizontalLock(false);
    setIsDraggingDetailTab(false);
    setDetailDragOffsetX(0);

    if (goDetails) {
      setMobileDetailTab("details");
    } else if (goChat) {
      setMobileDetailTab("chat");
    }
  };

  const handleFieldChange = <K extends keyof Ticket>(
    field: K,
    value: Ticket[K],
  ) => {
    if (!selectedTicket) return;
    // Ficha de chamado fechado é somente leitura.
    if (
      selectedTicket.status === "resolvido" ||
      selectedTicket.status === "cancelado"
    ) {
      return;
    }
    onUpdateTicket({
      ...selectedTicket,
      [field]: value,
    });
  };

  // Os dois campos do prazo manual são excludentes e precisam ser
  // gravados juntos: definir um limpa o outro. Duas chamadas seguidas
  // de handleFieldChange se sobrescreveriam.
  const handleManualDeadlineChange = (
    minutos: number | undefined,
    vencimento: string | undefined,
  ) => {
    if (!selectedTicket) return;
    if (
      selectedTicket.status === "resolvido" ||
      selectedTicket.status === "cancelado"
    ) {
      return;
    }
    onUpdateTicket({
      ...selectedTicket,
      deadlineMinutes: minutos,
      deadlineDueAt: vencimento,
    });
  };

  const handleOpenNewTicketModal = (message: TicketMessage) => {
    setOpenMessageMenuId(null);
    setMessageForNewTicket(message);
    setNewTicketPriority(selectedTicket?.priority || "media");
  };

  const handleConfirmCreateTicketFromMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !messageForNewTicket) return;

    const existingCode =
      selectedTicket.spawnedTicketCodes?.[messageForNewTicket.id];
    if (existingCode) {
      setMessageForNewTicket(null);
      return;
    }

    const nowIso = new Date().toISOString();
    const nowTimeLabel = new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const newCode = gerarCodigoChamado(tickets);
    const newId = gerarId("ticket");
    const requester = resolveRequesterName(selectedTicket, messageForNewTicket);
    const actor = technicianName.trim() || "Analista TI";
    const previewText =
      messageForNewTicket.type === "text"
        ? messageForNewTicket.content.trim()
        : getMessagePreviewLabel(messageForNewTicket);

    const originNote = `Chamado aberto pela TI (${actor}) a partir de mensagem do chamado ${selectedTicket.code}.`;

    const initialMessages: TicketMessage[] = [
      {
        id: gerarId("msg"),
        sender: "ti",
        senderName: actor,
        type: "text",
        content: originNote,
        sentAt: nowIso,
        createdAt: nowTimeLabel,
        isInternalNote: true,
      },
      {
        ...messageForNewTicket,
        id: gerarId("msg"),
        sender: "user",
        senderName: requester,
        sentAt: messageForNewTicket.sentAt || nowIso,
        createdAt: messageForNewTicket.createdAt || nowTimeLabel,
        isInternalNote: false,
      },
    ];

    const newTicket: TiTicket = {
      id: newId,
      code: newCode,
      status: "aberto",
      priority: newTicketPriority,
      titlePreview: previewText,
      initialReportMessageId: initialMessages[1].id,
      openedAt: nowIso,
      updatedAt: nowTimeLabel,
      unit: selectedTicket.unit,
      sector: selectedTicket.sector,
      requesterName: requester,
      openedByTi: true,
      sourceTicketId: selectedTicket.id,
      sourceTicketCode: selectedTicket.code,
      sourceMessageId: messageForNewTicket.id,
      internalDescription: originNote,
      messages: initialMessages,
    };

    const updatedSourceTicket: TiTicket = {
      ...selectedTicket,
      spawnedTicketCodes: {
        ...(selectedTicket.spawnedTicketCodes ?? {}),
        [messageForNewTicket.id]: newCode,
      },
      updatedAt: nowTimeLabel,
    };

    onUpdateTicket(updatedSourceTicket);

    if (onCreateTicket) {
      onCreateTicket(newTicket, {
        sourceTicketId: selectedTicket.id,
        sourceMessageId: messageForNewTicket.id,
      });
    } else {
      onUpdateTicket(newTicket);
    }

    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: actor,
      type: "text",
      content: `Novo chamado ${newCode} aberto para ${requester} (prioridade ${newTicketPriority}) a partir da mensagem selecionada.`,
      isInternalNote: true,
    });

    setMessageForNewTicket(null);
  };

  const openOnBehalfModal = () => {
    setOnBehalfRequester("");
    setOnBehalfSubject("");
    setOnBehalfDescription("");
    setOnBehalfUnit("");
    setOnBehalfSector("");
    setOnBehalfCategory("");
    setOnBehalfPriority("media");
    setOnBehalfError(null);
    setIsOpenOnBehalfModalOpen(true);
  };

  const handleConfirmCreateTicketOnBehalf = (e: React.FormEvent) => {
    e.preventDefault();

    const requester = onBehalfRequester.trim();
    const subject = onBehalfSubject.trim();
    const description = onBehalfDescription.trim();
    const missing: string[] = [];
    if (!requester) missing.push("Solicitante (em nome de quem)");
    if (!subject) missing.push("Assunto");
    if (!description) missing.push("Descrição");
    if (missing.length > 0) {
      setOnBehalfError(`Preencha: ${missing.join(", ")}.`);
      return;
    }

    const nowIso = new Date().toISOString();
    const nowTimeLabel = new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const newCode = gerarCodigoChamado(tickets);
    const newId = gerarId("ticket");
    const actor = technicianName.trim() || "Analista TI";
    const originNote = `Chamado aberto pela TI (${actor}) em nome de ${requester}.`;

    const userMessage: TicketMessage = {
      id: gerarId("msg"),
      sender: "user",
      senderName: requester,
      type: "text",
      content: description,
      sentAt: nowIso,
      createdAt: nowTimeLabel,
      isInternalNote: false,
    };

    const newTicket: TiTicket = {
      id: newId,
      code: newCode,
      status: "aberto",
      priority: onBehalfPriority,
      titlePreview: subject.slice(0, 60),
      internalSubject: subject,
      initialReportMessageId: userMessage.id,
      openedAt: nowIso,
      updatedAt: nowTimeLabel,
      unit: onBehalfUnit.trim() || undefined,
      sector: onBehalfSector.trim() || undefined,
      category: onBehalfCategory.trim() || undefined,
      requesterName: requester,
      openedByTi: true,
      openedByName: actor,
      assignedTo: actor,
      internalDescription: originNote,
      messages: [
        {
          id: gerarId("msg"),
          sender: "ti",
          senderName: actor,
          type: "text",
          content: originNote,
          sentAt: nowIso,
          createdAt: nowTimeLabel,
          isInternalNote: true,
        },
        userMessage,
      ],
    };

    if (onCreateTicket) {
      onCreateTicket(newTicket);
    } else {
      onUpdateTicket(newTicket);
    }

    setIsOpenOnBehalfModalOpen(false);
    setOnBehalfRequester("");
    setOnBehalfSubject("");
    setOnBehalfDescription("");
    setOnBehalfUnit("");
    setOnBehalfSector("");
    setOnBehalfCategory("");
    setOnBehalfPriority("media");
    setOnBehalfError(null);
    handleSelectFilter("abertos");
    setActiveWorkspaceTab("tickets");
    setSelectedTicketId(newId);
    setMobileDetailTab("chat");
  };

  const handleSetInitialReport = (message: TicketMessage) => {
    if (
      !selectedTicket ||
      message.sender !== "user" ||
      message.isInternalNote ||
      !message.sentAt
    ) {
      return;
    }
    if (
      selectedTicket.status === "resolvido" ||
      selectedTicket.status === "cancelado"
    ) {
      return;
    }


    onUpdateTicket({
      ...selectedTicket,
      initialReportMessageId: message.id,
      titlePreview: getMessagePreviewLabel(message),
      openedAt: message.sentAt,
    });
  };

  const handleClearInitialReport = () => {
    if (!selectedTicket) return;
    if (
      selectedTicket.status === "resolvido" ||
      selectedTicket.status === "cancelado"
    ) {
      return;
    }

    onUpdateTicket({
      ...selectedTicket,
      initialReportMessageId: undefined,
      titlePreview: "",
      openedAt: undefined,
    });
  };

  const openCancelModal = () => {
    if (!selectedTicket) return;
    if (selectedTicket.status === "resolvido") return;
    setCamposPendentes([]);
    setCancelReasonDraft(selectedTicket.cancellationReason ?? "");
    setCancelReasonError(null);
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancellation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    const trimmedReason = cancelReasonDraft.trim();
    if (!trimmedReason) {
      setCancelReasonError(
        "Informe obrigatoriamente o motivo do cancelamento.",
      );
      return;
    }

    const nowTimeLabel = new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const senderLabel = technicianName.trim() || "Suporte TI";

    const transitioned = applyStatusTransitionTimestamps(
      selectedTicket,
      "cancelado",
    );

    onUpdateTicket({
      ...transitioned,
      assignedTo: transitioned.assignedTo || senderLabel,
      cancellationReason: trimmedReason,
      updatedAt: nowTimeLabel,
    });

    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: senderLabel,
      type: "text",
      content: `Chamado cancelado pela TI.\nMotivo: ${trimmedReason}`,
      isInternalNote: false,
    });

    setIsCancelModalOpen(false);
    setCancelReasonError(null);
  };

  const handleStatusChange = (nextStatus: TicketStatus) => {
    if (!selectedTicket) return;

    // Chamado fechado permanece fechado: não há como reabrir nem
    // mudar a situação de um chamado resolvido ou cancelado.
    if (
      (selectedTicket.status === "resolvido" ||
        selectedTicket.status === "cancelado") &&
      nextStatus !== selectedTicket.status
    ) {
      return;
    }

    if (nextStatus === "cancelado") {
      openCancelModal();
      return;
    }

    if (nextStatus === "resolvido") {
      const missingFields = getMissingClosingFields(selectedTicket, cadastros);
      if (missingFields.length > 0) {
        setCamposPendentes(missingFields);
        setIsDetailsPanelCollapsed(false);
        if (window.innerWidth < 1024) {
          setMobileDetailTab("details");
        }
        // Leva a ficha ate o primeiro campo pendente, na ordem da tela.
        const ordemFicha = [
          "Técnico Responsável",
          "Assunto Oficial",
          "Categoria",
          "Unidade",
          "Setor",
          "Solução Aplicada",
          "Justificativa do atraso",
        ];
        const primeiro = ordemFicha.find((campo) =>
          missingFields.includes(campo),
        );
        if (primeiro) {
          window.setTimeout(() => {
            document
              .querySelector(`[data-campo="${primeiro}"]`)
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 80);
        }
        return;
      }
    }

    setCamposPendentes([]);
    setTimeValidationError(null);

    const transitioned = applyStatusTransitionTimestamps(
      selectedTicket,
      nextStatus,
    );

    const autoAssigned =
      !transitioned.assignedTo &&
      nextStatus !== "aberto" &&
      technicianName.trim()
        ? technicianName.trim()
        : transitioned.assignedTo;

    onUpdateTicket({
      ...transitioned,
      assignedTo: autoAssigned,
      updatedAt: new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });

    if (nextStatus === "resolvido") {
      // Aviso simples de fechamento para o solicitante. A solução
      // aplicada é um campo mais técnico e fica só na Ficha TI.
      onSendMessage(selectedTicket.id, {
        sender: "ti",
        senderName: technicianName.trim() || "Suporte TI",
        type: "text",
        content: "Chamado finalizado pela TI.",
        isInternalNote: false,
      });
    }
  };

  const handleSalvarNovoEquipamento = (dados: DadosEquipamento) => {
    if (!selectedTicket) return;
    const novo: EquipamentoCadastro = {
      id: gerarIdCadastro(),
      nome: dados.nome.trim(),
      tipo: dados.tipo,
      unidade: dados.unidade,
      setor: dados.setor,
      ativo: true,
    };
    setCadastros({
      ...cadastros,
      equipamentos: [...cadastros.equipamentos, novo],
    });
    handleFieldChange("internalEquipment", novo.nome);
    setIsEquipamentoModalOpen(false);
  };

  const handleManualTimeChange = (
    field: "startedAt" | "resolvedAt",
    localValue: string,
  ) => {
    if (!selectedTicket) return;
    if (
      selectedTicket.status === "resolvido" ||
      selectedTicket.status === "cancelado"
    ) {
      return;
    }
    const nextIso = fromDatetimeLocalValue(localValue);

    const candidateStarted =
      field === "startedAt" ? nextIso : selectedTicket.startedAt;
    const candidateResolved =
      field === "resolvedAt" ? nextIso : selectedTicket.resolvedAt;

    if (
      candidateStarted &&
      candidateResolved &&
      new Date(candidateResolved).getTime() <
        new Date(candidateStarted).getTime()
    ) {
      setTimeValidationError(
        "O horário de término não pode ser anterior ao horário de início.",
      );
      return;
    }

    setTimeValidationError(null);
    onUpdateTicket({
      ...selectedTicket,
      [field]: nextIso,
    });
  };

  const handleAssumeTicket = () => {
    if (!selectedTicket) return;
    if (
      selectedTicket.status === "resolvido" ||
      selectedTicket.status === "cancelado"
    ) {
      return;
    }
    const name = technicianName.trim() || "Analista TI";
    const nextTicket =
      selectedTicket.status === "aberto"
        ? applyStatusTransitionTimestamps(selectedTicket, "em_atendimento")
        : selectedTicket;

    onUpdateTicket({
      ...nextTicket,
      assignedTo: name,
    });
  };

  const ensureAutoAssumedOnMessage = (ticket: TiTicket) => {
    if (
      ticket.assignedTo?.trim() ||
      ticket.status === "cancelado" ||
      ticket.status === "resolvido"
    ) {
      return;
    }
    const name = technicianName.trim() || "Analista TI";
    const transitioned =
      ticket.status === "aberto"
        ? applyStatusTransitionTimestamps(ticket, "em_atendimento")
        : ticket;

    onUpdateTicket({
      ...transitioned,
      assignedTo: name,
    });
  };

  const openTransferModal = () => {
    if (!selectedTicket) return;
    setTransferTargetDraft("");
    setTransferNoteDraft("");
    setTransferError(null);
    setIsTransferModalOpen(true);
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    const targetName = transferTargetDraft.trim();
    if (!targetName) {
      setTransferError("Selecione ou digite o nome do técnico de destino.");
      return;
    }

    if (
      normalizePersonName(targetName) ===
      normalizePersonName(selectedTicket.assignedTo)
    ) {
      setTransferError("Este técnico já é o responsável atual pelo chamado.");
      return;
    }

    const actor = technicianName.trim() || "Analista TI";
    const previousOwner =
      selectedTicket.assignedTo?.trim() || "Sem responsável";
    const remainingCollaborators = (selectedTicket.collaborators ?? []).filter(
      (c) => normalizePersonName(c) !== normalizePersonName(targetName),
    );

    const transitioned =
      selectedTicket.status === "aberto"
        ? applyStatusTransitionTimestamps(selectedTicket, "em_atendimento")
        : selectedTicket;

    const updated: TiTicket = {
      ...transitioned,
      assignedTo: targetName,
      collaborators: remainingCollaborators,
      updatedAt: new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    onUpdateTicket(updated);

    const noteLine = transferNoteDraft.trim()
      ? `\nMotivo / contexto: ${transferNoteDraft.trim()}`
      : "";

    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: actor,
      type: "text",
      content: `Chamado transferido de ${previousOwner} para ${targetName}.${noteLine}`,
      isInternalNote: true,
    });

    setIsTransferModalOpen(false);
    setTransferError(null);
  };

  const openInviteModal = () => {
    if (!selectedTicket) return;
    setInviteTargetDraft("");
    setInviteReasonDraft("");
    setInviteError(null);
    setIsInviteModalOpen(true);
  };

  const handleConfirmInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    const guestName = inviteTargetDraft.trim();
    if (!guestName) {
      setInviteError("Informe o nome de quem será convidado.");
      return;
    }

    if (
      normalizePersonName(guestName) ===
      normalizePersonName(selectedTicket.assignedTo)
    ) {
      setInviteError("O responsável titular já está conduzindo este chamado.");
      return;
    }

    const currentCollaborators = selectedTicket.collaborators ?? [];
    const alreadyInvited = currentCollaborators.some(
      (c) => normalizePersonName(c) === normalizePersonName(guestName),
    );
    if (alreadyInvited) {
      setInviteError(`${guestName} já está convidado neste chamado.`);
      return;
    }

    const actor = technicianName.trim() || "Analista TI";
    const owner = selectedTicket.assignedTo?.trim() || actor;

    const updated: TiTicket = {
      ...selectedTicket,
      assignedTo: owner,
      collaborators: [...currentCollaborators, guestName],
      updatedAt: new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    onUpdateTicket(updated);

    const taskDetail = inviteReasonDraft.trim()
      ? `\nSolicitação pontual: ${inviteReasonDraft.trim()}`
      : "";

    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: actor,
      type: "text",
      content: `${guestName} foi convidado(a) para apoio pontual (titularidade mantida com ${owner}).${taskDetail}`,
      isInternalNote: true,
    });

    setIsInviteModalOpen(false);
    setInviteError(null);
  };

  const handleRemoveCollaborator = (
    guestName: string,
    completedByGuest = false,
  ) => {
    if (!selectedTicket) return;

    const remaining = (selectedTicket.collaborators ?? []).filter(
      (c) => normalizePersonName(c) !== normalizePersonName(guestName),
    );

    const updated: TiTicket = {
      ...selectedTicket,
      collaborators: remaining,
    };

    onUpdateTicket(updated);

    const actor = technicianName.trim() || "Analista TI";
    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: actor,
      type: "text",
      content: completedByGuest
        ? `${guestName} concluiu o apoio pontual no chamado.`
        : `Participação pontual de ${guestName} encerrada.`,
      isInternalNote: true,
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !draft.trim()) return;
    ensureAutoAssumedOnMessage(selectedTicket);

    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: technicianName.trim() || "Suporte TI",
      type: "text",
      content: draft.trim(),
      isInternalNote: modoNotaInterna,
    });

    setDraft("");
  };

  const handleAudioClick = async () => {
    if (!selectedTicket) return;
    if (!isRecording) {
      secondsRef.current = 0;
      setRecordingSeconds(0);

      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          const recorder = new MediaRecorder(stream);
          chunksRef.current = [];

          recorder.ondataavailable = (e) => {
            if (e.data.size > 0) chunksRef.current.push(e.data);
          };

          recorder.onstop = () => {
            const finalDuration = formatDuration(secondsRef.current || 1);
            const blob = new Blob(chunksRef.current, {
              type: recorder.mimeType || "audio/webm",
            });
            const audioUrl = trackBlobUrl(URL.createObjectURL(blob));
            stream.getTracks().forEach((t) => t.stop());

            ensureAutoAssumedOnMessage(selectedTicket);
            onSendMessage(selectedTicket.id, {
              sender: "ti",
              senderName: technicianName.trim() || "Suporte TI",
              type: "audio",
              content: audioUrl,
              fileName: `audio-ti-${Date.now()}.webm`,
              durationLabel: finalDuration,
              isInternalNote: modoNotaInterna,
            });
          };

          recorder.start();
          mediaRecorderRef.current = recorder;
          setIsRecording(true);
          return;
        }
      } catch {
        // Fallback caso o navegador bloqueie o microfone ou não haja dispositivo
      }

      setIsRecording(true);
    } else {
      setIsRecording(false);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      } else {
        ensureAutoAssumedOnMessage(selectedTicket);
        onSendMessage(selectedTicket.id, {
          sender: "ti",
          senderName: technicianName.trim() || "Suporte TI",
          type: "audio",
          content: "",
          durationLabel: formatDuration(secondsRef.current || 1),
          isInternalNote: modoNotaInterna,
        });
      }
    }
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTicket) return;
    ensureAutoAssumedOnMessage(selectedTicket);
    const url = trackBlobUrl(URL.createObjectURL(file));
    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: technicianName.trim() || "Suporte TI",
      type: detectFileMessageType(file),
      content: url,
      fileName: file.name,
      isInternalNote: modoNotaInterna,
    });

    e.target.value = "";
    setShowMobileCameraMenu(false);
  };

  const handleCapturedFile = (file: File, mediaType: "image" | "video") => {
    if (!selectedTicket) return;
    ensureAutoAssumedOnMessage(selectedTicket);
    const url = trackBlobUrl(URL.createObjectURL(file));
    onSendMessage(selectedTicket.id, {
      sender: "ti",
      senderName: technicianName.trim() || "Suporte TI",
      type: mediaType,
      content: url,
      fileName: file.name,
      isInternalNote: modoNotaInterna,
    });
  };

  const handleCameraButtonClick = () => {
    if (isMobileDevice) {
      setShowMobileCameraMenu((prev) => !prev);
    } else {
      setIsCameraOpen(true);
    }
  };

  const handleDownloadFile = (url: string, fileName?: string) => {
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName || "anexo-chamado";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const computedNetDurationLabel = useMemo(() => {
    if (!selectedTicket?.startedAt) return "Aguardando início";
    const startMs = new Date(selectedTicket.startedAt).getTime();
    const endMs = selectedTicket.resolvedAt
      ? new Date(selectedTicket.resolvedAt).getTime()
      : agoraMs;
    const pausedMs = selectedTicket.pausedDurationMs ?? 0;
    const netMs = Math.max(0, endMs - startMs - pausedMs);
    return formatDurationFromMs(netMs);
  }, [selectedTicket, agoraMs]);

  // Prazo de resolução do chamado selecionado, pela regra dos cadastros
  // de Prazos: manual (diretoria) > Prioridade + Categoria > Prioridade.
  const prazoResolucao = useMemo(() => {
    if (!selectedTicket) return null;
    return resolverPrazo(selectedTicket, cadastros);
  }, [selectedTicket, cadastros]);

  const prazoVencimento = useMemo(() => {
    return prazoResolucao?.vencimento ?? null;
  }, [prazoResolucao]);

  const prazoStatus = useMemo(() => {
    if (!selectedTicket || !prazoResolucao || !prazoVencimento) {
      return null;
    }
    // Prazo por data de vencimento: compara com o relógio. Prazo em
    // horas: compara o tempo líquido decorrido com a duração.
    const estaVencido = (referenciaMs: number) =>
      prazoResolucao.tipo === "data"
        ? referenciaMs > prazoVencimento.getTime()
        : tempoLiquidoMs(selectedTicket, referenciaMs) >
          (prazoResolucao.minutos ?? 0) * 60_000;
    if (selectedTicket.status === "resolvido" && selectedTicket.resolvedAt) {
      const vencido = estaVencido(
        new Date(selectedTicket.resolvedAt).getTime(),
      );
      return {
        rotulo: vencido ? "Resolvido com atraso" : "Resolvido no prazo",
        vencido,
        encerrado: true,
      };
    }
    if (selectedTicket.status === "cancelado") {
      return { rotulo: "Cancelado", vencido: false, encerrado: true };
    }
    const vencido = estaVencido(agoraMs);
    return {
      rotulo: vencido ? "Prazo vencido" : "Dentro do prazo",
      vencido,
      encerrado: false,
    };
  }, [selectedTicket, prazoResolucao, prazoVencimento, agoraMs]);

  const tabCount = TI_FILTER_TABS.length;
  const basePercent = -(Math.max(0, activeTabIndex) * (100 / tabCount));
  const trackTransform = isDraggingFilter
    ? `translate3d(calc(${basePercent}% + ${dragOffsetX}px), 0, 0)`
    : `translate3d(${basePercent}%, 0, 0)`;

  const detailBasePercent = mobileDetailTab === "chat" ? 0 : -50;
  const detailTrackTransform = isDraggingDetailTab
    ? `translate3d(calc(${detailBasePercent}% + ${detailDragOffsetX}px), 0, 0)`
    : `translate3d(${detailBasePercent}%, 0, 0)`;

  const selectedHasInitialReport = selectedTicket
    ? hasInitialReportDefined(selectedTicket)
    : false;

  const activeCollaborators = selectedTicket?.collaborators ?? [];
  const isCurrentUserInvited = Boolean(
    selectedTicket &&
    activeCollaborators.some(
      (c) => normalizePersonName(c) === normalizePersonName(technicianName),
    ),
  );
  const isCurrentUserOwner = Boolean(
    selectedTicket?.assignedTo &&
    normalizePersonName(selectedTicket.assignedTo) ===
      normalizePersonName(technicianName),
  );

  const modalRequesterName =
    selectedTicket && messageForNewTicket
      ? resolveRequesterName(selectedTicket, messageForNewTicket)
      : "";

  const modalMessagePreview = messageForNewTicket
    ? messageForNewTicket.type === "text"
      ? messageForNewTicket.content.trim()
      : getMessagePreviewLabel(messageForNewTicket)
    : "";

  const esconderChrome = emTelaCheia && activeWorkspaceTab === "tv";

  const atualizarAplicativo = () => {
    const updateUrl = new URL(window.location.href);
    updateUrl.searchParams.set("refresh", String(Date.now()));
    window.location.replace(updateUrl);
  };

  const renderBarraLateral = (colapsada: boolean) => (
    <div className="h-full flex flex-col bg-slate-900 text-white overflow-hidden">
      <div
        className={`py-4 flex items-center gap-2.5 border-b border-slate-800 shrink-0 ${
          colapsada ? "px-2 justify-center" : "px-4"
        }`}
      >
        {!colapsada && (
          <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
            <Wrench size={18} />
          </div>
        )}
        {!colapsada && (
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm leading-tight truncate">
              Central de Chamados
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Visão Técnica (TI)
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed((prev) => !prev)}
          title={
            colapsada ? "Expandir barra lateral" : "Recolher barra lateral"
          }
          aria-label={
            colapsada ? "Expandir barra lateral" : "Recolher barra lateral"
          }
          className="hidden lg:flex p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
        >
          {colapsada ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
        </button>
        <button
          type="button"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Fechar menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
        <button
          type="button"
          onClick={() => navegarPara("dashboard")}
          className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center ${colapsada ? "justify-center" : "gap-2.5"} transition cursor-pointer ${
            activeWorkspaceTab === "dashboard"
              ? "bg-emerald-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <BarChart3 size={15} />
          {!colapsada && <span>Dashboard</span>}
        </button>
        <button
          type="button"
          onClick={() => navegarPara("tv")}
          className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center ${colapsada ? "justify-center" : "gap-2.5"} transition cursor-pointer ${
            activeWorkspaceTab === "tv"
              ? "bg-emerald-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Tv size={15} />
          {!colapsada && <span>Painel TV</span>}
        </button>
        <button
          type="button"
          onClick={() => navegarPara("tickets")}
          className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center ${colapsada ? "justify-center" : "gap-2.5"} transition cursor-pointer ${
            activeWorkspaceTab === "tickets"
              ? "bg-emerald-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Wrench size={15} />
          {!colapsada && <span>Chamados</span>}
        </button>
        <button
          type="button"
          onClick={() => navegarPara("agenda")}
          className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center ${colapsada ? "justify-center" : "gap-2.5"} transition cursor-pointer ${
            activeWorkspaceTab === "agenda"
              ? "bg-emerald-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <CalendarDays size={15} />
          {!colapsada && <span>Agenda</span>}
        </button>
        <button
          type="button"
          onClick={() => navegarPara("cadastros")}
          className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center ${colapsada ? "justify-center" : "gap-2.5"} transition cursor-pointer ${
            activeWorkspaceTab === "cadastros"
              ? "bg-emerald-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Settings size={15} />
          {!colapsada && <span>Cadastros</span>}
        </button>

        {activeWorkspaceTab === "cadastros" && !colapsada && (
          <div className="ml-4 mt-1 space-y-0.5 border-l border-slate-700 pl-2 py-1">
            {SECOES_CADASTRO.map(({ id, label, Icon }) => {
              const active = id === activeCadastro;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveCadastro(id);
                    setIsSidebarOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Sessão e ações — antes ficavam no header, agora na barra lateral */}
      <div className="border-t border-slate-800 p-3 space-y-1 shrink-0">
        {colapsada ? (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onSwitchToUserView}
              title="Visão Usuário"
              aria-label="Visão Usuário"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <Users size={16} />
            </button>
            <button
              type="button"
              onClick={atualizarAplicativo}
              title="Atualizar aplicativo"
              aria-label="Atualizar aplicativo"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw size={16} />
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Sair"
                aria-label="Sair"
                className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        ) : (
          <>
            {nomeUsuario && (
              <p className="px-1 pb-0.5 text-xs text-slate-400 truncate">
                Olá, {nomeUsuario}
              </p>
            )}
            <button
              type="button"
              onClick={onSwitchToUserView}
              title="Alternar para a tela do usuário solicitante"
              className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <Users size={15} />
              <span>Visão Usuário</span>
            </button>
            <button
              type="button"
              onClick={atualizarAplicativo}
              title="Atualizar aplicativo"
              className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <RefreshCw size={15} />
              <span>Atualizar</span>
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Sair"
                className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
              >
                <LogOut size={15} />
                <span>Sair</span>
              </button>
            )}
          </>
        )}
      </div>

      {!colapsada && (
        <div className="p-3 border-t border-slate-800 space-y-1.5 shrink-0">
          <label className="block text-[11px] font-semibold text-slate-400">
            Técnico ativo
          </label>
          <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5">
            <UserCheck size={14} className="text-emerald-400 shrink-0" />
            <input
              type="text"
              value={technicianName}
              onChange={(e) => setTechnicianName(e.target.value)}
              list="ti-technicians-list"
              placeholder="Seu nome"
              aria-label="Nome do técnico ativo"
              className="bg-transparent text-xs text-white focus:outline-none w-full min-w-0"
            />
          </div>
          <p className="text-[10px] leading-snug text-slate-500">
            Esse nome assina suas respostas e os chamados abertos pela TI.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="app-viewport h-dvh w-full overflow-hidden bg-slate-100 flex">
      {!esconderChrome && (
        <aside
          className={`hidden lg:flex shrink-0 flex-col overflow-hidden transition-all duration-200 ${
            isSidebarCollapsed ? "w-17" : "w-60 xl:w-64"
          }`}
        >
          {renderBarraLateral(isSidebarCollapsed)}
        </aside>
      )}

      {!esconderChrome && isSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsSidebarOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-xl">
            {renderBarraLateral(false)}
          </div>
        </div>
      )}

      {/* Botão flutuante para abrir o menu no celular — o header foi
          removido e a navegação ficou só na barra lateral. */}
      {!esconderChrome && (
        <button
          type="button"
          onClick={() => setIsSidebarOpen(true)}
          aria-label="Abrir menu"
          title="Abrir menu"
          className="lg:hidden fixed bottom-24 left-4 z-40 w-12 h-12 rounded-full bg-slate-900 text-white shadow-lg flex items-center justify-center cursor-pointer"
        >
          <Menu size={20} />
        </button>
      )}

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {activeWorkspaceTab === "dashboard" ? (
          <TiDashboard
            tickets={tickets}
            cadastros={cadastros}
            onOpenTicket={(ticketId) => {
              setSelectedTicketId(ticketId);
              setMobileDetailTab("chat");
              setActiveWorkspaceTab("tickets");
            }}
          />
        ) : activeWorkspaceTab === "tv" ? (
          <TiTvDashboard
            tickets={tickets}
            cadastros={cadastros}
            onOpenTicket={(ticketId) => {
              setSelectedTicketId(ticketId);
              setMobileDetailTab("chat");
              setActiveWorkspaceTab("tickets");
            }}
          />
        ) : activeWorkspaceTab === "agenda" ? (
          <TiAgenda
            tickets={tickets}
            cadastros={cadastros}
            onOpenTicket={(ticketId) => {
              setSelectedTicketId(ticketId);
              setMobileDetailTab("chat");
              setActiveWorkspaceTab("tickets");
            }}
          />
        ) : activeWorkspaceTab === "cadastros" ? (
          <TiCadastros
            cadastros={cadastros}
            onChange={setCadastros}
            secao={activeCadastro}
            onChangeSecao={setActiveCadastro}
            onCarregarDemonstracao={onCarregarDemonstracao}
          />
        ) : (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <aside
              style={isDesktop ? { width: larguraFila } : undefined}
              className={`group relative w-full lg:w-80 xl:w-96 shrink-0 bg-white border-r border-slate-200 flex flex-col overflow-hidden ${
                selectedTicket ? "hidden lg:flex" : "flex"
              }`}
            >
              <div className="p-3 border-b border-slate-100 space-y-3 shrink-0">
                <button
                  type="button"
                  onClick={openOnBehalfModal}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
                  title="A TI abre o chamado em nome de outra pessoa (ex.: diretor ou solicitação urgente)"
                >
                  <UserPlus size={14} />
                  <span>Abrir chamado em nome de...</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar código, assunto, unidade, técnico..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((prev) => !prev)}
                    title="Mais filtros (Unidade, Categoria, Responsável)"
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition ${
                      showAdvancedFilters || activeExtraFilterCount > 0
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Filter size={13} />
                    <span>Filtros</span>
                    {activeExtraFilterCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px]">
                        {activeExtraFilterCount}
                      </span>
                    )}
                  </button>
                </div>

                <div
                  ref={filterBarRef}
                  onWheel={handleWheelFilterBar}
                  className="app-scroll-area flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {TI_FILTER_TABS.map((tab) => {
                    const active = statusFilter === tab.id;
                    const count = counts[tab.id];
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[tab.id] = el;
                        }}
                        type="button"
                        onClick={() => handleSelectFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap flex items-center gap-1 shrink-0 cursor-pointer transition ${
                          active
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={
                            active ? "text-slate-300" : "text-slate-400"
                          }
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Prioridade:</span>
                  <div className="flex items-center gap-1">
                    {(["todas", "alta", "media", "baixa"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriorityFilter(p)}
                        className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                          priorityFilter === p
                            ? "bg-emerald-100 text-emerald-800 font-semibold"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {showAdvancedFilters && (
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-1 gap-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Unidade
                        </label>
                        <select
                          value={unitFilter}
                          onChange={(e) => setUnitFilter(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-emerald-600 focus:bg-white"
                        >
                          <option value="todas">Todas</option>
                          {availableUnits.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                          <option value="Não informada">Não informada</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Responsável
                        </label>
                        <select
                          value={assigneeFilter}
                          onChange={(e) => setAssigneeFilter(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-emerald-600 focus:bg-white"
                        >
                          <option value="todos">Todos</option>
                          <option value="Sem responsável">
                            Sem responsável
                          </option>
                          {knownTechnicians.map((tech) => (
                            <option key={tech} value={tech}>
                              {tech}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Categoria
                      </label>
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-emerald-600 focus:bg-white"
                      >
                        <option value="todas">Todas as categorias</option>
                        {availableCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="Não categorizado">
                          Não categorizado
                        </option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    <strong className="text-slate-800">
                      {totalFilteredRecords}
                    </strong>{" "}
                    {totalFilteredRecords === 1
                      ? "registro encontrado"
                      : "registros encontrados"}
                  </span>

                  <div className="flex items-center gap-2">
                    {hasActiveExtraFilters && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                        title="Limpar todos os filtros aplicados"
                      >
                        <RotateCcw size={11} />
                        <span>Limpar</span>
                      </button>
                    )}
                  </div>
                </div>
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
                    width: `${tabCount * 100}%`,
                    transform: trackTransform,
                    transition: isDraggingFilter
                      ? "none"
                      : "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className="h-full flex will-change-transform"
                >
                  {TI_FILTER_TABS.map((tab) => {
                    const colItems = getTicketsForFilter(tab.id);

                    return (
                      <div
                        key={tab.id}
                        style={{ width: `${100 / tabCount}%` }}
                        className="app-scroll-area shrink-0 h-full overflow-y-auto divide-y divide-slate-100 flex flex-col"
                      >
                        {colItems.length > 0 ? (
                          colItems.map((ticket) => {
                            const tiTicket = ticket as TiTicket;
                            const isSelected =
                              tiTicket.id === selectedTicket?.id;
                            const displayTitle =
                              tiTicket.internalSubject?.trim() ||
                              tiTicket.titlePreview?.trim() ||
                              "Sem assunto";
                            const guestCount =
                              tiTicket.collaborators?.length ?? 0;

                            return (
                              <button
                                key={tiTicket.id}
                                type="button"
                                onClick={() => {
                                  setSelectedTicketId(tiTicket.id);
                                  setMobileDetailTab("chat");
                                }}
                                className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition cursor-pointer ${
                                  isSelected
                                    ? "bg-emerald-50/80 border-l-4 border-l-emerald-600"
                                    : "hover:bg-slate-50 bg-white"
                                }`}
                              >
                                <StatusCircle
                                  status={tiTicket.status}
                                  size="sm"
                                />

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-xs text-slate-900 truncate">
                                      {tiTicket.code} · {displayTitle}
                                    </span>
                                    <span className="flex flex-col items-end gap-1 shrink-0">
                                      <span className="text-[11px] text-slate-400">
                                        {tiTicket.updatedAt}
                                      </span>
                                      {(tiTicket.unreadCountTi ?? 0) > 0 && (
                                        <span className="min-w-5 h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center">
                                          {tiTicket.unreadCountTi}
                                        </span>
                                      )}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                    <span
                                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase ${
                                        tiTicket.priority === "alta"
                                          ? "bg-rose-100 text-rose-700"
                                          : tiTicket.priority === "media"
                                            ? "bg-amber-100 text-amber-800"
                                            : "bg-slate-100 text-slate-600"
                                      }`}
                                    >
                                      {tiTicket.priority}
                                    </span>

                                    {tiTicket.scheduledAt && (
                                      <span
                                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200"
                                        title={`Serviço agendado para ${formatReadableDateTime(tiTicket.scheduledAt)}`}
                                      >
                                        Agendado ·{" "}
                                        {new Date(
                                          tiTicket.scheduledAt,
                                        ).toLocaleString("pt-BR", {
                                          day: "2-digit",
                                          month: "2-digit",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                      </span>
                                    )}

                                    {tiTicket.openedByTi && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
                                        Via TI
                                        {tiTicket.sourceTicketCode
                                          ? ` · ${tiTicket.sourceTicketCode}`
                                          : ""}
                                      </span>
                                    )}

                                    {tiTicket.status === "cancelado" && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                        Cancelado
                                      </span>
                                    )}

                                    {guestCount > 0 && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        +{guestCount} apoio
                                      </span>
                                    )}

                                    {tiTicket.unit && (
                                      <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded truncate max-w-28">
                                        {tiTicket.unit}
                                      </span>
                                    )}

                                    {tiTicket.sector && (
                                      <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded truncate max-w-28">
                                        {tiTicket.sector}
                                      </span>
                                    )}

                                    <span className="text-[10px] text-slate-500 ml-auto truncate">
                                      {tiTicket.assignedTo
                                        ? `Resp.: ${tiTicket.assignedTo}`
                                        : "Sem responsável"}
                                    </span>
                                  </div>

                                  <div className="mt-2">
                                    <PrazoProgressBar
                                      ticket={tiTicket}
                                      cadastros={cadastros}
                                    />
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        ) : (
                          <div className="p-8 text-center text-xs text-slate-400 flex-1 flex flex-col items-center justify-center gap-2">
                            <span>
                              Nenhum chamado encontrado com os filtros atuais.
                            </span>
                            {hasActiveExtraFilters && (
                              <button
                                type="button"
                                onClick={handleResetFilters}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                              >
                                Limpar filtros
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Borda de ajuste da largura da fila (só no desktop):
                  arrastar com o mouse ou usar as setas do teclado. */}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Arrastar para ajustar a largura da fila de chamados"
                title="Arrastar para ajustar a largura da fila (280 a 520 px)"
                tabIndex={0}
                onPointerDown={handleFilaResizePointerDown}
                onKeyDown={handleFilaResizeKeyDown}
                className="hidden lg:flex absolute top-0 right-0 h-full w-2 cursor-ew-resize items-center justify-center focus:outline-none z-20"
              >
                <span className="h-10 w-1 rounded-full bg-slate-300 group-hover:bg-emerald-500 transition" />
              </div>
            </aside>

            {!selectedTicket ? (
              <div className="flex-1 hidden lg:flex flex-col items-center justify-center bg-slate-50 text-slate-500 p-6 text-center">
                <p className="text-base font-semibold text-slate-700">
                  Selecione um chamado na fila
                </p>
                <p className="text-xs mt-1 max-w-sm">
                  Visualize as mensagens do solicitante, registre notas internas
                  e preencha os dados técnicos e horários de atendimento.
                </p>
                <button
                  type="button"
                  onClick={openOnBehalfModal}
                  className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
                  title="A TI abre o chamado em nome de outra pessoa (ex.: diretor ou solicitação urgente)"
                >
                  <UserPlus size={14} />
                  <span>Abrir chamado em nome de...</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleBackToQueue}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-1 text-xs font-semibold cursor-pointer"
                  >
                    <ArrowLeft size={16} />
                    <span>Fila</span>
                  </button>

                  <span className="font-bold text-xs text-slate-800 truncate">
                    {selectedTicket.code}
                  </span>

                  <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() => setMobileDetailTab("chat")}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition ${
                        mobileDetailTab === "chat"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      Conversa
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileDetailTab("details")}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition ${
                        mobileDetailTab === "details"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      Ficha TI
                    </button>
                  </div>
                </div>

                <div
                  ref={detailPagerViewportRef}
                  onPointerDown={handleDetailPointerDown}
                  onPointerMove={handleDetailPointerMove}
                  onPointerUp={finishDetailSwipeGesture}
                  onPointerCancel={finishDetailSwipeGesture}
                  onClickCapture={handleDetailClickCapture}
                  style={{
                    touchAction: isDetailHorizontalLock ? "none" : "pan-y",
                  }}
                  className="flex-1 min-h-0 overflow-hidden select-none lg:select-auto"
                >
                  <div
                    style={{
                      transform: detailTrackTransform,
                      transition: isDraggingDetailTab
                        ? "none"
                        : "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                    className="w-[200%] lg:w-full! lg:transform-none! h-full flex flex-row will-change-transform"
                  >
                    <section
                      className={`w-1/2 lg:w-auto lg:flex-1 shrink-0 min-w-0 min-h-0 h-full flex flex-col bg-[#efeae2] ${
                        !isDetailsPanelCollapsed
                          ? "lg:border-r lg:border-slate-200"
                          : ""
                      }`}
                    >
                      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {selectedTicket.code} ·{" "}
                            {selectedTicket.internalSubject?.trim() ||
                              selectedTicket.titlePreview?.trim() ||
                              "Sem assunto"}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              campoPendente("Relato Inicial")
                                ? "text-rose-600 font-bold"
                                : "text-slate-500"
                            }`}
                          >
                            Relato inicial *:{" "}
                            {selectedTicket.titlePreview?.trim() ||
                              "Não definido"}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            Abertura:{" "}
                            {formatReadableDateTime(selectedTicket.openedAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!selectedTicket.assignedTo &&
                            selectedTicket.status !== "cancelado" && (
                              <button
                                type="button"
                                onClick={handleAssumeTicket}
                                className={ASSUME_TICKET_BUTTON_CLASSES}
                              >
                                <Flame size={18} className="text-orange-200" />
                                <span>Assumir chamado</span>
                                <Flame size={18} className="text-orange-200" />
                              </button>
                            )}

                          <button
                            type="button"
                            onClick={() =>
                              setIsDetailsPanelCollapsed((prev) => !prev)
                            }
                            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
                            title={
                              isDetailsPanelCollapsed
                                ? "Expandir ficha técnica do chamado"
                                : "Recolher ficha técnica do chamado"
                            }
                          >
                            {isDetailsPanelCollapsed ? (
                              <>
                                <ChevronLeft size={14} />
                                <span>Ficha TI</span>
                              </>
                            ) : (
                              ""
                            )}
                          </button>
                        </div>
                      </div>

                      {selectedTicket.openedByTi && (
                        <div className="bg-violet-50 border-b border-violet-200 px-4 py-2 text-xs text-violet-950 flex items-center gap-2 shrink-0">
                          <FilePlus2
                            size={15}
                            className="text-violet-700 shrink-0"
                          />
                          <span className="truncate">
                            {selectedTicket.sourceTicketCode ? (
                              <>
                                Chamado aberto pela <strong>TI</strong> a partir
                                de uma mensagem do chamado{" "}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleNavigateToTicketCode(
                                      selectedTicket.sourceTicketCode!,
                                    )
                                  }
                                  className="font-bold underline hover:text-violet-700 cursor-pointer"
                                >
                                  {selectedTicket.sourceTicketCode}
                                </button>
                                {selectedTicket.requesterName
                                  ? ` · Solicitante: ${selectedTicket.requesterName}`
                                  : ""}
                                .
                              </>
                            ) : (
                              <>
                                Chamado aberto pela <strong>TI</strong> em nome
                                de{" "}
                                <strong>
                                  {selectedTicket.requesterName ||
                                    "outra pessoa"}
                                </strong>
                                {selectedTicket.openedByName
                                  ? ` · Aberto por ${selectedTicket.openedByName}`
                                  : ""}
                                .
                              </>
                            )}
                          </span>
                        </div>
                      )}

                      {isCurrentUserInvited && (
                        <div className="bg-indigo-50 border-b border-indigo-200 px-4 py-2 text-xs text-indigo-950 flex flex-wrap items-center justify-between gap-2 shrink-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <UserPlus
                              size={15}
                              className="text-indigo-600 shrink-0"
                            />
                            <span className="truncate">
                              Você está atuando como{" "}
                              <strong>apoio pontual</strong> (titular:{" "}
                              <strong>{selectedTicket.assignedTo}</strong>).
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveCollaborator(
                                technicianName.trim(),
                                true,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 size={13} />
                            <span>Concluir meu apoio</span>
                          </button>
                        </div>
                      )}

                      {selectedTicket.status === "cancelado" &&
                        selectedTicket.cancellationReason && (
                          <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-900 flex items-start gap-2 shrink-0">
                            <Ban
                              size={15}
                              className="text-rose-600 shrink-0 mt-0.5"
                            />
                            <div className="min-w-0">
                              <span className="font-bold">
                                Chamado cancelado:{" "}
                              </span>
                              <span>{selectedTicket.cancellationReason}</span>
                            </div>
                          </div>
                        )}

                      <div
                        ref={messagesContainerRef}
                        className="app-scroll-area flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3"
                      >
                        {selectedTicket.messages.map((msg) => {
                          const isTi = msg.sender === "ti";
                          const isNote = Boolean(msg.isInternalNote);
                          const isCurrentInitialReport =
                            selectedTicket.initialReportMessageId === msg.id;
                          const spawnedCode =
                            selectedTicket.spawnedTicketCodes?.[msg.id];
                          const isMenuOpen = openMessageMenuId === msg.id;
                          const hasDownloadableUrl =
                            msg.type !== "text" &&
                            (msg.content.startsWith("blob:") ||
                              msg.content.startsWith("http") ||
                              msg.content.startsWith("data:"));

                          return (
                            <div
                              key={msg.id}
                              className={`flex min-w-0 ${
                                isTi ? "justify-end" : "justify-start"
                              }`}
                            >
                              <div
                                className={`group relative min-w-0 max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2 shadow-2xs text-sm ${
                                  isNote
                                    ? "bg-amber-50 border border-amber-300 text-amber-950"
                                    : isTi
                                      ? "bg-emerald-100 text-slate-900 rounded-tr-xs"
                                      : "bg-white text-slate-900 rounded-tl-xs"
                                }`}
                              >
                                <div
                                  data-message-action-menu
                                  className={`z-20 ${
                                    isMenuOpen
                                      ? "opacity-100"
                                      : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                                  } transition-opacity absolute top-1.5 ${
                                    isTi ? "left-1.5" : "right-1.5"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMessageMenuId((prev) =>
                                        prev === msg.id ? null : msg.id,
                                      );
                                    }}
                                    title="Ações da mensagem"
                                    aria-label="Ações da mensagem"
                                    className="w-6 h-6 rounded-full bg-white/95 hover:bg-slate-100 text-slate-600 border border-slate-200 shadow-2xs flex items-center justify-center cursor-pointer"
                                  >
                                    <ChevronDown size={13} />
                                  </button>

                                  {isMenuOpen && (
                                    <div
                                      className={`mt-1 w-52 rounded-xl bg-white border border-slate-200 shadow-lg py-1 text-xs text-slate-800 ${
                                        isTi ? "left-0" : "right-0"
                                      }`}
                                    >
                                      {spawnedCode ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setOpenMessageMenuId(null);
                                            handleNavigateToTicketCode(
                                              spawnedCode,
                                            );
                                          }}
                                          className="w-full px-3 py-2 text-[11px] text-violet-800 bg-violet-50 hover:bg-violet-100 font-medium flex items-center gap-1.5 cursor-pointer"
                                        >
                                          <FilePlus2
                                            size={13}
                                            className="text-violet-700 shrink-0"
                                          />
                                          <span>
                                            Abrir chamado{" "}
                                            <strong>{spawnedCode}</strong>
                                          </span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenNewTicketModal(msg);
                                          }}
                                          className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 font-medium text-slate-800 cursor-pointer"
                                        >
                                          <FilePlus2
                                            size={14}
                                            className="text-emerald-600 shrink-0"
                                          />
                                          <span>Criar novo chamado</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2 mb-0.5">
                                  <span className="text-[11px] font-semibold text-slate-600 truncate">
                                    {msg.senderName}
                                  </span>
                                  {isNote && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-800 bg-amber-200/80 px-1.5 py-0.5 rounded shrink-0">
                                      <Lock size={10} /> Nota interna
                                    </span>
                                  )}
                                </div>

                                {msg.type === "text" && (
                                  <p className="whitespace-pre-wrap wrap-anywhere">
                                    {msg.content}
                                  </p>
                                )}

                                {msg.type === "audio" && (
                                  <div className="space-y-1.5 py-0.5 min-w-48 sm:min-w-60 w-full">
                                    {msg.content ? (
                                      <audio
                                        src={msg.content}
                                        controls
                                        preload="metadata"
                                        className="w-full h-9 block"
                                      />
                                    ) : (
                                      <div className="flex items-center gap-1.5 text-xs text-slate-600 py-1">
                                        <Mic
                                          size={14}
                                          className="shrink-0 text-emerald-700"
                                        />
                                        <span>
                                          Áudio ({msg.durationLabel ?? "0:00"})
                                        </span>
                                      </div>
                                    )}

                                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                      <span>
                                        Duração: {msg.durationLabel ?? "0:00"}
                                      </span>
                                      {hasDownloadableUrl && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDownloadFile(
                                              msg.content,
                                              msg.fileName ?? "audio-ti.webm",
                                            )
                                          }
                                          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                                        >
                                          <Download size={12} />
                                          <span>Baixar</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {msg.type === "image" && (
                                  <div className="space-y-1">
                                    <img
                                      src={msg.content}
                                      alt={msg.fileName ?? "Imagem"}
                                      className="max-h-56 w-full rounded-lg object-cover"
                                    />
                                    {hasDownloadableUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDownloadFile(
                                            msg.content,
                                            msg.fileName ?? "imagem.jpg",
                                          )
                                        }
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                                      >
                                        <Download size={12} /> Baixar
                                      </button>
                                    )}
                                  </div>
                                )}

                                {msg.type === "video" && (
                                  <div className="space-y-1">
                                    <video
                                      src={msg.content}
                                      controls
                                      className="max-h-56 w-full rounded-lg"
                                    />
                                    {hasDownloadableUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDownloadFile(
                                            msg.content,
                                            msg.fileName ?? "video.webm",
                                          )
                                        }
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                                      >
                                        <Download size={12} /> Baixar
                                      </button>
                                    )}
                                  </div>
                                )}

                                {msg.type === "pdf" && (
                                  <div className="space-y-1.5 min-w-52">
                                    <a
                                      href={msg.content || undefined}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block rounded-lg overflow-hidden border border-slate-200 bg-white"
                                    >
                                      <iframe
                                        src={
                                          msg.content
                                            ? `${msg.content}#toolbar=0&navpanes=0&scrollbar=0`
                                            : undefined
                                        }
                                        title={msg.fileName ?? "PDF"}
                                        tabIndex={-1}
                                        className="w-full h-44 border-0 pointer-events-none select-none"
                                      />
                                    </a>
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="truncate font-medium">
                                        {msg.fileName ?? "documento.pdf"}
                                      </span>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <a
                                          href={msg.content || undefined}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-0.5 font-semibold text-slate-600"
                                        >
                                          <ExternalLink size={12} /> Abrir
                                        </a>
                                        {hasDownloadableUrl && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDownloadFile(
                                                msg.content,
                                                msg.fileName ?? "documento.pdf",
                                              )
                                            }
                                            className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 cursor-pointer"
                                          >
                                            <Download size={12} /> Baixar
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {msg.type === "file" && (
                                  <div className="flex items-center justify-between gap-2 bg-white/80 rounded-lg px-2.5 py-1.5 border border-slate-200">
                                    <span className="text-xs truncate flex items-center gap-1.5">
                                      <FileText
                                        size={14}
                                        className="text-emerald-700 shrink-0"
                                      />
                                      {msg.fileName ?? "Arquivo"}
                                    </span>
                                    {hasDownloadableUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDownloadFile(
                                            msg.content,
                                            msg.fileName ?? "arquivo",
                                          )
                                        }
                                        className="text-[11px] font-semibold text-emerald-700 shrink-0 cursor-pointer"
                                      >
                                        Baixar
                                      </button>
                                    )}
                                  </div>
                                )}

                                {spawnedCode && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleNavigateToTicketCode(spawnedCode)
                                    }
                                    className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-violet-100/90 hover:bg-violet-200/90 border border-violet-200 px-2 py-0.5 text-[11px] font-semibold text-violet-900 transition cursor-pointer"
                                    title={`Ir para o chamado ${spawnedCode}`}
                                  >
                                    <FilePlus2 size={12} className="shrink-0" />
                                    <span>Chamado aberto: {spawnedCode}</span>
                                  </button>
                                )}

                                <div className="flex items-center justify-between gap-2 mt-1">
                                  <div className="text-[10px] text-slate-400">
                                    {formatMessageTimestamp(msg.sentAt) ??
                                      msg.createdAt}
                                  </div>
                                  {msg.sender === "user" &&
                                    !isNote &&
                                    (isCurrentInitialReport ? (
                                      <span className="text-[10px] font-semibold text-emerald-700">
                                        Relato inicial
                                      </span>
                                    ) : (
                                      !selectedHasInitialReport && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleSetInitialReport(msg)
                                          }
                                          disabled={
                                            !msg.sentAt || isTicketClosed
                                          }
                                          className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                                          title="Definir esta mensagem como relato inicial"
                                        >
                                          Definir relato inicial
                                        </button>
                                      )
                                    ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {showMobileCameraMenu && isMobileDevice && (
                        <div className="bg-white border-t border-slate-200 px-3 py-2 flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => photoCameraInputRef.current?.click()}
                            className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Camera size={15} />
                            <span>Tirar foto</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => videoCameraInputRef.current?.click()}
                            className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Video size={15} />
                            <span>Gravar vídeo</span>
                          </button>
                        </div>
                      )}

                      {isTicketClosed && (
                        <p className="bg-amber-50 border-t border-amber-200 px-3 py-1.5 text-[11px] font-semibold text-amber-800 shrink-0">
                          Chamado finalizado — só é possível registrar notas
                          internas da TI.
                        </p>
                      )}
                      <div
                        className={`border-t px-3 py-2 shrink-0 space-y-2 ${
                          modoNotaInterna
                            ? "bg-amber-50 border-amber-200"
                            : "bg-slate-100 border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setIsInternalNoteMode(false)}
                              disabled={isTicketClosed}
                              title={
                                isTicketClosed
                                  ? "Chamado finalizado — só notas internas da TI"
                                  : undefined
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                !modoNotaInterna
                                  ? "bg-emerald-700 text-white"
                                  : "bg-white text-slate-600 border border-slate-200"
                              }`}
                            >
                              Responder ao usuário
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsInternalNoteMode(true)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                                modoNotaInterna
                                  ? "bg-amber-600 text-white"
                                  : "bg-white text-slate-600 border border-slate-200"
                              }`}
                            >
                              <Lock size={11} />
                              <span>Nota interna (só TI)</span>
                            </button>
                          </div>

                          {!selectedTicket.assignedTo &&
                            selectedTicket.status !== "cancelado" && (
                              <span className="hidden sm:inline text-[10px] text-slate-500">
                                Enviar mensagem assume o chamado para{" "}
                                <strong>
                                  {technicianName.trim() || "você"}
                                </strong>
                              </span>
                            )}
                        </div>

                        <form
                          onSubmit={handleSendChat}
                          className="flex items-center gap-1.5 sm:gap-2 min-w-0"
                        >
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="p-2 rounded-full bg-white text-slate-700 hover:bg-slate-200 border border-slate-200 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Anexar arquivo, PDF, foto ou vídeo"
                            aria-label="Anexar arquivo, PDF, foto ou vídeo"
                          >
                            <Paperclip size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={handleCameraButtonClick}
                            className="p-2 rounded-full bg-white text-slate-700 hover:bg-slate-200 border border-slate-200 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Abrir câmera (foto ou vídeo)"
                            aria-label="Abrir câmera (foto ou vídeo)"
                          >
                            <Camera size={15} />
                          </button>

                          <input
                            ref={fileInputRef}
                            type="file"
                            onChange={handleFileAttach}
                            className="hidden"
                          />

                          <input
                            ref={photoCameraInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleFileAttach}
                            className="hidden"
                          />

                          <input
                            ref={videoCameraInputRef}
                            type="file"
                            accept="video/*"
                            capture="environment"
                            onChange={handleFileAttach}
                            className="hidden"
                          />

                          {isRecording ? (
                            <div className="flex-1 min-w-0 rounded-full bg-rose-50 border border-rose-200 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-rose-700 flex items-center justify-between">
                              <span className="truncate">
                                Gravando áudio...
                              </span>
                              <span className="font-mono font-semibold shrink-0 ml-2">
                                {formatDuration(recordingSeconds)}
                              </span>
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={draft}
                              onChange={(e) => setDraft(e.target.value)}
                              placeholder={
                                modoNotaInterna
                                  ? "Registrar observação técnica interna..."
                                  : "Escrever resposta para o solicitante..."
                              }
                              className="flex-1 min-w-0 rounded-full bg-white border border-slate-300 px-3.5 py-1.5 text-sm focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />
                          )}

                          <button
                            type="button"
                            onClick={handleAudioClick}
                            className={`p-2 rounded-full border shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                              isRecording
                                ? "bg-rose-600 text-white border-rose-600 animate-pulse"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-200"
                            }`}
                            title={
                              isRecording
                                ? "Parar e enviar áudio"
                                : "Gravar áudio"
                            }
                            aria-label={
                              isRecording
                                ? "Parar e enviar áudio"
                                : "Gravar áudio"
                            }
                          >
                            {isRecording ? (
                              <Square size={15} />
                            ) : (
                              <Mic size={15} />
                            )}
                          </button>

                          <button
                            type="submit"
                            disabled={isRecording}
                            className={`p-2 sm:px-3.5 sm:py-1.5 rounded-full disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                              modoNotaInterna
                                ? "bg-amber-600 hover:bg-amber-700"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }`}
                          >
                            <Send size={14} />
                            <span className="hidden sm:inline">
                              {modoNotaInterna ? "Salvar nota" : "Enviar"}
                            </span>
                          </button>
                        </form>
                      </div>
                    </section>

                    <aside
                      className={`app-scroll-area w-1/2 lg:w-96 xl:w-105 shrink-0 min-h-0 h-full bg-white overflow-y-auto px-3 pt-2.5 pb-2 space-y-3 ${
                        isDetailsPanelCollapsed ? "lg:hidden" : "block"
                      }`}
                    >
                      <div className="space-y-2 pb-1 border-b border-slate-100 m-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              Controle do Chamado
                            </h2>
                            <span className="text-xs font-mono font-bold text-slate-700">
                              {selectedTicket.code}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setIsDetailsPanelCollapsed(true)}
                            className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 text-slate-600 text-[12px] font-semibold cursor-pointer"
                            title="Recolher painel direito"
                          >
                            <ChevronRight size={14} />
                            <span>Recolher</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Solicitante
                            </label>
                            <div
                              className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 truncate"
                              title={selectedTicket.requesterName || undefined}
                            >
                              {selectedTicket.requesterName || "Não informado"}
                            </div>
                          </div>

                          <div>
                            <label
                              data-campo="Técnico Responsável"
                              className={estiloRotulo(
                                "Técnico Responsável",
                                "block text-[11px] font-semibold mb-1",
                              )}
                            >
                              Técnico Responsável (Titular) *
                            </label>
                            <input
                              type="text"
                              list="ti-technicians-list"
                              value={selectedTicket.assignedTo ?? ""}
                              disabled={isTicketClosed}
                              onChange={(e) =>
                                handleFieldChange("assignedTo", e.target.value)
                              }
                              placeholder="Selecione ou digite o técnico..."
                              className={estiloCampo(
                                "Técnico Responsável",
                                "w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50",
                              )}
                            />
                          </div>
                        </div>

                        {selectedTicket.openedByTi && (
                          <p className="text-[11px] text-violet-800 leading-snug">
                            <strong>Origem:</strong>{" "}
                            {selectedTicket.sourceTicketCode ? (
                              <>
                                Aberto pela TI a partir de mensagem do chamado{" "}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleNavigateToTicketCode(
                                      selectedTicket.sourceTicketCode!,
                                    )
                                  }
                                  className="font-bold underline hover:text-violet-700 cursor-pointer"
                                >
                                  {selectedTicket.sourceTicketCode}
                                </button>
                                .
                              </>
                            ) : (
                              <>
                                Aberto pela TI em nome de{" "}
                                {selectedTicket.requesterName || "outra pessoa"}
                                {selectedTicket.openedByName
                                  ? ` (aberto por ${selectedTicket.openedByName})`
                                  : ""}
                                .
                              </>
                            )}
                          </p>
                        )}

                        <div>
                          {(!selectedTicket.assignedTo || !isTicketClosed) && (
                            <div className="flex gap-1.5">
                              {!selectedTicket.assignedTo ? (
                                <button
                                  type="button"
                                  onClick={handleAssumeTicket}
                                  disabled={isTicketClosed}
                                  className={`${ASSUME_TICKET_BUTTON_CLASSES} flex-1`}
                                >
                                  <Flame
                                    size={16}
                                    className="text-orange-200"
                                  />
                                  <span>Assumir</span>
                                </button>
                              ) : (
                                !isTicketClosed && (
                                  <button
                                    type="button"
                                    onClick={openInviteModal}
                                    className="inline-flex flex-1 items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                                    title="Convidar alguém para ajudar em uma etapa específica"
                                  >
                                    <UserPlus size={13} />
                                    <span>Apoio</span>
                                  </button>
                                )
                              )}
                              {selectedHasInitialReport && !isTicketClosed && (
                                <button
                                  type="button"
                                  onClick={handleClearInitialReport}
                                  className="inline-flex flex-[1.6] items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                                  title="Excluir relato inicial para escolher outra mensagem"
                                >
                                  <Trash2 size={12} />
                                  <span>Excluir Relato Inicial</span>
                                </button>
                              )}
                              {selectedTicket.assignedTo &&
                                selectedTicket.status !== "resolvido" &&
                                selectedTicket.status !== "cancelado" && (
                                  <button
                                    type="button"
                                    onClick={openTransferModal}
                                    className="inline-flex flex-1 items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                                    title="Transferir titularidade deste chamado para outro técnico"
                                  >
                                    <ArrowRightLeft size={13} />
                                    <span>Transferir</span>
                                  </button>
                                )}
                            </div>
                          )}
                          {activeCollaborators.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              {activeCollaborators.map((guest) => (
                                <span
                                  key={guest}
                                  className="inline-flex items-center gap-1.5 bg-white border border-indigo-200 text-indigo-900 text-[11px] font-medium px-2 py-0.5 rounded-full"
                                >
                                  <span>{guest}</span>
                                  {!isTicketClosed &&
                                    (isCurrentUserOwner ||
                                      normalizePersonName(guest) ===
                                        normalizePersonName(
                                          technicianName,
                                        )) && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveCollaborator(
                                            guest,
                                            normalizePersonName(guest) ===
                                              normalizePersonName(
                                                technicianName,
                                              ),
                                          )
                                        }
                                        className="text-indigo-400 hover:text-rose-600 cursor-pointer"
                                        title="Encerrar participação pontual"
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Situação
                            </label>
                            <select
                              value={selectedTicket.status}
                              disabled={isTicketClosed}
                              title={
                                isTicketClosed
                                  ? "Chamado fechado — a situação não pode ser alterada"
                                  : undefined
                              }
                              onChange={(e) =>
                                handleStatusChange(
                                  e.target.value as TicketStatus,
                                )
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                            >
                              {statusOptions.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Prioridade
                            </label>
                            <select
                              value={selectedTicket.priority}
                              disabled={isTicketClosed}
                              onChange={(e) =>
                                handleFieldChange(
                                  "priority",
                                  e.target.value as TicketPriority,
                                )
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                            >
                              {priorityOptions.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 pb-1 border-b border-slate-100 m-0">
                        <div>
                          <label
                            data-campo="Assunto Oficial"
                            className={estiloRotulo(
                              "Assunto Oficial",
                              "block text-[11px] font-semibold mb-1",
                            )}
                          >
                            Assunto Oficial *
                          </label>
                          <input
                            type="text"
                            value={selectedTicket.internalSubject ?? ""}
                            disabled={isTicketClosed}
                            onPaste={(e) => {
                              e.preventDefault();
                              setAssuntoColarAviso(true);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              setAssuntoColarAviso(true);
                            }}
                            onChange={(e) => {
                              if (assuntoColarAviso)
                                setAssuntoColarAviso(false);
                              handleFieldChange(
                                "internalSubject",
                                e.target.value,
                              );
                            }}
                            placeholder={
                              selectedTicket.titlePreview?.trim() ||
                              "Informe o assunto oficial..."
                            }
                            className={estiloCampo(
                              "Assunto Oficial",
                              "w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50",
                            )}
                          />
                          {assuntoColarAviso && (
                            <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1">
                              Colar não é permitido neste campo. Digite o
                              assunto oficial.
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Descrição Técnica / Diagnóstico
                          </label>
                          <textarea
                            rows={2}
                            value={selectedTicket.internalDescription ?? ""}
                            disabled={isTicketClosed}
                            onChange={(e) =>
                              handleFieldChange(
                                "internalDescription",
                                e.target.value,
                              )
                            }
                            placeholder="Detalhe o problema técnico, causa raiz ou passos executados..."
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                          />
                        </div>

                        <div>
                          <label
                            data-campo="Categoria"
                            className={estiloRotulo(
                              "Categoria",
                              "block text-[11px] font-semibold mb-1",
                            )}
                          >
                            Categoria *
                          </label>
                          <select
                            value={selectedTicket.category ?? ""}
                            disabled={isTicketClosed}
                            onChange={(e) =>
                              handleFieldChange("category", e.target.value)
                            }
                            className={estiloCampo(
                              "Categoria",
                              "w-full rounded-lg border px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50",
                            )}
                          >
                            <option value="">Selecionar...</option>
                            {availableCategories.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label
                              data-campo="Unidade"
                              className={estiloRotulo(
                                "Unidade",
                                "block text-[11px] font-semibold mb-1",
                              )}
                            >
                              Unidade *
                            </label>
                            <input
                              type="text"
                              value={selectedTicket.unit ?? ""}
                              disabled={isTicketClosed}
                              onChange={(e) =>
                                handleFieldChange("unit", e.target.value)
                              }
                              list="ti-units-list"
                              placeholder="Ex.: Matriz"
                              className={estiloCampo(
                                "Unidade",
                                "w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50",
                              )}
                            />
                          </div>

                          <div>
                            <label
                              data-campo="Setor"
                              className={estiloRotulo(
                                "Setor",
                                "block text-[11px] font-semibold mb-1",
                              )}
                            >
                              Setor *
                            </label>
                            <input
                              type="text"
                              value={selectedTicket.sector ?? ""}
                              disabled={isTicketClosed}
                              onChange={(e) =>
                                handleFieldChange("sector", e.target.value)
                              }
                              list="ti-sectors-list"
                              placeholder="Ex.: Recepção"
                              className={estiloCampo(
                                "Setor",
                                "w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50",
                              )}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Equipamento / Patrimônio / IP
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={selectedTicket.internalEquipment ?? ""}
                              disabled={isTicketClosed}
                              list="ti-equipments-list"
                              onChange={(e) =>
                                handleFieldChange(
                                  "internalEquipment",
                                  e.target.value,
                                )
                              }
                              placeholder="Ex.: PAT-0412 · Zebra Recepção"
                              className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />
                            <button
                              type="button"
                              onClick={() => setIsEquipamentoModalOpen(true)}
                              disabled={isTicketClosed}
                              title="Cadastrar novo equipamento"
                              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <Plus size={14} />
                              <span className="hidden sm:inline">
                                Cadastrar
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 pb-2 border-b border-slate-100 m-0">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <Clock size={13} />
                            <span>Tempos de Atendimento</span>
                          </h3>
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                            Líquido: {computedNetDurationLabel}
                          </span>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                              <Clock size={13} />
                              <span>Prazo de resolução</span>
                            </h4>
                            {prazoStatus && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                                  prazoStatus.vencido
                                    ? "bg-rose-600 text-white"
                                    : prazoStatus.encerrado
                                      ? "bg-slate-100 text-slate-600"
                                      : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {prazoStatus.rotulo}
                              </span>
                            )}
                          </div>
                          {prazoResolucao ? (
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {prazoResolucao.tipo === "data" &&
                              prazoVencimento ? (
                                <>
                                  Prazo manual: até{" "}
                                  <strong>
                                    {formatReadableDateTime(
                                      prazoVencimento.toISOString(),
                                    )}
                                  </strong>{" "}
                                  · {rotuloOrigemPrazo(prazoResolucao.origem)}
                                </>
                              ) : (
                                <>
                                  Prazo:{" "}
                                  <strong>
                                    {formatarPrazo(prazoResolucao.minutos)}
                                  </strong>{" "}
                                  · {rotuloOrigemPrazo(prazoResolucao.origem)}
                                  {prazoVencimento && (
                                    <>
                                      {" "}
                                      · Vencimento:{" "}
                                      <strong>
                                        {formatReadableDateTime(
                                          prazoVencimento.toISOString(),
                                        )}
                                      </strong>
                                    </>
                                  )}
                                </>
                              )}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Sem prazo definido.
                            </p>
                          )}
                          {selectedTicket.scheduledAt && (
                            <p className="text-[11px] font-semibold text-indigo-700 leading-relaxed">
                              Contagem do prazo a partir do agendamento:{" "}
                              {formatReadableDateTime(
                                selectedTicket.scheduledAt,
                              )}
                            </p>
                          )}
                          <PrazoProgressBar
                            ticket={selectedTicket}
                            cadastros={cadastros}
                          />
                          <div>
                            <button
                              type="button"
                              onClick={() => setPrazoManualAberto((v) => !v)}
                              aria-expanded={prazoManualAberto}
                              title={
                                prazoManualAberto
                                  ? "Recolher prazo manual"
                                  : "Expandir prazo manual"
                              }
                              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                            >
                              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                                Prazo manual (horas) — opcional
                                {(selectedTicket.deadlineMinutes != null ||
                                  selectedTicket.deadlineDueAt) && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    ativo
                                  </span>
                                )}
                              </span>
                              {prazoManualAberto ? (
                                <ChevronUp
                                  size={14}
                                  className="text-slate-500 shrink-0"
                                />
                              ) : (
                                <ChevronDown
                                  size={14}
                                  className="text-slate-500 shrink-0"
                                />
                              )}
                            </button>
                            {prazoManualAberto && (
                              <>
                                <div className="flex items-center gap-2 mt-1">
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    disabled={isTicketClosed}
                                    value={
                                      selectedTicket.deadlineMinutes != null
                                        ? String(
                                            selectedTicket.deadlineMinutes / 60,
                                          )
                                        : ""
                                    }
                                    onChange={(e) => {
                                      const horas = Number.parseFloat(
                                        e.target.value.replace(",", "."),
                                      );
                                      handleManualDeadlineChange(
                                        Number.isFinite(horas) && horas > 0
                                          ? Math.round(horas * 60)
                                          : undefined,
                                        undefined,
                                      );
                                    }}
                                    placeholder="Ex.: 2"
                                    className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                                  />
                                  <span className="text-[11px] text-slate-500">
                                    ou
                                  </span>
                                  <input
                                    type="datetime-local"
                                    disabled={isTicketClosed}
                                    value={toDatetimeLocalValue(
                                      selectedTicket.deadlineDueAt,
                                    )}
                                    onChange={(e) => {
                                      handleManualDeadlineChange(
                                        undefined,
                                        fromDatetimeLocalValue(e.target.value),
                                      );
                                    }}
                                    aria-label="Vencimento manual do chamado"
                                    className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                                  />
                                </div>
                                {(selectedTicket.deadlineMinutes != null ||
                                  selectedTicket.deadlineDueAt) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleManualDeadlineChange(
                                        undefined,
                                        undefined,
                                      )
                                    }
                                    disabled={isTicketClosed}
                                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer mt-1 disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    Voltar ao padrão
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-2.5">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-slate-600">
                                Início
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  handleFieldChange(
                                    "startedAt",
                                    new Date().toISOString(),
                                  )
                                }
                                disabled={isTicketClosed}
                                className="text-[10px] font-semibold text-emerald-700 hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                Marcar agora
                              </button>
                            </div>
                            <input
                              type="datetime-local"
                              disabled={isTicketClosed}
                              value={toDatetimeLocalValue(
                                selectedTicket.startedAt,
                              )}
                              onChange={(e) =>
                                handleManualTimeChange(
                                  "startedAt",
                                  e.target.value,
                                )
                              }
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-slate-600">
                                Término
                              </label>
                              <button
                                type="button"
                                onClick={() => handleStatusChange("resolvido")}
                                disabled={isTicketClosed}
                                className="text-[10px] font-semibold text-emerald-700 hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                Concluir agora
                              </button>
                            </div>
                            <input
                              type="datetime-local"
                              disabled={isTicketClosed}
                              value={toDatetimeLocalValue(
                                selectedTicket.resolvedAt,
                              )}
                              onChange={(e) =>
                                handleManualTimeChange(
                                  "resolvedAt",
                                  e.target.value,
                                )
                              }
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />
                          </div>
                        </div>

                        {timeValidationError && (
                          <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                            {timeValidationError}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          data-campo="Solução Aplicada"
                          className={estiloRotulo(
                            "Solução Aplicada",
                            "block text-[11px] font-semibold",
                          )}
                        >
                          Solução Aplicada / Encerramento *
                        </label>
                        <textarea
                          rows={2}
                          value={selectedTicket.resolutionNotes ?? ""}
                          disabled={isTicketClosed}
                          onChange={(e) =>
                            handleFieldChange("resolutionNotes", e.target.value)
                          }
                          placeholder="Descreva como o problema foi solucionado..."
                          className={estiloCampo(
                            "Solução Aplicada",
                            "w-full rounded-lg border p-2.5 text-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50",
                          )}
                        />

                        {prazoStatus?.vencido && (
                          <div className="space-y-1.5">
                            <label
                              data-campo="Justificativa do atraso"
                              className={estiloRotulo(
                                "Justificativa do atraso",
                                "block text-[11px] font-semibold",
                              )}
                            >
                              Justificativa do atraso{" "}
                              {selectedTicket.status !== "resolvido" &&
                                selectedTicket.status !== "cancelado" &&
                                "*"}
                            </label>
                            <textarea
                              rows={1}
                              value={selectedTicket.delayJustification ?? ""}
                              disabled={isTicketClosed}
                              onChange={(e) =>
                                handleFieldChange(
                                  "delayJustification",
                                  e.target.value,
                                )
                              }
                              placeholder="O prazo deste chamado venceu. Informe o motivo do atraso..."
                              className={`w-full rounded-lg border p-2.5 text-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                                campoPendente("Justificativa do atraso")
                                  ? "border-rose-600 bg-rose-100 focus:border-rose-700"
                                  : "border-rose-300 bg-rose-50/50 focus:border-rose-500"
                              }`}
                            />
                            <p className="text-[10px] text-rose-600 leading-relaxed">
                              O prazo de resolução venceu. A justificativa é
                              obrigatória para finalizar o chamado.
                            </p>
                          </div>
                        )}

                        {selectedTicket.status !== "resolvido" &&
                          selectedTicket.status !== "cancelado" && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange("resolvido")}
                              className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                            >
                              Finalizar e marcar como Resolvido
                            </button>
                          )}

                        {selectedTicket.status !== "resolvido" &&
                          selectedTicket.status !== "cancelado" && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setIsAgendamentoModalOpen(true)}
                                className="flex-1 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                              >
                                <CalendarClock size={14} />
                                <span>
                                  {selectedTicket.scheduledAt
                                    ? "Editar agendamento"
                                    : "Agendar serviço"}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={openCancelModal}
                                className="flex-1 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                              >
                                <Ban size={14} />
                                <span>Cancelar chamado</span>
                              </button>
                            </div>
                          )}

                        {selectedTicket.status === "cancelado" && (
                          <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 space-y-1">
                            <p className="text-[11px] font-bold text-rose-800">
                              Motivo do Cancelamento (retornado ao usuário):
                            </p>
                            <p className="text-xs text-rose-900 whitespace-pre-wrap">
                              {selectedTicket.cancellationReason ||
                                "Não informado"}
                            </p>
                          </div>
                        )}
                      </div>
                    </aside>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {messageForNewTicket && selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FilePlus2 size={17} className="text-emerald-400" />
                <h3 className="font-semibold text-sm">
                  Novo Chamado a partir de {selectedTicket.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMessageForNewTicket(null)}
                aria-label="Fechar modal de novo chamado"
                className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleConfirmCreateTicketFromMessage}
              className="p-4 space-y-3"
            >
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs text-slate-700">
                <p>
                  <strong>Solicitante:</strong> {modalRequesterName}
                </p>
                <p>
                  <strong>Origem:</strong> Aberto pela TI a partir do chamado{" "}
                  {selectedTicket.code}
                </p>
                <div className="pt-1 border-t border-slate-200 mt-1">
                  <p className="text-[11px] font-semibold text-slate-500 mb-0.5">
                    Conteúdo da mensagem:
                  </p>
                  <p className="text-slate-900 whitespace-pre-wrap wrap-anywhere">
                    {modalMessagePreview || "Mensagem sem texto"}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prioridade inicial *
                </label>
                <select
                  value={newTicketPriority}
                  onChange={(e) =>
                    setNewTicketPriority(e.target.value as TicketPriority)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600"
                  autoFocus
                >
                  {priorityOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMessageForNewTicket(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  Criar chamado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isOpenOnBehalfModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="bg-violet-700 text-white px-4 py-3 flex items-center justify-between sticky top-0">
              <div className="flex items-center gap-2">
                <UserPlus size={17} />
                <h3 className="font-semibold text-sm">
                  Abrir chamado em nome de...
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpenOnBehalfModalOpen(false)}
                aria-label="Fechar modal de abertura de chamado pela TI"
                className="text-violet-100 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleConfirmCreateTicketOnBehalf}
              className="p-4 space-y-3"
            >
              <p className="text-xs text-slate-600 leading-relaxed">
                Use quando a solicitação chegar por outro canal — diretor,
                telefone, presencial ou urgência — e a TI precisar registrar o
                chamado. O chamado fica identificado como{" "}
                <strong>aberto pela TI</strong> em nome do solicitante, e você (
                {technicianName.trim() || "Analista TI"}) fica como responsável.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Solicitante (em nome de quem) *
                </label>
                <input
                  type="text"
                  list="ti-requesters-list"
                  value={onBehalfRequester}
                  onChange={(e) => {
                    setOnBehalfRequester(e.target.value);
                    if (onBehalfError) setOnBehalfError(null);
                  }}
                  placeholder="Ex.: Dr. Carlos, Diretoria, Recepção..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-violet-600"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assunto *
                </label>
                <input
                  type="text"
                  value={onBehalfSubject}
                  onChange={(e) => {
                    setOnBehalfSubject(e.target.value);
                    if (onBehalfError) setOnBehalfError(null);
                  }}
                  placeholder="Ex.: Impressora da recepção não imprime"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição / relato inicial *
                </label>
                <textarea
                  rows={3}
                  value={onBehalfDescription}
                  onChange={(e) => {
                    setOnBehalfDescription(e.target.value);
                    if (onBehalfError) setOnBehalfError(null);
                  }}
                  placeholder="Descreva o problema como o solicitante relatou..."
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unidade
                  </label>
                  <select
                    value={onBehalfUnit}
                    onChange={(e) => setOnBehalfUnit(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-violet-600"
                  >
                    <option value="">Informar depois</option>
                    {availableUnits.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Setor
                  </label>
                  <input
                    type="text"
                    list="ti-sectors-list"
                    value={onBehalfSector}
                    onChange={(e) => setOnBehalfSector(e.target.value)}
                    placeholder="Ex.: Recepção"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-violet-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoria
                  </label>
                  <select
                    value={onBehalfCategory}
                    onChange={(e) => setOnBehalfCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-violet-600"
                  >
                    <option value="">Informar depois</option>
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prioridade inicial *
                  </label>
                  <select
                    value={onBehalfPriority}
                    onChange={(e) =>
                      setOnBehalfPriority(e.target.value as TicketPriority)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-violet-600"
                  >
                    {priorityOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {onBehalfError && (
                <p className="text-xs text-rose-600 font-medium">
                  {onBehalfError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsOpenOnBehalfModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white cursor-pointer"
                >
                  Criar chamado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isTransferModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowRightLeft size={17} className="text-emerald-400" />
                <h3 className="font-semibold text-sm">
                  Transferir Chamado {selectedTicket.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                aria-label="Fechar modal de transferência"
                className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmTransfer} className="p-4 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                O técnico escolhido passará a ser o{" "}
                <strong>responsável titular</strong> por este chamado.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Transferir para *
                </label>
                <input
                  type="text"
                  list="ti-technicians-list"
                  value={transferTargetDraft}
                  onChange={(e) => {
                    setTransferTargetDraft(e.target.value);
                    if (transferError) setTransferError(null);
                  }}
                  placeholder="Digite ou selecione o técnico..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  autoFocus
                />
                {knownTechnicians.filter(
                  (name) =>
                    normalizePersonName(name) !==
                    normalizePersonName(selectedTicket.assignedTo),
                ).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {knownTechnicians
                      .filter(
                        (name) =>
                          normalizePersonName(name) !==
                          normalizePersonName(selectedTicket.assignedTo),
                      )
                      .map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            setTransferTargetDraft(name);
                            if (transferError) setTransferError(null);
                          }}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-[11px] font-medium text-slate-700 cursor-pointer"
                        >
                          {name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observação interna (opcional)
                </label>
                <textarea
                  rows={2}
                  value={transferNoteDraft}
                  onChange={(e) => setTransferNoteDraft(e.target.value)}
                  placeholder="Ex.: Transferindo para acompanhamento presencial na unidade..."
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              {transferError && (
                <p className="text-xs text-rose-600 font-medium">
                  {transferError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  Confirmar transferência
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isInviteModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-indigo-700 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus size={17} />
                <h3 className="font-semibold text-sm">
                  Convidar Apoio Pontual · {selectedTicket.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(false)}
                aria-label="Fechar modal de convite"
                className="text-indigo-100 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmInvite} className="p-4 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                O convidado poderá interagir no chamado para resolver uma
                questão pontual, mas{" "}
                <strong>
                  {selectedTicket.assignedTo || technicianName.trim() || "você"}
                </strong>{" "}
                continua como responsável até o encerramento.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Convidar quem *
                </label>
                <input
                  type="text"
                  list="ti-technicians-list"
                  value={inviteTargetDraft}
                  onChange={(e) => {
                    setInviteTargetDraft(e.target.value);
                    if (inviteError) setInviteError(null);
                  }}
                  placeholder="Ex.: Coordenador TI, Infraestrutura..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-indigo-600"
                  autoFocus
                />
                {knownTechnicians.filter(
                  (name) =>
                    normalizePersonName(name) !==
                      normalizePersonName(selectedTicket.assignedTo) &&
                    !activeCollaborators.some(
                      (c) =>
                        normalizePersonName(c) === normalizePersonName(name),
                    ),
                ).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {knownTechnicians
                      .filter(
                        (name) =>
                          normalizePersonName(name) !==
                            normalizePersonName(selectedTicket.assignedTo) &&
                          !activeCollaborators.some(
                            (c) =>
                              normalizePersonName(c) ===
                              normalizePersonName(name),
                          ),
                      )
                      .map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            setInviteTargetDraft(name);
                            if (inviteError) setInviteError(null);
                          }}
                          className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-[11px] font-medium text-indigo-800 cursor-pointer"
                        >
                          {name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  O que precisa ser feito (opcional)
                </label>
                <textarea
                  rows={2}
                  value={inviteReasonDraft}
                  onChange={(e) => setInviteReasonDraft(e.target.value)}
                  placeholder="Ex.: Liberar permissão administrativa no servidor para eu concluir a instalação..."
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>

              {inviteError && (
                <p className="text-xs text-rose-600 font-medium">
                  {inviteError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsInviteModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  Convidar para apoio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <datalist id="ti-technicians-list">
        {knownTechnicians.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <datalist id="ti-requesters-list">
        {knownRequesters.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <datalist id="ti-sectors-list">
        {availableSectors.map((sector) => (
          <option key={sector} value={sector} />
        ))}
      </datalist>

      <datalist id="ti-units-list">
        {availableUnits.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>

      <datalist id="ti-equipments-list">
        {availableEquipments.map((equipment) => (
          <option key={equipment} value={equipment} />
        ))}
      </datalist>

      {isAgendamentoModalOpen && selectedTicket && (
        <AgendamentoModal
          ticket={selectedTicket}
          tecnicos={knownTechnicians}
          onClose={() => setIsAgendamentoModalOpen(false)}
          onSave={(dados) => {
            onUpdateTicket({ ...selectedTicket, ...dados });
            setIsAgendamentoModalOpen(false);
          }}
          onRemove={() => {
            onUpdateTicket({
              ...selectedTicket,
              scheduledAt: undefined,
              scheduledNote: undefined,
              scheduledParticipants: undefined,
            });
            setIsAgendamentoModalOpen(false);
          }}
        />
      )}

      {isEquipamentoModalOpen && selectedTicket && (
        <EquipamentoModal
          unidades={cadastros.unidades
            .filter((u) => u.ativo)
            .map((u) => u.nome)}
          setores={cadastros.setores.filter((s) => s.ativo).map((s) => s.nome)}
          nomesExistentes={cadastros.equipamentos.map((e) => e.nome)}
          onClose={() => setIsEquipamentoModalOpen(false)}
          onSave={handleSalvarNovoEquipamento}
        />
      )}

      {isCancelModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-rose-700 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ban size={17} />
                <h3 className="font-semibold text-sm">
                  Cancelar Chamado {selectedTicket.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                aria-label="Fechar modal de cancelamento"
                className="text-rose-100 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleConfirmCancellation}
              className="p-4 space-y-3"
            >
              <p className="text-xs text-slate-600 leading-relaxed">
                O motivo informado abaixo é <strong>obrigatório</strong> e será
                enviado automaticamente na conversa para o usuário que abriu o
                chamado.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motivo do cancelamento *
                </label>
                <textarea
                  rows={3}
                  value={cancelReasonDraft}
                  onChange={(e) => {
                    setCancelReasonDraft(e.target.value);
                    if (cancelReasonError) setCancelReasonError(null);
                  }}
                  placeholder="Ex.: Chamado aberto em duplicidade ou sem retorno após testes..."
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:outline-none focus:border-rose-600"
                  autoFocus
                />
                {cancelReasonError && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    {cancelReasonError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  Confirmar cancelamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCapturedFile}
      />
    </div>
  );
}
