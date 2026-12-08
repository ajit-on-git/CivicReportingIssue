import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

function isSafeImageSrc(src?: string | null): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:')
  );
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-48 object-cover',
  fallbackLabel = 'No photograph attached',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!isSafeImageSrc(src) || failed) {
    return (
      <div
        className={`${className} bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-2 text-slate-500 p-4 text-center`}
      >
        <ImageOff className="h-5 w-5 text-slate-400" />
        <span className="text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src!}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default SafeImage;
