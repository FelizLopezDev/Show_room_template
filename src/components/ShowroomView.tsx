import { useState } from 'react';
import { ArrowUpRight, Building2, Instagram, MessageCircle } from 'lucide-react';
import { agentConfig, buildWhatsAppUrl } from '../config/agent.config';
import { formatCompactSpecs, type PropertyItem } from '../config/properties.config';

interface ShowroomViewProps {
  properties: PropertyItem[];
  onSelectProperty: (propertyId: string) => void;
}

type StatusFilter = 'Todas' | 'Disponibles';

export function ShowroomView({ properties, onSelectProperty }: ShowroomViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('Todas');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  const availableCount = properties.filter((p) => p.status === 'Disponible').length;
  const visibleProperties =
    filter === 'Disponibles'
      ? properties.filter((p) => p.status === 'Disponible')
      : properties;

  const directWhatsAppUrl = buildWhatsAppUrl(
    agentConfig.whatsappNumber,
    `Hola ${agentConfig.name.split(' ')[0]}, estoy viendo tu Showroom 3D y me gustaría conversar sobre tus propiedades.`
  );

  const initials = agentConfig.name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0B0C] text-[#F5F5F7]">
      <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-safe sm:px-6 lg:px-8 lg:pt-8">
        <header className="flex flex-col gap-4 border-b border-white/8 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            {avatarFailed || !agentConfig.avatarUrl ? (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#161618] text-sm font-semibold text-[#F5F5F7]">
                {initials || 'AG'}
              </div>
            ) : (
              <img
                src={agentConfig.avatarUrl}
                alt={agentConfig.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-12 w-12 shrink-0 rounded-full border border-white/12 object-cover object-top"
              />
            )}

            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-[-0.01em] text-[#F5F5F7] sm:text-lg">
                {agentConfig.name}
              </h1>
              <p className="truncate text-xs text-[#98989F]">
                {agentConfig.agency} · {agentConfig.zone}
              </p>
              {agentConfig.bio && (
                <p className="mt-1 line-clamp-2 text-xs text-[#B8B8C0]">{agentConfig.bio}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {agentConfig.instagram && (
              <a
                href={`https://instagram.com/${agentConfig.instagram.replace(/^@/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-full border border-white/12 bg-[#161618] text-[#F5F5F7] transition-colors hover:border-white/25 hover:bg-[#1E1E21]"
              >
                <Instagram className="h-4 w-4" />
              </a>
            )}

            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#0B0B0C] whitespace-nowrap transition-colors hover:bg-white active:scale-[0.98]"
            >
              <MessageCircle className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>WhatsApp</span>
            </a>
          </div>
        </header>

        <div className="flex items-center justify-between gap-4 py-6">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F5F7] sm:text-2xl">
              Showroom
            </h2>
            <p className="mt-0.5 text-xs tabular-nums text-[#98989F]">
              {visibleProperties.length}{' '}
              {visibleProperties.length === 1 ? 'propiedad' : 'propiedades'} con visor 3D
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar por estado"
            className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-[#161618] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'Todas'}
              onClick={() => setFilter('Todas')}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === 'Todas'
                  ? 'bg-[var(--color-accent)] text-[#0B0B0C]'
                  : 'text-[#98989F] hover:text-white'
              }`}
            >
              Todas ({properties.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'Disponibles'}
              onClick={() => setFilter('Disponibles')}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === 'Disponibles'
                  ? 'bg-[var(--color-accent)] text-[#0B0B0C]'
                  : 'text-[#98989F] hover:text-white'
              }`}
            >
              Disponibles ({availableCount})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleProperties.map((property) => {
            const cover = property.photos[0];
            const isFailed = !cover?.url || failedPhotos[cover.url];
            const isSold = property.status === 'Vendida';
            const isReserved = property.status === 'Reservada';

            return (
              <button
                key={property.id}
                type="button"
                onClick={() => onSelectProperty(property.id)}
                className="group flex w-full flex-col overflow-hidden rounded-2xl border border-white/8 bg-[#161618] text-left transition-all duration-200 hover:border-white/22 active:scale-[0.99]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1E1E21]">
                  {isFailed ? (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#1E1E21] px-6 text-center">
                      <Building2 className="mb-2 h-7 w-7 text-[#98989F]" />
                      <span className="text-xs font-medium text-[#C8C8CF]">
                        {property.title}
                      </span>
                    </div>
                  ) : (
                    <img
                      src={cover.url}
                      alt={cover.alt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedPhotos((prev) => ({ ...prev, [cover.url]: true }))
                      }
                      className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${
                        isSold ? 'opacity-65 grayscale-[35%]' : ''
                      }`}
                    />
                  )}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/65 to-transparent"
                  />

                  <span
                    className={`absolute left-3.5 top-3.5 rounded-md px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
                      isSold
                        ? 'bg-[#0B0B0C]/88 text-[#D4D4D8]'
                        : isReserved
                          ? 'bg-[#0B0B0C]/88 text-[#FFB340]'
                          : 'bg-[#0B0B0C]/88 text-[var(--color-accent)]'
                    }`}
                  >
                    {property.status}
                  </span>

                  <span
                    aria-hidden="true"
                    className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0B0C]/75 text-[#F5F5F7] opacity-90 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-xs font-medium text-[#98989F]">
                        {property.sector}
                      </span>
                      <span className="shrink-0 text-base font-semibold tracking-[-0.02em] tabular-nums text-[#F5F5F7]">
                        {property.price}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-[17px] font-semibold tracking-[-0.015em] text-[#F5F5F7]">
                      {property.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/6 pt-3 text-xs tabular-nums text-[#98989F]">
                    <span>{formatCompactSpecs(property.specs)}</span>
                    <span className="shrink-0 font-medium text-[#D4D4D8]">Ver 3D</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <footer className="mt-12 border-t border-white/8 pt-5 text-center text-xs text-[#6E6E77]">
          {agentConfig.agency} · {agentConfig.zone}
        </footer>
      </div>
    </div>
  );
}
