import type { PropertyItem } from '../config/properties.config';
import { resolveSpaceViewer, type SpaceNavMode } from '../spaces/registry';

export interface Property3DViewerProps {
  property: PropertyItem;
  navMode: SpaceNavMode;
  onStartWalking: () => void;
  onExitWalking: () => void;
  onOpenBooking: () => void;
}

/**
 * Monta el visor 3D registrado en `src/spaces/registry.ts` según `property.spaceId`.
 */
export function Property3DViewer({
  property,
  navMode,
  onStartWalking,
  onExitWalking,
  onOpenBooking,
}: Property3DViewerProps) {
  const SpaceViewer = resolveSpaceViewer(property.spaceId);

  return (
    <SpaceViewer
      propertyTitle={property.title}
      navMode={navMode}
      onStartWalking={onStartWalking}
      onExitWalking={onExitWalking}
      onOpenBooking={onOpenBooking}
      isSold={property.status === 'Vendida'}
    />
  );
}
