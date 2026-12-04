import { useEffect, useRef, useState } from 'react';

type Mode = 'starting' | 'camera' | 'file';

/** Front camera when available; otherwise (or if denied) a file input that opens the camera on phones. */
export function SelfieCapture({ onCapture }: { onCapture: (selfie: Blob) => void }) {
  const hasCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  const [mode, setMode] = useState<Mode>(hasCamera ? 'starting' : 'file');
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!hasCamera) return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' } })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) video.current.srcObject = s;
        setMode('camera');
      })
      .catch(() => setMode('file'));
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, [hasCamera]);

  const snap = () => {
    const v = video.current;
    if (!v) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')?.drawImage(v, 0, 0);
    canvas.toBlob((b) => b && onCapture(b), 'image/jpeg', 0.9);
  };

  if (mode === 'file') {
    return (
      <label className="block rounded-2xl border-2 border-dashed border-neutral-300 p-6 text-center font-semibold">
        Subir selfie
        <input
          type="file"
          accept="image/*"
          capture="user"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onCapture(f);
          }}
        />
      </label>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <video ref={video} autoPlay playsInline muted className="aspect-[3/4] w-full rounded-2xl bg-black object-cover" />
      <div className="flex gap-3">
        <button type="button" onClick={snap} disabled={mode !== 'camera'} className="rounded-full bg-black px-5 py-2 font-semibold text-white">
          Sacar foto
        </button>
        <button type="button" onClick={() => setMode('file')} className="text-neutral-600 underline">
          Prefiero subir una
        </button>
      </div>
    </div>
  );
}
