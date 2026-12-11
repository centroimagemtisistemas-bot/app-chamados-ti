import { useEffect, useRef, useState } from 'react';
import { Camera, Video, X } from 'lucide-react';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File, mediaType: 'image' | 'video') => void;
}

interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

export function CameraModal({ isOpen, onClose, onCapture }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const [cameras, setCameras] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [mode, setMode] = useState<'image' | 'video'>('image');
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // O reset ao abrir fica no mesmo efeito que inicializa a
  // câmera, para não sincronizar estado com outro efeito.
  const [modalAnteriorAberto, setModalAnteriorAberto] = useState(isOpen);
  if (modalAnteriorAberto !== isOpen) {
    setModalAnteriorAberto(isOpen);
    if (isOpen) {
      setError(null);
      setIsRecordingVideo(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;

    let active = true;

    async function initCamerasAndStream() {
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());

        const constraints: MediaStreamConstraints = {
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : true,
          audio: mode === 'video'
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices
          .filter((d) => d.kind === 'videoinput')
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label || `Câmera ${idx + 1}`
          }));

        if (active && videoInputs.length > 0) {
          setCameras(videoInputs);
          const activeTrackId = stream.getVideoTracks()[0]?.getSettings().deviceId;
          if (!selectedDeviceId && activeTrackId) {
            setSelectedDeviceId(activeTrackId);
          }
        }
      } catch {
        setError(
          'Não foi possível acessar a câmera ou o microfone. Verifique as permissões do navegador.'
        );
      }
    }

    initCamerasAndStream();

    return () => {
      active = false;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [isOpen, selectedDeviceId, mode]);

  if (!isOpen) return null;

  const handleTakePhoto = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `foto-${Date.now()}.jpg`, {
          type: 'image/jpeg'
        });
        onCapture(file, 'image');
        onClose();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleToggleVideoRecording = () => {
    if (!streamRef.current) return;

    if (!isRecordingVideo) {
      chunksRef.current = [];
      const recorder = new MediaRecorder(streamRef.current);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const file = new File([blob], `video-${Date.now()}.webm`, {
          type: mimeType
        });
        setIsRecordingVideo(false);
        onCapture(file, 'video');
        onClose();
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecordingVideo(true);
    } else if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-900 text-white w-full max-w-md rounded-2xl overflow-hidden shadow-xl">
        <div className="px-4 py-3 flex items-center justify-between border-b border-slate-800 gap-2">
          <span className="font-semibold text-sm shrink-0">Câmera</span>

          {cameras.length > 0 && (
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              disabled={isRecordingVideo}
              aria-label="Escolher câmera"
              className="bg-slate-800 text-white text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 max-w-52 truncate cursor-pointer"
            >
              {cameras.map((cam) => (
                <option key={cam.deviceId} value={cam.deviceId}>
                  {cam.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onClose}
            disabled={isRecordingVideo}
            aria-label="Fechar câmera"
            className="p-1 rounded-lg text-slate-400 hover:text-white disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative bg-black aspect-video flex items-center justify-center">
          {error ? (
            <p className="text-xs text-rose-300 text-center px-4">{error}</p>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              disabled={isRecordingVideo}
              onClick={() => setMode('image')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                mode === 'image'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Camera size={14} />
              <span>Foto</span>
            </button>

            <button
              type="button"
              disabled={isRecordingVideo}
              onClick={() => setMode('video')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                mode === 'video'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Video size={14} />
              <span>Vídeo</span>
            </button>
          </div>

          {mode === 'image' ? (
            <button
              type="button"
              disabled={!!error}
              onClick={handleTakePhoto}
              className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Camera size={17} />
              <span>Tirar foto</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!!error}
              onClick={handleToggleVideoRecording}
              className={`px-5 py-2.5 rounded-full disabled:opacity-50 text-sm font-semibold flex items-center gap-2 cursor-pointer ${
                isRecordingVideo
                  ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              <Video size={17} />
              <span>{isRecordingVideo ? 'Parar vídeo' : 'Gravar vídeo'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}