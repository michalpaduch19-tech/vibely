import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  RotateCcw,
  SwitchCamera,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { Button, IconButton } from '../ui/Button';
import { VibeLoader } from '../ui/FeedbackStates';

interface CameraCapturePanelProps {
  onCapture: (file: File) => void;
  onCancel: () => void;
  onPickFromGallery?: () => void;
}

export function CameraCapturePanel({
  onCapture,
  onCancel,
  onPickFromGallery,
}: CameraCapturePanelProps) {
  const { t } = useLanguage();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCaptureRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const cameraSessionRef = useRef(0);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [starting, setStarting] = useState(true);
  const [cameraError, setCameraError] = useState<'denied' | 'unavailable' | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      const sessionId = ++cameraSessionRef.current;
      stopStream();
      setCameraError(null);
      setStarting(true);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (isMountedRef.current && cameraSessionRef.current === sessionId) {
          setStarting(false);
          setCameraError('unavailable');
        }
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 1600 },
            },
            audio: false,
          });
        } catch {
          // Fallback to any available video device if ideal facingMode fails on desktop
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (!isMountedRef.current || cameraSessionRef.current !== sessionId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }
        if (isMountedRef.current && cameraSessionRef.current === sessionId) {
          setStarting(false);
        }
      } catch (err) {
        if (!isMountedRef.current || cameraSessionRef.current !== sessionId) {
          return;
        }
        stopStream();
        setStarting(false);
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setCameraError('denied');
        } else {
          setCameraError('unavailable');
        }
      }
    },
    [stopStream]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cameraSessionRef.current += 1;
      stopStream();
    };
  }, [stopStream]);

  useEffect(() => {
    if (capturedPreviewUrl) {
      cameraSessionRef.current += 1;
      stopStream();
      return;
    }
    void startCamera(facingMode);
    return () => {
      cameraSessionRef.current += 1;
      stopStream();
    };
  }, [capturedPreviewUrl, facingMode, startCamera, stopStream]);

  useEffect(() => {
    return () => {
      if (capturedPreviewUrl) {
        URL.revokeObjectURL(capturedPreviewUrl);
      }
    };
  }, [capturedPreviewUrl]);

  const handleTakeSnapshot = () => {
    const videoEl = videoRef.current;
    if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `vibely-photo-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopStream();
        if (capturedPreviewUrl) {
          URL.revokeObjectURL(capturedPreviewUrl);
        }
        setCapturedFile(file);
        setCapturedPreviewUrl(URL.createObjectURL(file));
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetake = () => {
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
    }
    setCapturedFile(null);
    setCapturedPreviewUrl(null);
  };

  const handleConfirmPhoto = () => {
    if (!capturedFile) return;
    const fileToSend = capturedFile;
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
    }
    stopStream();
    onCapture(fileToSend);
  };

  const handleNativeCameraFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    stopStream();
    onCapture(file);
  };

  return (
    <div className="rounded-2xl border border-[var(--vs-border-strong)] bg-[#090D18] text-white overflow-hidden shadow-lg">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-black/45 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-4 h-4 text-[#25D366] shrink-0" />
          <span className="text-xs font-semibold tracking-tight truncate">
            {t.moments.cameraTitle}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {!capturedPreviewUrl && !cameraError && (
            <IconButton
              label={t.moments.cameraSwitchAria}
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              className="!min-w-[36px] !min-h-[36px] !text-white hover:!bg-white/15"
            >
              <SwitchCamera className="w-4 h-4" />
            </IconButton>
          )}
          <IconButton
            label={t.moments.cameraCancelBtn}
            onClick={() => {
              stopStream();
              onCancel();
            }}
            className="!min-w-[36px] !min-h-[36px] !text-white hover:!bg-white/15"
          >
            <X className="w-4 h-4" />
          </IconButton>
        </div>
      </div>

      {/* Viewfinder / Captured Preview / Fallback */}
      <div className="relative aspect-[4/3] sm:aspect-[16/11] w-full bg-black flex items-center justify-center overflow-hidden">
        {capturedPreviewUrl ? (
          <img
            src={capturedPreviewUrl}
            alt={t.moments.mediaTabPhoto}
            className="w-full h-full object-contain"
          />
        ) : cameraError ? (
          <div className="p-5 text-center space-y-3 max-w-sm">
            <div className="w-11 h-11 rounded-2xl bg-white/10 mx-auto flex items-center justify-center text-white/80">
              <Camera className="w-5 h-5" />
            </div>
            <p className="text-xs text-white/85 leading-relaxed">
              {cameraError === 'denied'
                ? t.moments.cameraPermissionDenied
                : t.moments.cameraUnavailable}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <input
                ref={nativeCaptureRef}
                type="file"
                accept="image/*"
                capture={facingMode}
                onChange={handleNativeCameraFallback}
                className="sr-only"
              />
              <Button
                type="button"
                size="sm"
                variant="primary"
                leftIcon={<Camera className="w-3.5 h-3.5" />}
                onClick={() => nativeCaptureRef.current?.click()}
              >
                {t.moments.takePhotoBtn}
              </Button>
              {onPickFromGallery && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  leftIcon={<ImagePlus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    stopStream();
                    onCancel();
                    onPickFromGallery();
                  }}
                >
                  {t.studio.addPhotosBtn}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${
                facingMode === 'user' ? 'scale-x-[-1]' : ''
              }`}
            />
            {starting && (
              <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2">
                <VibeLoader size="sm" label={t.moments.cameraStarting} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Shutter / Confirm Bar */}
      {!cameraError && (
        <div className="px-4 py-3 bg-black/75 border-t border-white/10 flex items-center justify-center gap-3">
          {capturedPreviewUrl ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={handleRetake}
                className="!text-white hover:!bg-white/15"
              >
                {t.moments.cameraRetakeBtn}
              </Button>
              <Button
                type="button"
                size="sm"
                leftIcon={<Check className="w-4 h-4" />}
                onClick={handleConfirmPhoto}
                className="!bg-[#25D366] hover:!bg-[#1FB858] !text-white !border-0"
              >
                {t.moments.cameraUsePhotoBtn}
              </Button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleTakeSnapshot}
              disabled={starting}
              aria-label={t.moments.cameraCaptureBtn}
              className="group inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white text-[#0B0F17] font-semibold text-xs shadow-lg hover:scale-[1.03] active:scale-95 transition-transform disabled:opacity-40 cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full border-2 border-[#0B0F17] bg-[#25D366] group-hover:scale-95 transition-transform" />
              <span>{t.moments.cameraCaptureBtn}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
