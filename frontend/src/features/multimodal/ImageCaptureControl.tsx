import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
import { AlertBanner, Button, Card } from '@/components/ui';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ImageCaptureControlProps {
  onAnalyzeImage: (file: File) => Promise<void> | void;
  isProcessing?: boolean;
  disabled?: boolean;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return 'Unsupported file type. Please upload a JPEG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty. Please choose a valid photo.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image exceeds the 5 MB size limit. Please choose a smaller photo.';
  }
  return null;
}

/**
 * Accessible camera/file image capture control with client-side type/size validation and preview.
 */
export function ImageCaptureControl({
  onAnalyzeImage,
  isProcessing = false,
  disabled = false,
}: ImageCaptureControlProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const error = validateImageFile(file);
    if (error) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setValidationError(error);
      event.target.value = '';
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setValidationError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClear = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setValidationError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <Card className="flex flex-col gap-3" padding="md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-metro-pink-tint text-metro-pink-dark"
            aria-hidden="true"
          >
            <Camera className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Snap Photo</h3>
            <p className="text-xs text-slate-600">
              Station sign, auto meter, or number plate (JPEG, PNG, WebP up to 5 MB)
            </p>
          </div>
        </div>
      </div>

      <label htmlFor={inputId} className="sr-only">
        Capture or upload photo of station sign, auto meter, or number plate
      </label>
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={handleFileChange}
        disabled={disabled || isProcessing}
        className="sr-only"
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || isProcessing}
          onClick={() => fileInputRef.current?.click()}
        >
          <span className="inline-flex items-center gap-1.5">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            <span>{selectedFile ? 'Change Photo' : 'Snap or Upload Photo'}</span>
          </span>
        </Button>

        {selectedFile ? (
          <>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={isProcessing}
              disabled={disabled || isProcessing}
              onClick={() => onAnalyzeImage(selectedFile)}
            >
              <span className="inline-flex items-center gap-1.5">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Analyze Photo</span>
              </span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isProcessing}
              onClick={handleClear}
              aria-label="Remove selected photo"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          </>
        ) : null}
      </div>

      {validationError ? (
        <AlertBanner tone="error" title="Invalid photo">
          {validationError}
        </AlertBanner>
      ) : null}

      {selectedFile && previewUrl ? (
        <div className="overflow-hidden rounded-control border border-slate-200 bg-slate-50 p-2">
          <img
            src={previewUrl}
            alt={`Preview of ${selectedFile.name}`}
            className="max-h-48 w-full rounded-control object-contain"
          />
          <p className="mt-1.5 truncate text-xs text-slate-600">
            {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
          </p>
        </div>
      ) : null}
    </Card>
  );
}
