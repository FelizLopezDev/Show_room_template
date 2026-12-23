import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import type { PropertyPhoto } from '../config/properties.config';

interface PropertyPhotoCarouselProps {
  photos: PropertyPhoto[];
  title: string;
}

export function PropertyPhotoCarousel({ photos, title }: PropertyPhotoCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const startXRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const count = photos.length;

  useEffect(() => {
    setActiveIndex(0);
    setDragOffset(0);
    setIsDragging(false);
  }, [title, photos]);

  const goTo = (index: number) => {
    if (count === 0) return;
    const clamped = Math.max(0, Math.min(count - 1, index));
    setActiveIndex(clamped);
    setDragOffset(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    startXRef.current = e.clientX;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    const atStart = activeIndex === 0 && delta > 0;
    const atEnd = activeIndex === count - 1 && delta < 0;
    setDragOffset(atStart || atEnd ? delta * 0.25 : delta);
  };

  const handlePointerEnd = () => {
    if (!isDragging) return;
    const threshold = Math.min((containerRef.current?.clientWidth || 320) * 0.18, 80);
    if (dragOffset < -threshold && activeIndex < count - 1) {
      goTo(activeIndex + 1);
    } else if (dragOffset > threshold && activeIndex > 0) {
      goTo(activeIndex - 1);
    } else {
      setDragOffset(0);
    }
    startXRef.current = null;
    setIsDragging(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => Math.min(count - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);

  const currentPhoto = photos[activeIndex];

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#F5F5F7] select-none touch-pan-y"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      role="region"
      aria-roledescription="carrusel"
      aria-label={`Galería fotográfica de ${title}`}
    >
      <div
        className={`flex h-full w-full ${
          isDragging ? '' : 'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'
        }`}
        style={{
          transform: `translate3d(calc(${-activeIndex * 100}% + ${dragOffset}px), 0, 0)`,
        }}
      >
        {photos.map((photo, idx) => {
          const failed = !photo.url || failedUrls[photo.url];
          return (
            <div key={`${photo.url}-${idx}`} className="relative h-full w-full shrink-0">
              {failed ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-[#F5F5F7] px-8 text-center">
                  <ImageIcon className="mb-3 h-8 w-8 text-[#6E6E73]" />
                  <p className="text-sm font-semibold text-[#111111]">{title}</p>
                  <p className="mt-1 text-xs text-[#6E6E73]">{photo.caption}</p>
                </div>
              ) : (
                <img
                  src={photo.url}
                  alt={photo.alt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [photo.url]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goTo(activeIndex - 1);
            }}
            disabled={activeIndex === 0}
            aria-label="Foto anterior"
            className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] text-[#111111] transition-colors hover:bg-[#F5F5F7] disabled:pointer-events-none disabled:opacity-0"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goTo(activeIndex + 1);
            }}
            disabled={activeIndex === count - 1}
            aria-label="Siguiente foto"
            className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] text-[#111111] transition-colors hover:bg-[#F5F5F7] disabled:pointer-events-none disabled:opacity-0"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      {/* Barra inferior plana */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex justify-center">
        <div className="pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-4 py-2.5">
          <p className="min-w-0 truncate text-xs font-medium text-[#111111]">
            {currentPhoto?.caption}
          </p>

          <div className="flex shrink-0 items-center gap-3">
            {count > 1 && count <= 8 && (
              <div className="flex items-center gap-1.5">
                {photos.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goTo(idx);
                    }}
                    aria-label={`Ir a foto ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeIndex
                        ? 'w-5 bg-[var(--color-accent)]'
                        : 'w-1.5 bg-[#E5E5EA] hover:bg-[#6E6E73]'
                    }`}
                  />
                ))}
              </div>
            )}
            {count > 8 && (
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#F5F5F7]">
                <div
                  className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-200"
                  style={{ width: `${((activeIndex + 1) / count) * 100}%` }}
                />
              </div>
            )}
            <span className="font-mono text-[11px] font-medium tabular-nums text-[#6E6E73]">
              {activeIndex + 1} / {count}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
