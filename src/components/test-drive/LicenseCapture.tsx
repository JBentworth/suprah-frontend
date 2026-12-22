'use client';

import * as React from 'react';
import { Camera, CheckCircle2, ImagePlus } from 'lucide-react';

export function LicenseCapture({
  previewUrl,
  attached,
  busy,
  onFile,
}: {
  previewUrl: string | null;
  attached: boolean;
  busy?: boolean;
  onFile: (file: File) => void;
}) {
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const pick = (list: FileList | null) => {
    const file = list?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="space-y-3">
      {previewUrl ? (
        <div className="overflow-hidden rounded-2xl border bg-muted/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Driver's license" className="max-h-56 w-full object-contain bg-black/5" />
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed bg-muted/20 px-4 py-8 text-center">
          <Camera className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium">Add a photo of your driver's license</p>
          <p className="mt-1 text-xs text-muted-foreground">Take a picture or choose one from this phone.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => cameraRef.current?.click()}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          <Camera className="h-4 w-4" />
          {attached || previewUrl ? 'Retake photo' : 'Take photo'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border bg-background text-sm font-semibold hover:bg-muted disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4" />
          Choose photo
        </button>
      </div>
      {(attached || previewUrl) && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          License photo added
        </p>
      )}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
