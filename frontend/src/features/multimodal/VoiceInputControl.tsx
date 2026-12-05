import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { AlertBanner, Button, Card } from '@/components/ui';

export type VoiceRecordingStatus = 'idle' | 'recording' | 'processing' | 'unavailable' | 'denied';

export interface VoiceInputControlProps {
  onAudioCaptured: (audioBlob: Blob) => Promise<void> | void;
  isProcessing?: boolean;
  disabled?: boolean;
}

/**
 * Accessible MediaRecorder voice input control with permission-denied and unsupported-browser fallbacks.
 */
export function VoiceInputControl({
  onAudioCaptured,
  isProcessing = false,
  disabled = false,
}: VoiceInputControlProps) {
  const [status, setStatus] = useState<VoiceRecordingStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const stopStreamTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      stopStreamTracks();
    };
  }, []);

  const startRecording = async () => {
    setErrorMessage(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setStatus('unavailable');
      setErrorMessage(
        'Voice recording is unavailable in this browser. Please type your query or upload a photo instead.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopStreamTracks();
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        chunksRef.current = [];
        setStatus('processing');
        try {
          await onAudioCaptured(blob);
        } finally {
          setStatus('idle');
        }
      };

      recorder.start();
      setStatus('recording');
    } catch (err) {
      stopStreamTracks();
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setStatus('denied');
        setErrorMessage(
          'Microphone permission was denied. Enable microphone access in browser settings or type your query instead.',
        );
      } else {
        setStatus('unavailable');
        setErrorMessage(
          'Could not access microphone on this device. Please type your query or upload a photo instead.',
        );
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const effectiveProcessing = isProcessing || status === 'processing';

  return (
    <Card className="flex flex-col gap-3" padding="md">
      <div className="flex items-center gap-2">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-metro-purple-tint text-metro-purple-dark"
          aria-hidden="true"
        >
          <Mic className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Speak Query</h3>
          <p className="text-xs text-slate-600">
            Record in English, Marathi, or Hindi — review before applying
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {status === 'recording' ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={stopRecording}
            aria-label="Stop voice recording"
          >
            <span className="inline-flex items-center gap-1.5">
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop Recording</span>
            </span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={effectiveProcessing}
            disabled={disabled || effectiveProcessing}
            onClick={startRecording}
            aria-label="Start voice recording"
          >
            <span className="inline-flex items-center gap-1.5">
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>{effectiveProcessing ? 'Processing audio...' : 'Record Voice'}</span>
            </span>
          </Button>
        )}

        {status === 'recording' ? (
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-900"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
            <span>Recording...</span>
          </span>
        ) : null}
      </div>

      {errorMessage ? (
        <AlertBanner tone="warning" title="Microphone unavailable">
          {errorMessage}
        </AlertBanner>
      ) : null}
    </Card>
  );
}
