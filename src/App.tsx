import { useCallback, useEffect, useState } from 'react';
import { agentConfig } from './config/agent.config';
import { propertiesConfig } from './config/properties.config';
import { PropertyView, type MediaMode } from './components/PropertyView';
import { ShowroomView } from './components/ShowroomView';
import { BookingModal } from './components/BookingModal';

type AppRoute = 'property' | 'showroom';

function readInitialRoute(): { route: AppRoute; propertyId: string } {
  const defaultPropertyId = propertiesConfig[0]?.id ?? '';
  if (typeof window === 'undefined') {
    return { route: 'property', propertyId: defaultPropertyId };
  }

  const pathname = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const queryPropertyId = params.get('p');

  if (queryPropertyId) {
    const found = propertiesConfig.find((p) => p.id === queryPropertyId);
    if (found) return { route: 'property', propertyId: found.id };
  }

  if (pathname.endsWith('/showroom') || window.location.hash === '#/showroom') {
    return { route: 'showroom', propertyId: defaultPropertyId };
  }

  return { route: 'property', propertyId: defaultPropertyId };
}

export default function App() {
  const initial = readInitialRoute();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [selectedId, setSelectedId] = useState<string>(initial.propertyId);
  const [mediaMode, setMediaMode] = useState<MediaMode>('3d');
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  // Sincroniza el color de acento configurado en agent.config.ts
  useEffect(() => {
    if (agentConfig.accentColor) {
      document.documentElement.style.setProperty('--color-accent', agentConfig.accentColor);
    }
  }, []);

  const selectedProperty =
    propertiesConfig.find((p) => p.id === selectedId) ?? propertiesConfig[0];

  const syncUrl = useCallback((nextRoute: AppRoute, propertyId: string) => {
    try {
      const target =
        nextRoute === 'showroom'
          ? '/showroom'
          : `/?p=${encodeURIComponent(propertyId)}`;
      window.history.replaceState(null, '', target);
    } catch {
      // Ignorar si el iframe restringe history
    }
  }, []);

  const handleOpenShowroom = useCallback(() => {
    setIsBookingOpen(false);
    setRoute('showroom');
    syncUrl('showroom', selectedId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [selectedId, syncUrl]);

  const handleSelectProperty = useCallback(
    (propertyId: string) => {
      const next = propertiesConfig.find((p) => p.id === propertyId);
      if (!next) return;
      setSelectedId(next.id);
      setMediaMode('3d');
      setIsBookingOpen(false);
      setRoute('property');
      syncUrl('property', next.id);
    },
    [syncUrl]
  );

  if (!selectedProperty) return null;

  return (
    <div className="min-h-[100dvh] w-full bg-[#FFFFFF] text-[#111111]">
      {route === 'property' ? (
        <PropertyView
          property={selectedProperty}
          mediaMode={mediaMode}
          onMediaModeChange={setMediaMode}
          onOpenShowroom={handleOpenShowroom}
          onOpenBooking={() => setIsBookingOpen(true)}
        />
      ) : (
        <ShowroomView
          properties={propertiesConfig}
          onSelectProperty={handleSelectProperty}
        />
      )}

      <BookingModal
        isOpen={isBookingOpen}
        property={selectedProperty}
        onClose={() => setIsBookingOpen(false)}
      />
    </div>
  );
}
