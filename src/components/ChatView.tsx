import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Lock,
  Mic,
  Paperclip,
  Send,
  Square,
  Video
} from 'lucide-react';
import type { MessageType, Ticket, TicketStatus } from '../types/ticket';
import { useAutoScrollToBottom } from '../hooks/useAutoScrollToBottom';
import { formatMessageTimestamp } from '../utils/ticketMessages';
import { CameraModal } from './CameraModal';
import { StatusCircle } from './StatusCircle';

type UserTicket = Ticket & {
  openedByTi?: boolean;
  sourceTicketId?: string;
  sourceTicketCode?: string;
  sourceMessageId?: string;
  spawnedTicketCodes?: Record<string, string>;
};

interface ChatViewProps {
  ticket: Ticket | null;
  onBack: () => void;
  onSendMessage: (
    ticketId: string,
    payload: {
      type: MessageType;
      content: string;
      fileName?: string;
      durationLabel?: string;
    }
  ) => void;
  onNavigateToTicketCode?: (ticketCode: string) => void;
}

const STATUS_LABEL: Record<TicketStatus, string> = {
  aberto: 'Aberto',
  em_atendimento: 'Em atendimento',
  aguardando_usuario: 'Aguardando você',
  resolvido: 'Resolvido',
  cancelado: 'Cancelado'
};

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function detectFileMessageType(file: File): MessageType {
  if (
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf')
  ) {
    return 'pdf';
  }
  if (file.type.startsWith('video/')) {
    return 'video';
  }
  if (file.type.startsWith('image/')) {
    return 'image';
  }
  return 'file';
}

export function ChatView({
  ticket,
  onBack,
  onSendMessage,
  onNavigateToTicketCode
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [showMobileCameraMenu, setShowMobileCameraMenu] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const secondsRef = useRef(0);
  const sessionBlobUrlsRef = useRef<string[]>([]);

  useAutoScrollToBottom(
    messagesContainerRef,
    ticket?.id,
    ticket?.messages.length
  );

  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isClosedOrCancelled =
    ticket?.status === 'resolvido' || ticket?.status === 'cancelado';

  const trackBlobUrl = (url: string): string => {
    if (url.startsWith('blob:')) {
      sessionBlobUrlsRef.current.push(url);
    }
    return url;
  };

  useEffect(() => {
    if (!isRecording) return;

    const timer = window.setInterval(() => {
      secondsRef.current += 1;
      setRecordingSeconds(secondsRef.current);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Quando o chamado é fechado ou cancelado, fecha o menu da
  // câmera e o modal — a parada do gravador fica no efeito
  // dedicado abaixo, sem sincronizar estado aqui.
  const [fechadoAnterior, setFechadoAnterior] =
    useState(isClosedOrCancelled);
  if (fechadoAnterior !== isClosedOrCancelled) {
    setFechadoAnterior(isClosedOrCancelled);
    if (isClosedOrCancelled) {
      setShowMobileCameraMenu(false);
      setIsCameraOpen(false);
      if (isRecording) {
        setIsRecording(false);
      }
    }
  }

  useEffect(() => {
    if (!isClosedOrCancelled || !isRecording) return;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  }, [isClosedOrCancelled, isRecording]);

  useEffect(() => {
    return () => {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      }
      sessionBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      sessionBlobUrlsRef.current = [];
    };
  }, []);

  if (!ticket) {
    return (
      <div className="flex-1 min-w-0 hidden md:flex flex-col items-center justify-center bg-slate-50 text-slate-500 p-6 text-center">
        <p className="text-base font-medium text-slate-700">
          Selecione um chamado à esquerda
        </p>
        <p className="text-sm mt-1">
          Veja o histórico da conversa ou abra um novo chamado em segundos.
        </p>
      </div>
    );
  }

  const userTicket = ticket as UserTicket;

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosedOrCancelled || !draft.trim()) return;
    onSendMessage(ticket.id, { type: 'text', content: draft.trim() });
    setDraft('');
  };

  const handleAudioClick = async () => {
    if (isClosedOrCancelled) return;

    if (!isRecording) {
      secondsRef.current = 0;
      setRecordingSeconds(0);

      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true
          });
          const recorder = new MediaRecorder(stream);
          chunksRef.current = [];

          recorder.ondataavailable = (e) => {
            if (e.data.size > 0) chunksRef.current.push(e.data);
          };

          recorder.onstop = () => {
            const finalDuration = formatDuration(secondsRef.current || 1);
            const blob = new Blob(chunksRef.current, {
              type: recorder.mimeType || 'audio/webm'
            });
            const audioUrl = trackBlobUrl(URL.createObjectURL(blob));
            stream.getTracks().forEach((t) => t.stop());

            onSendMessage(ticket.id, {
              type: 'audio',
              content: audioUrl,
              fileName: `audio-${Date.now()}.webm`,
              durationLabel: finalDuration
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
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      } else {
        onSendMessage(ticket.id, {
          type: 'audio',
          content: '',
          durationLabel: formatDuration(secondsRef.current || 1)
        });
      }
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isClosedOrCancelled) return;
    const msgType = detectFileMessageType(file);
    const url = trackBlobUrl(URL.createObjectURL(file));
    onSendMessage(ticket.id, {
      type: msgType,
      content: url,
      fileName: file.name
    });
    e.target.value = '';
    setShowMobileCameraMenu(false);
  };

  const handleCapturedFile = (file: File, mediaType: 'image' | 'video') => {
    if (isClosedOrCancelled) return;
    const url = trackBlobUrl(URL.createObjectURL(file));
    onSendMessage(ticket.id, {
      type: mediaType,
      content: url,
      fileName: file.name
    });
  };

  const handleCameraButtonClick = () => {
    if (isClosedOrCancelled) return;
    if (isMobileDevice) {
      setShowMobileCameraMenu((prev) => !prev);
    } else {
      setIsCameraOpen(true);
    }
  };

  const handleDownloadFile = (url: string, fileName?: string) => {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'arquivo-chamado';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const closedBannerText =
    ticket.status === 'resolvido'
      ? 'Este chamado foi finalizado. O envio de novas mensagens está bloqueado até que seja reaberto pela TI.'
      : 'Este chamado foi cancelado. O envio de novas mensagens está bloqueado até que seja reaberto pela TI.';

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#efeae2]">
      {/* Cabeçalho da conversa */}
      <header className="bg-emerald-800 text-white px-3 py-2.5 flex items-center gap-2.5 shadow-sm shrink-0 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar para lista de chamados"
          className="md:hidden p-2 rounded-lg hover:bg-emerald-700 text-white shrink-0 cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>

        <StatusCircle status={ticket.status} size="sm" />

        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm truncate">
            {ticket.code} · {ticket.titlePreview}
          </p>
          <p className="text-xs text-emerald-100 truncate">
            {STATUS_LABEL[ticket.status]} · Prioridade {ticket.priority}
          </p>
        </div>
      </header>

      {/* Banner roxo quando aberto pela TI a partir de outro chamado */}
      {userTicket.openedByTi && (
        <div className="bg-violet-50 border-b border-violet-200 px-3.5 py-2 text-xs text-violet-950 flex items-center gap-2 shrink-0">
          <FilePlus2 size={15} className="text-violet-700 shrink-0" />
          <span className="truncate">
            Chamado aberto pela <strong>TI</strong> a partir de uma mensagem
            {userTicket.sourceTicketCode ? (
              <>
                {' '}
                do chamado{' '}
                {onNavigateToTicketCode ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToTicketCode(userTicket.sourceTicketCode!)
                    }
                    className="font-bold underline hover:text-violet-700 cursor-pointer"
                  >
                    {userTicket.sourceTicketCode}
                  </button>
                ) : (
                  <strong>{userTicket.sourceTicketCode}</strong>
                )}
              </>
            ) : (
              ' de outro chamado'
            )}
            .
          </span>
        </div>
      )}

      {/* Histórico de mensagens */}
      <div
        ref={messagesContainerRef}
        className="app-scroll-area flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3"
      >
        {ticket.messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const spawnedCode = userTicket.spawnedTicketCodes?.[msg.id];
          const hasDownloadableUrl =
            msg.type !== 'text' &&
            (msg.content.startsWith('blob:') ||
              msg.content.startsWith('http') ||
              msg.content.startsWith('data:'));

          const hasPlayableAudio =
            msg.type === 'audio' &&
            (msg.content.startsWith('blob:') ||
              msg.content.startsWith('http') ||
              msg.content.startsWith('data:audio'));

          return (
            <div
              key={msg.id}
              className={`flex min-w-0 ${
                isUser ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`min-w-0 max-w-[85%] sm:max-w-[68%] rounded-2xl px-3.5 py-2 shadow-xs text-sm ${
                  isUser
                    ? 'bg-emerald-100 text-slate-900 rounded-tr-xs'
                    : 'bg-white text-slate-900 rounded-tl-xs'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-500 mb-0.5 truncate">
                  {msg.senderName}
                </div>

                {msg.type === 'text' && (
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    {msg.content}
                  </p>
                )}

                {msg.type === 'audio' && (
                  <div className="space-y-1.5 py-0.5 min-w-44 sm:min-w-56">
                    {hasPlayableAudio ? (
                      <audio
                        src={msg.content}
                        controls
                        preload="metadata"
                        className="w-full h-9"
                      />
                    ) : (
                      <div className="flex items-center gap-2 py-1 text-slate-600">
                        <Mic size={16} className="shrink-0 text-emerald-700" />
                        <span className="text-xs">
                          Áudio simulado sem gravação de microfone
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      {msg.durationLabel ? (
                        <span className="text-[11px] text-slate-500">
                          Duração: {msg.durationLabel}
                        </span>
                      ) : (
                        <span />
                      )}
                      {hasDownloadableUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadFile(
                              msg.content,
                              msg.fileName ?? 'audio-chamado.webm'
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                          title="Baixar áudio"
                        >
                          <Download size={13} />
                          <span>Baixar</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {msg.type === 'image' && (
                  <div className="space-y-1.5">
                    <img
                      src={msg.content}
                      alt={msg.fileName ?? 'Imagem anexada'}
                      className="max-h-56 w-full rounded-lg object-cover"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500 truncate">
                        {msg.fileName ?? 'Imagem'}
                      </p>
                      {hasDownloadableUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadFile(
                              msg.content,
                              msg.fileName ?? 'imagem-chamado.jpg'
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 shrink-0 cursor-pointer"
                          title="Baixar imagem"
                        >
                          <Download size={13} />
                          <span>Baixar</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {msg.type === 'video' && (
                  <div className="space-y-1.5">
                    <video
                      src={msg.content}
                      controls
                      className="max-h-56 w-full rounded-lg"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500 truncate">
                        {msg.fileName ?? 'Vídeo'}
                      </p>
                      {hasDownloadableUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadFile(
                              msg.content,
                              msg.fileName ?? 'video-chamado.webm'
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 shrink-0 cursor-pointer"
                          title="Baixar vídeo"
                        >
                          <Download size={13} />
                          <span>Baixar</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {msg.type === 'pdf' && (
                  <div className="space-y-2 min-w-56 sm:min-w-72">
                    <a
                      href={msg.content || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Clique para abrir o PDF no navegador"
                      className="block rounded-lg overflow-hidden border border-slate-200 bg-white hover:opacity-95 transition"
                    >
                      <iframe
                        src={
                          msg.content
                            ? `${msg.content}#toolbar=0&navpanes=0&scrollbar=0`
                            : undefined
                        }
                        title={msg.fileName ?? 'Prévia do PDF'}
                        tabIndex={-1}
                        className="w-full h-56 sm:h-64 border-0 pointer-events-none select-none"
                      />
                    </a>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <FileText
                          size={15}
                          className="text-rose-600 shrink-0"
                        />
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {msg.fileName ?? 'documento.pdf'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={msg.content || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                          title="Abrir PDF no navegador"
                        >
                          <ExternalLink size={13} />
                          <span>Abrir</span>
                        </a>
                        {hasDownloadableUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadFile(
                                msg.content,
                                msg.fileName ?? 'documento.pdf'
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                            title="Baixar PDF"
                          >
                            <Download size={13} />
                            <span>Baixar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {msg.type === 'file' && (
                  <div className="flex items-center justify-between gap-3 bg-white/80 border border-slate-200/80 rounded-xl px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        size={18}
                        className="text-emerald-700 shrink-0"
                      />
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {msg.fileName ?? 'Arquivo anexo'}
                      </span>
                    </div>
                    {hasDownloadableUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadFile(
                            msg.content,
                            msg.fileName ?? 'arquivo-anexo'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                        title="Baixar arquivo"
                      >
                        <Download size={13} />
                        <span>Baixar</span>
                      </button>
                    )}
                  </div>
                )}

                {spawnedCode && (
                  <button
                    type="button"
                    onClick={() => onNavigateToTicketCode?.(spawnedCode)}
                    className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-violet-100/90 hover:bg-violet-200/90 border border-violet-200 px-2 py-0.5 text-[11px] font-semibold text-violet-900 transition cursor-pointer"
                    title={`Ir para o chamado ${spawnedCode}`}
                  >
                    <FilePlus2 size={12} className="shrink-0" />
                    <span>Chamado aberto: {spawnedCode}</span>
                  </button>
                )}

                <div className="text-[10px] text-slate-400 text-right mt-1">
                  {formatMessageTimestamp(msg.sentAt) ?? msg.createdAt}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Menu rápido de câmera no celular */}
      {!isClosedOrCancelled && showMobileCameraMenu && isMobileDevice && (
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

      {/* Barra inferior de resposta ou aviso de bloqueio */}
      {isClosedOrCancelled ? (
        <div className="bg-slate-100 px-3.5 py-3 border-t border-slate-200 shrink-0 flex items-center justify-center gap-2 text-xs text-slate-600 text-center">
          <Lock size={14} className="text-slate-500 shrink-0" />
          <span>{closedBannerText}</span>
        </div>
      ) : (
        <form
          onSubmit={handleSendText}
          className="bg-slate-100 px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 border-t border-slate-200 shrink-0 min-w-0"
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2.5 rounded-full bg-white text-slate-700 hover:bg-slate-200 border border-slate-200 shrink-0 cursor-pointer"
            title="Anexar arquivo, PDF, foto ou vídeo"
            aria-label="Anexar arquivo, PDF, foto ou vídeo"
          >
            <Paperclip size={16} />
          </button>

          <button
            type="button"
            onClick={handleCameraButtonClick}
            className="p-2.5 rounded-full bg-white text-slate-700 hover:bg-slate-200 border border-slate-200 shrink-0 cursor-pointer"
            title="Abrir câmera (foto ou vídeo)"
            aria-label="Abrir câmera (foto ou vídeo)"
          >
            <Camera size={16} />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelected}
            className="hidden"
          />

          <input
            ref={photoCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />

          <input
            ref={videoCameraInputRef}
            type="file"
            accept="video/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />

          {isRecording ? (
            <div className="flex-1 min-w-0 rounded-full bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs sm:text-sm font-medium text-rose-700 flex items-center justify-between">
              <span className="truncate">Gravando áudio...</span>
              <span className="font-mono font-semibold shrink-0 ml-2">
                {formatDuration(recordingSeconds)}
              </span>
            </div>
          ) : (
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Escreva uma mensagem..."
              className="flex-1 min-w-0 rounded-full bg-white border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-600"
            />
          )}

          <button
            type="button"
            onClick={handleAudioClick}
            className={`p-2.5 rounded-full border shrink-0 cursor-pointer ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
            title={isRecording ? 'Parar e enviar áudio' : 'Gravar áudio'}
            aria-label={isRecording ? 'Parar e enviar áudio' : 'Gravar áudio'}
          >
            {isRecording ? <Square size={16} /> : <Mic size={16} />}
          </button>

          <button
            type="submit"
            disabled={isRecording}
            className="p-2.5 sm:px-3.5 sm:py-2 rounded-full bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold hover:bg-emerald-700 flex items-center gap-1.5 shrink-0 cursor-pointer"
            aria-label="Enviar mensagem"
          >
            <Send size={16} />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      )}

      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCapturedFile}
      />
    </div>
  );
}