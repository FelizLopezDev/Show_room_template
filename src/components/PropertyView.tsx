import { useEffect, useState } from 'react';
import { ArrowLeft, Box, Images, MessageCircle } from 'lucide-react';
import { formatCompactSpecs, type PropertyItem } from '../config/properties.config';
import { Property3DViewer } from './Property3DViewer';
import { PropertyPhotoCarousel } from './PropertyPhotoCarousel';
import type { SpaceNavMode } from '../spaces/registry';

export type MediaMode = '3d' | 'photos';

interface PropertyViewProps {
  property: PropertyItem;
  mediaMode: MediaMode;
  onMediaModeChange: (mode: MediaMode) => void;
  onOpenShowroom: () => void;
  onOpenBooking: () => void;
}

export function PropertyView({
  property,
  mediaMode,
  onMediaModeChange,
  onOpenShowroom,
  onOpenBooking,
}: PropertyViewProps) {
  const [navMode, setNavMode] = useState<SpaceNavMode>('ready');

  useEffect(() => {
    if (mediaMode !== '3d') {
      setNavMode('ready');
    }
  }, [mediaMode, property.id]);

  const isWalking = mediaMode === '3d' && navMode === 'walking';
  const isSold = property.status === 'Vendida';
  const isReserved = property.status === 'Reservada';

  const statusTextClass = isSold
    ? 'text-[#6E6E73]'
    : isReserved
      ? 'text-[#B45309]'
      : 'text-[var(--color-accent)]';

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FFFFFF]">
      <main
        className={`relative min-h-0 flex-1 overflow-hidden bg-[#F5F5F7] ${mediaMode === '3d' ? 'touch-none' : ''}`}
      >
        {mediaMode === '3d' ? (
          <Property3DViewer
            property={property}
            navMode={navMode}
            onStartWalking={() => setNavMode('walking')}
            onExitWalking={() => setNavMode('ready')}
            onOpenBooking={onOpenBooking}
          />
        ) : (
          <PropertyPhotoCarousel photos={property.photos} title={property.title} />
        )}

        {/* Controles flotantes planos sobre el visor 3D (fondo blanco sólido + borde 1px) */}
        {!isWalking && (
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-safe">
            <button
              type="button"
              onClick={onOpenShowroom}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#111111] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F5F5F7] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Showroom</span>
            </button>

            <div
              role="tablist"
              aria-label="Modo de visualización"
              className="pointer-events-auto flex items-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mediaMode === '3d'}
                onClick={() => onMediaModeChange('3d')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  mediaMode === '3d'
                    ? 'bg-[var(--color-accent)] text-[#FFFFFF]'
                    : 'text-[#6E6E73] hover:text-[#111111]'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                <span>3D</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mediaMode === 'photos'}
                onClick={() => onMediaModeChange('photos')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  mediaMode === 'photos'
                    ? 'bg-[var(--color-accent)] text-[#FFFFFF]'
                    : 'text-[#6E6E73] hover:text-[#111111]'
                }`}
              >
                <Images className="h-3.5 w-3.5" />
                <span>Fotos</span>
              </button>
            </div>

            <div className="hidden w-[108px] shrink-0 sm:block" aria-hidden="true" />
          </header>
        )}
      </main>

      {/* Bottom Sheet arquitectónico plano */}
      {!isWalking && (
        <section
          aria-label="Detalles de la propiedad"
          className="relative z-20 shrink-0 rounded-t-2xl border-t border-[#E5E5EA] bg-[#FFFFFF] px-5 pt-4 pb-safe lg:rounded-none lg:px-8 lg:py-5"
        >
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#6E6E73]">
                    <span className="truncate">{property.sector}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`shrink-0 font-semibold ${statusTextClass}`}>
                      {property.status}
                    </span>
                  </div>
                  <h1 className="mt-0.5 truncate text-[21px] font-semibold leading-tight tracking-tight text-[#111111] sm:text-2xl">
                    {property.title}
                  </h1>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-[19px] font-semibold tracking-tight tabular-nums text-[#111111] sm:text-[22px]">
                    {property.price}
                  </p>
                </div>
              </div>

              <p className="mt-1.5 text-[13px] font-medium tabular-nums text-[#6E6E73]">
                {formatCompactSpecs(property.specs)}
                <span className="mx-2 text-[#E5E5EA]" aria-hidden="true">
                  |
                </span>
                <span>{property.yearBuilt}</span>
              </p>
            </div>

            <div className="shrink-0 lg:w-auto">
              <button
                type="button"
                onClick={onOpenBooking}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-7 text-[15px] font-semibold text-[#FFFFFF] whitespace-nowrap transition-opacity hover:opacity-90 active:scale-[0.99] lg:min-w-[210px]"
              >
                <MessageCircle className="h-4 w-4 stroke-[2.2]" />
                <span>{isSold ? 'Consultar similares' : 'Agendar cita'}</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
