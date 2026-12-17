export interface SttCallbacks {
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onError?: (error: string) => void;
  onStateChange?: (listening: boolean) => void;
}

export interface TtsOptions {
  rate?: number;
  voiceName?: string;
  onStart?: () => void;
  onEnd?: () => void;
}

export function stripForSpeech(input: string): string {
  if (!input) return '';
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class VoiceController {
  private recognition: any = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioChunks: Blob[] = [];
  private isListeningState = false;
  private activeCallbacks: SttCallbacks | null = null;

  constructor(private apiBase: string = '') {}

  public isSttSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as any;
    const hasSpeechRec = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
    const hasMediaRecorder = Boolean(
      typeof navigator !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function' &&
        typeof MediaRecorder !== 'undefined'
    );
    return hasSpeechRec || hasMediaRecorder;
  }

  public isTtsSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  public isListening(): boolean {
    return this.isListeningState;
  }

  public async startListening(callbacks: SttCallbacks = {}): Promise<void> {
    if (this.isListeningState) {
      this.stopListening();
      return;
    }

    this.activeCallbacks = callbacks;
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = document.documentElement.lang || 'en-US';

        rec.onstart = () => {
          this.isListeningState = true;
          callbacks.onStateChange?.(true);
        };

        rec.onresult = (event: any) => {
          let interim = '';
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalText += res[0]?.transcript || '';
            } else {
              interim += res[0]?.transcript || '';
            }
          }
          if (interim) callbacks.onInterim?.(interim.trim());
          if (finalText) callbacks.onFinal?.(finalText.trim());
        };

        rec.onerror = (event: any) => {
          this.isListeningState = false;
          callbacks.onStateChange?.(false);
          callbacks.onError?.(event?.error || 'Speech recognition error');
        };

        rec.onend = () => {
          this.isListeningState = false;
          callbacks.onStateChange?.(false);
        };

        this.recognition = rec;
        rec.start();
        return;
      } catch (err: any) {
        this.isListeningState = false;
        callbacks.onStateChange?.(false);
        callbacks.onError?.(err?.message || 'Unable to start speech recognition');
        return;
      }
    }

    // Fallback: MediaRecorder -> POST /api/v1/voice/transcribe
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.audioChunks = [];
        const recorder = new MediaRecorder(this.mediaStream);
        this.mediaRecorder = recorder;

        recorder.ondataavailable = (e: BlobEvent) => {
          if (e.data && e.data.size > 0) {
            this.audioChunks.push(e.data);
          }
        };

        recorder.onstop = async () => {
          this.isListeningState = false;
          callbacks.onStateChange?.(false);
          this.cleanupMediaStream();

          if (this.audioChunks.length === 0) return;
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(this.audioChunks, { type: mimeType });
          try {
            const formData = new FormData();
            formData.append('audio', blob, 'recording.webm');
            const res = await fetch(`${this.apiBase}/api/v1/voice/transcribe`, {
              method: 'POST',
              body: formData,
            });
            if (!res.ok) {
              callbacks.onError?.('Transcription request failed');
              return;
            }
            const data = await res.json();
            if (data?.text) {
              callbacks.onFinal?.(String(data.text).trim());
            } else {
              callbacks.onError?.('No transcript returned');
            }
          } catch (err: any) {
            callbacks.onError?.(err?.message || 'Failed to transcribe audio');
          }
        };

        recorder.start();
        this.isListeningState = true;
        callbacks.onStateChange?.(true);
        return;
      } catch (err: any) {
        this.cleanupMediaStream();
        this.isListeningState = false;
        callbacks.onStateChange?.(false);
        callbacks.onError?.(err?.message || 'Microphone access denied');
        return;
      }
    }

    callbacks.onStateChange?.(false);
    callbacks.onError?.('Speech recognition is not supported in this browser.');
  }

  public stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    if (this.isListeningState && !this.mediaRecorder) {
      this.isListeningState = false;
      this.activeCallbacks?.onStateChange?.(false);
    }
  }

  private cleanupMediaStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }
  }

  public speak(text: string, opts: TtsOptions = {}): boolean {
    const clean = stripForSpeech(text);
    if (!clean) return false;
    if (!this.isTtsSupported()) {
      opts.onEnd?.();
      return false;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      if (typeof opts.rate === 'number' && !Number.isNaN(opts.rate)) {
        utterance.rate = Math.max(0.25, Math.min(4, opts.rate));
      }
      if (opts.voiceName) {
        const voices = window.speechSynthesis.getVoices?.() || [];
        const match = voices.find(v => v.name === opts.voiceName || v.lang === opts.voiceName);
        if (match) utterance.voice = match;
      }
      utterance.onstart = () => opts.onStart?.();
      utterance.onend = () => opts.onEnd?.();
      utterance.onerror = () => opts.onEnd?.();
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      opts.onEnd?.();
      return false;
    }
  }

  public stopSpeaking(): void {
    if (this.isTtsSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}
