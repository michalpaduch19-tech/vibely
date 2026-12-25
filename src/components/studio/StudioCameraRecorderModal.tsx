import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Flashlight,
  Grid3X3,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Square,
  Timer,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { StudioAspectRatio } from '../../types/vibe';
import { formatStudioTime, getAspectRatioClass, StudioDraftSegment } from '../../utils/studio';
import { Button } from '../ui/Button';

interface StudioCameraRecorderModalProps {
  open: boolean;
  aspectRatio: StudioAspectRatio;
  onClose: () => void;
  onAddRecordedSegments: (segments: StudioDraftSegment[]) => void;
}

interface RecordedTake {
  id: string;
  file: File;
  url: string;
  durationSeconds: number;
}

const TIMER_OPTIONS = [0, 3, 5, 10] as const;
const MAX_DURATION_OPTIONS = [0, 15, 30, 60, 180, 300] as const;
const RECORD_SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;
const REC_RATIOS: StudioAspectRatio[] = ['9:16', '4:5', '1:1', '16:9'];

export function StudioCameraRecorderModal({
  open,
  aspectRatio,
  onClose,
  onAddRecordedSegments,
}: StudioCameraRecorderModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const recordingSecondsRef = useRef(0);
  const maxDurationRef = useRef<number>(0);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [micEnabled, setMicEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [localAspect, setLocalAspect] = useState<StudioAspectRatio>(aspectRatio);
  const [timerDelay, setTimerDelay] = useState<(typeof TIMER_OPTIONS)[number]>(0);
  const [maxDuration, setMaxDuration] = useState<(typeof MAX_DURATION_OPTIONS)[number]>(0);
  const [recordSpeed, setRecordSpeed] = useState<(typeof RECORD_SPEED_OPTIONS)[number]>(1);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'starting' | 'ready' | 'recording' | 'paused' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [takes, setTakes] = useState<RecordedTake[]>([]);
  const [previewTakeId, setPreviewTakeId] = useState<string | null>(null);

  useEffect(() => {
    maxDurationRef.current = maxDuration;
  }, [maxDuration]);

  useEffect(() => {
    setLocalAspect(aspectRatio);
  }, [aspectRatio]);

  const stopStream = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment', audioOn: boolean) => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setStatus('error');
        setErrorMsg(
          isPl
            ? 'Twoja przeglądarka nie obsługuje nagrywania z kamery.'
            : 'Your browser does not support camera recording.'
        );
        return;
      }

      setStatus('starting');
      setErrorMsg(null);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: localAspect === '16:9' ? 1280 : 720 },
            height: { ideal: localAspect === '16:9' ? 720 : 1280 },
          },
          audio: audioOn,
        });
        streamRef.current = stream;
        const vTrack = stream.getVideoTracks()[0];
        const caps =
          vTrack && typeof vTrack.getCapabilities === 'function'
            ? (vTrack.getCapabilities() as { torch?: boolean })
            : {};
        setTorchSupported(Boolean(caps.torch));
        setTorchOn(false);
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
          await videoPreviewRef.current.play().catch(() => {});
        }
        setStatus('ready');
      } catch (err) {
        setStatus('error');
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')) {
          setErrorMsg(
            isPl
              ? 'Brak dostępu do kamery lub mikrofonu. Zezwól w ustawieniach przeglądarki.'
              : 'Camera or microphone permission denied. Please allow access in your browser.'
          );
        } else {
          setErrorMsg(
            isPl
              ? 'Nie udało się uruchomić kamery. Sprawdź, czy inne aplikacje jej nie używają.'
              : 'Could not start camera. Make sure no other app is using it.'
          );
        }
      }
    },
    [aspectRatio, isPl]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setCountdown(null);
      setRecordingSeconds(0);
      recordingSecondsRef.current = 0;
      setStatus('idle');
      return;
    }
    void startCamera(facingMode, micEnabled);
    return () => {
      stopStream();
    };
  }, [open, facingMode, micEnabled, startCamera, stopStream]);

  const startElapsedTimer = () => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
    }
    timerIntervalRef.current = window.setInterval(() => {
      recordingSecondsRef.current = Number((recordingSecondsRef.current + 0.1).toFixed(1));
      setRecordingSeconds(recordingSecondsRef.current);
      if (maxDurationRef.current > 0 && recordingSecondsRef.current >= maxDurationRef.current) {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      }
    }, 100);
  };

  const handleToggleTorch = async () => {
    const vTrack = streamRef.current?.getVideoTracks()[0];
    if (!vTrack || !torchSupported) return;
    const next = !torchOn;
    try {
      await vTrack.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const stopElapsedTimer = () => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  };

  const beginMediaRecorder = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        isPl
          ? 'MediaRecorder nie jest wspierany przez tę przeglądarkę.'
          : 'MediaRecorder is not supported in this browser.'
      );
      return;
    }

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : MediaRecorder.isTypeSupported('video/mp4')
      ? 'video/mp4'
      : 'video/webm';

    chunksRef.current = [];
    recordingSecondsRef.current = 0;
    setRecordingSeconds(0);

    try {
      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        stopElapsedTimer();
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        if (blob.size > 0) {
          const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
          const file = new File([blob], `vibely-take-${Date.now()}.${ext}`, { type: blob.type });
          const url = URL.createObjectURL(blob);
          const duration = Math.max(0.5, Number(recordingSecondsRef.current.toFixed(1)));
          setTakes((prev) => [
            ...prev,
            {
              id: `take_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              file,
              url,
              durationSeconds: duration,
            },
          ]);
        }
        recordingSecondsRef.current = 0;
        setRecordingSeconds(0);
        setStatus((s) => (s === 'error' ? 'error' : 'ready'));
      };
      recorderRef.current = recorder;
      recorder.start(250);
      startElapsedTimer();
      setStatus('recording');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się rozpocząć nagrywania.'
          : 'Failed to start recording.'
      );
    }
  };

  const handleRecordClick = () => {
    if (countdown !== null) {
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      setCountdown(null);
      return;
    }

    if (timerDelay === 0) {
      beginMediaRecorder();
      return;
    }

    let left = timerDelay;
    setCountdown(left);
    countdownIntervalRef.current = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        if (countdownIntervalRef.current !== null) {
          window.clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
        setCountdown(null);
        beginMediaRecorder();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const handlePauseResume = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording' && typeof rec.pause === 'function') {
      rec.pause();
      stopElapsedTimer();
      setStatus('paused');
    } else if (rec.state === 'paused' && typeof rec.resume === 'function') {
      rec.resume();
      startElapsedTimer();
      setStatus('recording');
    }
  };

  const handleStopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const handleDiscardTake = (id: string) => {
    setTakes((prev) => {
      const target = prev.find((tk) => tk.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((tk) => tk.id !== id);
    });
  };

  const handleConfirmTakes = () => {
    if (takes.length === 0) return;
    const segments: StudioDraftSegment[] = takes.map((take, idx) => ({
      id: `seg_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      kind: 'video',
      url: take.url,
      localFile: take.file,
      durationSeconds: take.durationSeconds,
      trimStart: 0,
      trimEnd: take.durationSeconds,
      cropZoom: 1,
      cropX: 50,
      cropY: 50,
      transition: idx === 0 ? 'cut' : 'fade',
      transitionDuration: 0.3,
      animation: 'none',
      volume: 1,
      playbackRate: recordSpeed,
      label: isPl ? `Ujęcie kamery #${idx + 1}` : `Camera Take #${idx + 1}`,
    }));
    onAddRecordedSegments(segments);
    setTakes([]);
    onClose();
  };

  if (!open) return null;

  const totalTakesDuration = takes.reduce((acc, tk) => acc + tk.durationSeconds, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPl ? 'Nagrywanie kamery Vibely Studio' : 'Vibely Studio Camera Recorder'}
      className="fixed inset-0 z-50 bg-black/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
    >
      <div className="w-full max-w-4xl max-h-[95dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#070b14] text-white shadow-2xl flex flex-col lg:flex-row">
        {/* Left: Camera Viewport */}
        <div className="flex-1 p-3 sm:p-4 flex flex-col items-center justify-center gap-3 bg-[#04060d]">
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Camera className="w-4 h-4 text-[#2EE6C5]" />
              <span>{isPl ? 'Kamera Vibely Studio' : 'Vibely Studio Camera'}</span>
              {(status === 'recording' || status === 'paused') && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/45 text-rose-300 font-mono-tabular tabular-nums text-[11px]">
                  <span
                    className={`w-2 h-2 rounded-full bg-rose-500 ${
                      status === 'recording' ? 'animate-pulse' : 'opacity-40'
                    }`}
                  />
                  {formatStudioTime(recordingSeconds, true)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                takes.forEach((tk) => URL.revokeObjectURL(tk.url));
                setTakes([]);
                onClose();
              }}
              aria-label={isPl ? 'Zamknij' : 'Close'}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`relative w-full ${
              localAspect === '16:9' ? 'max-w-[460px]' : 'max-w-[300px]'
            } ${getAspectRatioClass(
              localAspect
            )} rounded-2xl overflow-hidden bg-black border border-white/15`}
          >
            <video
              ref={videoPreviewRef}
              muted
              playsInline
              autoPlay
              className={`w-full h-full object-cover ${
                facingMode === 'user' ? '-scale-x-100' : ''
              }`}
            />

            {showGrid && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
              </div>
            )}

            {countdown !== null && (
              <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                <span className="font-display text-7xl font-bold text-[#2EE6C5] drop-shadow-[0_0_24px_rgba(46,230,197,0.7)] tabular-nums">
                  {countdown}
                </span>
              </div>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 bg-[#070b14]/95 flex flex-col items-center justify-center p-5 text-center gap-3">
                <Video className="w-8 h-8 text-rose-400" />
                <p className="text-xs text-rose-200 leading-relaxed">{errorMsg}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void startCamera(facingMode, micEnabled)}
                >
                  {isPl ? 'Spróbuj ponownie' : 'Try again'}
                </Button>
              </div>
            )}

            {status === 'starting' && (
              <div className="absolute inset-0 bg-[#070b14]/80 flex items-center justify-center text-xs text-slate-300">
                {isPl ? 'Uruchamianie kamery...' : 'Starting camera...'}
              </div>
            )}
          </div>

          {/* Primary Camera Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={status === 'recording' || status === 'paused'}
              onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
              title={isPl ? 'Przełącz kamerę (przód / tył)' : 'Switch camera'}
              className="h-11 px-3 rounded-xl bg-white/10 hover:bg-white/18 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{facingMode === 'user' ? (isPl ? 'Przednia' : 'Front') : isPl ? 'Tylna' : 'Back'}</span>
            </button>

            <button
              type="button"
              disabled={status === 'recording' || status === 'paused'}
              onClick={() => setMicEnabled((m) => !m)}
              title={micEnabled ? (isPl ? 'Wycisz mikrofon' : 'Mute mic') : isPl ? 'Włącz mikrofon' : 'Unmute mic'}
              className={`h-11 w-11 rounded-xl border inline-flex items-center justify-center cursor-pointer disabled:opacity-40 ${
                micEnabled
                  ? 'bg-white/10 border-white/15 text-white'
                  : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
              }`}
            >
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>

            {status === 'recording' || status === 'paused' ? (
              <>
                <button
                  type="button"
                  onClick={handlePauseResume}
                  className="h-12 px-4 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {status === 'recording' ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>{isPl ? 'Pauza' : 'Pause'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>{isPl ? 'Wznów' : 'Resume'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="h-12 px-4 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/30"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{isPl ? 'Zakończ ujęcie' : 'Stop take'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={status !== 'ready'}
                onClick={handleRecordClick}
                className="h-14 w-14 rounded-full border-4 border-white/80 bg-[#6D4AFF] hover:bg-[#7d5eff] disabled:opacity-40 flex items-center justify-center cursor-pointer transition-transform active:scale-95 shadow-lg shadow-[#6D4AFF]/40"
                aria-label={isPl ? 'Nagrywaj' : 'Record'}
              >
                {countdown !== null ? (
                  <X className="w-5 h-5" />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-rose-500" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title={isPl ? 'Siatka kadrowania' : 'Framing grid'}
              className={`h-11 w-11 rounded-xl border inline-flex items-center justify-center cursor-pointer ${
                showGrid
                  ? 'bg-[#20D6C7]/20 border-[#20D6C7]/50 text-[#20D6C7]'
                  : 'bg-white/10 border-white/15 text-white/75'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!torchSupported}
              onClick={() => void handleToggleTorch()}
              title={
                torchSupported
                  ? isPl
                    ? 'Lampa błyskowa'
                    : 'Flash / torch'
                  : isPl
                  ? 'Lampa niedostępna na tym urządzeniu'
                  : 'Flash unavailable on this device'
              }
              className={`h-11 w-11 rounded-xl border inline-flex items-center justify-center cursor-pointer disabled:opacity-35 ${
                torchOn
                  ? 'bg-amber-400/25 border-amber-300 text-amber-300'
                  : 'bg-white/10 border-white/15 text-white/75'
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
          </div>

          {/* Timer, Limit, Speed & Aspect Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
            <div className="flex items-center gap-1">
              <Timer className="w-3.5 h-3.5 text-[#20D6C7]" />
              {TIMER_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={status === 'recording' || status === 'paused'}
                  onClick={() => setTimerDelay(sec)}
                  className={`px-2 py-1 rounded-lg border font-mono-tabular cursor-pointer disabled:opacity-40 ${
                    timerDelay === sec
                      ? 'bg-[#8B5CF6] border-transparent text-white'
                      : 'bg-white/5 border-white/15 text-slate-300'
                  }`}
                >
                  {sec === 0 ? (isPl ? '0s' : 'Off') : `${sec}s`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-slate-400">{isPl ? 'Limit:' : 'Max:'}</span>
              {MAX_DURATION_OPTIONS.map((lim) => (
                <button
                  key={lim}
                  type="button"
                  disabled={status === 'recording' || status === 'paused'}
                  onClick={() => setMaxDuration(lim)}
                  className={`px-2 py-1 rounded-lg border font-mono-tabular cursor-pointer disabled:opacity-40 ${
                    maxDuration === lim
                      ? 'bg-[#20D6C7] border-transparent text-[#09090D] font-bold'
                      : 'bg-white/5 border-white/15 text-slate-300'
                  }`}
                >
                  {lim === 0 ? '∞' : lim >= 60 ? `${lim / 60}m` : `${lim}s`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {RECORD_SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setRecordSpeed(sp)}
                  className={`px-2 py-1 rounded-lg border font-mono-tabular cursor-pointer ${
                    recordSpeed === sp
                      ? 'bg-white text-[#09090D] border-transparent font-bold'
                      : 'bg-white/5 border-white/15 text-slate-300'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {REC_RATIOS.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={status === 'recording' || status === 'paused'}
                  onClick={() => setLocalAspect(r)}
                  className={`px-2 py-1 rounded-lg border font-mono-tabular cursor-pointer disabled:opacity-40 ${
                    localAspect === r
                      ? 'bg-[#8B5CF6]/30 border-[#8B5CF6] text-white'
                      : 'bg-white/5 border-white/15 text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Multi-Take Queue */}
        <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-white/10 p-4 flex flex-col justify-between gap-4 bg-[#0b1020]">
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-sm font-semibold">
                {isPl ? 'Nagrane ujęcia' : 'Recorded takes'} ({takes.length})
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                {isPl
                  ? 'Nagraj kilka fragmentów — połączymy je w jeden film na osi czasu.'
                  : 'Record multiple clips — they will be merged onto your timeline.'}
              </p>
            </div>

            {takes.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-white/15 text-center text-xs text-slate-400">
                {isPl ? 'Brak ujęć. Naciśnij przycisk nagrywania.' : 'No takes yet. Press record.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {takes.map((take, idx) => (
                  <div
                    key={take.id}
                    className="p-2 rounded-xl bg-white/5 border border-white/10 space-y-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTakeId(previewTakeId === take.id ? null : take.id)
                        }
                        className="relative w-11 h-14 rounded-lg overflow-hidden bg-black shrink-0 cursor-pointer"
                      >
                        <video
                          src={take.url}
                          muted
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
                          <Play className="w-3.5 h-3.5 text-white" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">
                          {isPl ? `Ujęcie #${idx + 1}` : `Take #${idx + 1}`}
                        </p>
                        <p className="text-[11px] text-[#20D6C7] font-mono-tabular tabular-nums">
                          {take.durationSeconds.toFixed(1)}s · {recordSpeed}x
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDiscardTake(take.id)}
                        aria-label={isPl ? 'Usuń ujęcie (nagraj ponownie)' : 'Retake / remove'}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {previewTakeId === take.id && (
                      <video
                        src={take.url}
                        controls
                        autoPlay
                        playsInline
                        className="w-full max-h-40 rounded-lg bg-black border border-white/10"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10">
            {takes.length > 0 && (
              <p className="text-[11px] text-slate-300 font-mono-tabular tabular-nums flex items-center justify-between">
                <span>{isPl ? 'Łączny czas:' : 'Total duration:'}</span>
                <strong className="text-[#2EE6C5]">{totalTakesDuration.toFixed(1)}s</strong>
              </p>
            )}
            <Button
              className="w-full"
              disabled={takes.length === 0 || status === 'recording' || status === 'paused'}
              leftIcon={<Check className="w-4 h-4" />}
              onClick={handleConfirmTakes}
            >
              {isPl
                ? `Dodaj do osi czasu (${takes.length})`
                : `Add to timeline (${takes.length})`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
