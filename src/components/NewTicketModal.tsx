import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  FileText,
  Mic,
  Paperclip,
  Send,
  Square,
  Video,
  X
} from 'lucide-react';
import type { MessageType, TicketPriority } from '../types/ticket';
import { CameraModal } from './CameraModal';

interface NewTicketPayload {
  priority: TicketPriority;
  type: MessageType;
  content: string;
  fileName?: string;
  durationLabel?: string;
}

interface NewTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: NewTicketPayload) => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function detectFileAttachmentType(
  file: File
): 'image' | 'video' | 'pdf' | 'file' {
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

function revokeBlobUrl(url?: string): void {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}

export function NewTicketModal({
  isOpen,
  onClose,
  onCreate
}: NewTicketModalProps) {
  const [priority, setPriority] = useState<TicketPriority>('media');
  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState<{
    url: string;
    durationLabel: string;
  } | null>(null);
  const [attachedMedia, setAttachedMedia] = useState<{
    type: 'image' | 'video' | 'pdf' | 'file';
    previewUrl: string;
    fileName: string;
  } | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [showMobileCameraMenu, setShowMobileCameraMenu] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const secondsRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const submittedDraftRef = useRef(false);
  const recordedAudioUrlRef = useRef<string | undefined>(undefined);
  const attachedMediaUrlRef = useRef<string | undefined>(undefined);

  // As URLs vão para refs porque o submit do formulário roda
  // depois que o modal desmonta os previews.
  useEffect(() => {
    recordedAudioUrlRef.current = recordedAudio?.url;
  }, [recordedAudio]);
  useEffect(() => {
    attachedMediaUrlRef.current = attachedMedia?.previewUrl;
  }, [attachedMedia]);

  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  useEffect(() => {
    if (!isRecording) return;

    const timer = window.setInterval(() => {
      secondsRef.current += 1;
      setRecordingSeconds(secondsRef.current);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (isOpen) {
      submittedDraftRef.current = false;
      return;
    }

    if (!submittedDraftRef.current) {
      revokeBlobUrl(recordedAudioUrlRef.current);
      revokeBlobUrl(attachedMediaUrlRef.current);
      setRecordedAudio(null);
      setAttachedMedia(null);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (!submittedDraftRef.current) {
        revokeBlobUrl(recordedAudioUrlRef.current);
        revokeBlobUrl(attachedMediaUrlRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const clearRecordedAudio = () => {
    revokeBlobUrl(recordedAudio?.url);
    setRecordedAudio(null);
  };

  const clearAttachedMedia = () => {
    revokeBlobUrl(attachedMedia?.previewUrl);
    setAttachedMedia(null);
  };

  const handleToggleRecording = async () => {
    if (!isRecording) {
      clearAttachedMedia();
      clearRecordedAudio();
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
            const durationLabel = formatDuration(secondsRef.current || 1);
            const blob = new Blob(chunksRef.current, {
              type: recorder.mimeType || 'audio/webm'
            });
            const url = URL.createObjectURL(blob);
            setRecordedAudio({ url, durationLabel });
            stream.getTracks().forEach((t) => t.stop());
          };

          recorder.start();
          mediaRecorderRef.current = recorder;
          setIsRecording(true);
          return;
        }
      } catch {
        // Fallback caso o navegador bloqueie o microfone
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
        setRecordedAudio({
          url: '',
          durationLabel: formatDuration(secondsRef.current || 1)
        });
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearRecordedAudio();
    clearAttachedMedia();
    const detectedType = detectFileAttachmentType(file);
    const previewUrl = URL.createObjectURL(file);
    setAttachedMedia({
      type: detectedType,
      previewUrl,
      fileName: file.name
    });
    e.target.value = '';
    setShowMobileCameraMenu(false);
  };

  const handleCameraFile = (file: File, mediaType: 'image' | 'video') => {
    clearRecordedAudio();
    clearAttachedMedia();
    const previewUrl = URL.createObjectURL(file);
    setAttachedMedia({
      type: mediaType,
      previewUrl,
      fileName: file.name
    });
  };

  const handleCameraButtonClick = () => {
    if (isMobileDevice) {
      setShowMobileCameraMenu((prev) => !prev);
    } else {
      setIsCameraOpen(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();

    if (!trimmed && !recordedAudio && !attachedMedia) return;

    submittedDraftRef.current = true;

    if (attachedMedia) {
      onCreate({
        priority,
        type: attachedMedia.type,
        content: attachedMedia.previewUrl,
        fileName: attachedMedia.fileName
      });
    } else if (recordedAudio) {
      onCreate({
        priority,
        type: 'audio',
        content: recordedAudio.url,
        durationLabel: recordedAudio.durationLabel
      });
    } else {
      onCreate({
        priority,
        type: 'text',
        content: trimmed
      });
    }

    setText('');
    setRecordedAudio(null);
    setAttachedMedia(null);
    setRecordingSeconds(0);
    setPriority('media');
    setShowMobileCameraMenu(false);
    onClose();
  };

  const getAttachmentPrefixLabel = (
    type: 'image' | 'video' | 'pdf' | 'file'
  ) => {
    if (type === 'image') return 'Foto:';
    if (type === 'video') return 'Vídeo:';
    if (type === 'pdf') return 'PDF:';
    return 'Arquivo:';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-emerald-700 text-white px-4 py-3 flex items-center justify-between">
          <h2 className="font-semibold text-base">Novo chamado para a TI</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="text-emerald-100 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Qual a prioridade?
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'baixa', label: 'Baixa' },
                  { id: 'media', label: 'Média' },
                  { id: 'alta', label: 'Alta' }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPriority(item.id)}
                  className={`py-2 px-3 rounded-lg text-sm font-medium border transition cursor-pointer ${
                    priority === item.id
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600">
              Explique o que está acontecendo
            </label>

            <div className="rounded-xl bg-rose-50 border-2 border-rose-500 px-3 py-2 text-rose-950 flex items-start gap-2 shadow-2xs">
              <AlertTriangle
                size={17}
                className="text-rose-600 shrink-0 mt-0.5"
              />
              <p className="text-xs font-semibold leading-snug">
                Detalhe o problema na abertura do chamado: informe o que está
                acontecendo, qual sistema/equipamento foi afetado, mensagens de
                erro e o que já foi testado.
              </p>
            </div>

            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Áudio, texto, foto ou vídeo."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:border-emerald-600"
            />
          </div>

          {isRecording && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-rose-800">
              <span className="font-medium">Gravando áudio...</span>
              <span className="font-mono font-bold">
                {formatDuration(recordingSeconds)}
              </span>
            </div>
          )}

          {recordedAudio && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2 text-xs text-emerald-900">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <Mic size={14} /> Áudio gravado ({recordedAudio.durationLabel})
                </span>
                <button
                  type="button"
                  onClick={clearRecordedAudio}
                  className="text-rose-600 font-semibold cursor-pointer"
                >
                  Remover
                </button>
              </div>
              {recordedAudio.url && (
                <audio
                  src={recordedAudio.url}
                  controls
                  preload="metadata"
                  className="w-full h-9"
                />
              )}
            </div>
          )}

          {attachedMedia && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 truncate">
                  {getAttachmentPrefixLabel(attachedMedia.type)}{' '}
                  {attachedMedia.fileName}
                </span>
                <button
                  type="button"
                  onClick={clearAttachedMedia}
                  className="text-rose-600 font-semibold cursor-pointer shrink-0 ml-2"
                >
                  Remover
                </button>
              </div>

              {attachedMedia.type === 'image' && (
                <img
                  src={attachedMedia.previewUrl}
                  alt={attachedMedia.fileName}
                  className="max-h-40 rounded-lg object-contain mx-auto"
                />
              )}

              {attachedMedia.type === 'video' && (
                <video
                  src={attachedMedia.previewUrl}
                  controls
                  className="max-h-40 rounded-lg mx-auto"
                />
              )}

              {attachedMedia.type === 'pdf' && (
                <iframe
                  src={attachedMedia.previewUrl}
                  title={attachedMedia.fileName}
                  className="w-full h-44 rounded-lg border border-slate-200 bg-white"
                />
              )}

              {attachedMedia.type === 'file' && (
                <div className="flex items-center gap-2 text-xs text-slate-600 py-1">
                  <FileText size={16} className="text-emerald-700 shrink-0" />
                  <span className="truncate">{attachedMedia.fileName}</span>
                </div>
              )}
            </div>
          )}

          {showMobileCameraMenu && isMobileDevice && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => photoCameraInputRef.current?.click()}
                className="flex-1 py-2 px-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Camera size={14} />
                <span>Tirar foto</span>
              </button>
              <button
                type="button"
                onClick={() => videoCameraInputRef.current?.click()}
                className="flex-1 py-2 px-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Video size={14} />
                <span>Gravar vídeo</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleToggleRecording}
                className={`px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold border-2 flex items-center gap-1.5 transition cursor-pointer ${
                  isRecording
                    ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                    : 'bg-slate-100 text-slate-700 border-emerald-900 hover:bg-slate-200'
                }`}
              >
                {isRecording ? <Square size={14} /> : <Mic size={14} />}
                <span>{isRecording ? 'Parar' : 'Áudio'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 border-2 border-emerald-900 hover:bg-slate-200 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Paperclip size={14} />
                <span>Arquivo</span>
              </button>

              <button
                type="button"
                onClick={handleCameraButtonClick}
                className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 border-2 border-emerald-900 hover:bg-slate-200 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Camera size={14} />
                <span>Câmera</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="hidden"
              />

              <input
                ref={photoCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />

              <input
                ref={videoCameraInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              type="submit"
              disabled={isRecording}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 disabled:opacity-50 text-white hover:bg-emerald-700 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Send size={15} />
              <span>Enviar</span>
            </button>
          </div>
        </form>
      </div>

      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraFile}
      />
    </div>
  );
}