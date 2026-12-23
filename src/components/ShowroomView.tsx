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
    <div className="min-h-[100dvh] w-full bg-[#FFFFFF] text-[#111111]">
      <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-safe sm:px-6 lg:px-8 lg:pt-8">
        {/* Header limpio del agente */}
        <header className="flex flex-col gap-4 border-b border-[#E5E5EA] py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {avatarFailed || !agentConfig.avatarUrl ? (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E5E5EA] bg-[#F5F5F7] text-sm font-semibold text-[#111111]">
                {initials || 'AG'}
              </div>
            ) : (
              <img
                src={agentConfig.avatarUrl}
                alt={agentConfig.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-12 w-12 shrink-0 rounded-full border border-[#E5E5EA] object-cover object-top"
              />
            )}

            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-[#111111] sm:text-lg">
                {agentConfig.name}
              </h1>
              <p className="truncate text-xs font-medium text-[#6E6E73]">
                {agentConfig.agency} · {agentConfig.zone}
              </p>
              {agentConfig.bio && (
                <p className="mt-1 line-clamp-2 text-xs text-[#6E6E73]">{agentConfig.bio}</p>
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
                className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] text-[#111111] transition-colors hover:bg-[#F5F5F7]"
              >
                <Instagram className="h-4 w-4" />
              </a>
            )}

            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#111111] px-4 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <MessageCircle className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>WhatsApp</span>
            </a>
          </div>
        </header>

        {/* Barra de catálogo y filtro por estado */}
        <div className="flex items-center justify-between gap-4 py-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#111111] sm:text-2xl">
              Showroom
            </h2>
            <p className="mt-0.5 text-xs font-medium tabular-nums text-[#6E6E73]">
              {visibleProperties.length}{' '}
              {visibleProperties.length === 1 ? 'propiedad' : 'propiedades'} con visor 3D
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar por estado"
            className="flex shrink-0 items-center gap-1 rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'Todas'}
              onClick={() => setFilter('Todas')}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === 'Todas'
                  ? 'bg-[var(--color-accent)] text-[#FFFFFF]'
                  : 'text-[#6E6E73] hover:text-[#111111]'
              }`}
            >
              Todas ({properties.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'Disponibles'}
              onClick={() => setFilter('Disponibles')}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === 'Disponibles'
                  ? 'bg-[var(--color-accent)] text-[#FFFFFF]'
                  : 'text-[#6E6E73] hover:text-[#111111]'
              }`}
            >
              Disponibles ({availableCount})
            </button>
          </div>
        </div>

        {/* Tarjetas planas con borde arquitectónico 1px */}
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
                className="group flex w-full flex-col overflow-hidden rounded-2xl border border-[#E5E5EA] bg-[#FFFFFF] text-left transition-colors hover:border-[#111111]/35 active:scale-[0.99]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E5E5EA] bg-[#F5F5F7]">
                  {isFailed ? (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#F5F5F7] px-6 text-center">
                      <Building2 className="mb-2 h-7 w-7 text-[#6E6E73]" />
                      <span className="text-xs font-medium text-[#6E6E73]">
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

                  {/* Badge sólido plano */}
                  <span
                    className={`absolute left-3.5 top-3.5 rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold tracking-tight ${
                      isSold
                        ? 'text-[#6E6E73]'
                        : isReserved
                          ? 'text-[#B45309]'
                          : 'text-[var(--color-accent)]'
                    }`}
                  >
                    {property.status}
                  </span>

                  <span
                    aria-hidden="true"
                    className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-xs font-medium text-[#6E6E73]">
                        {property.sector}
                      </span>
                      <span className="shrink-0 text-base font-semibold tracking-tight tabular-nums text-[#111111]">
                        {property.price}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-[17px] font-semibold tracking-tight text-[#111111]">
                      {property.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#E5E5EA] pt-3 text-xs tabular-nums text-[#6E6E73]">
                    <span>{formatCompactSpecs(property.specs)}</span>
                    <span className="shrink-0 rounded-lg bg-[#111111] px-2.5 py-1 text-[11px] font-semibold text-[#FFFFFF]">
                      Ver 3D
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <footer className="mt-12 border-t border-[#E5E5EA] pt-5 text-center text-xs text-[#6E6E73]">
          {agentConfig.agency} · {agentConfig.zone}
        </footer>
      </div>
    </div>
  );
}
