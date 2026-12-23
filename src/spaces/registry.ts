import type { ComponentType } from 'react';
import { DemoSpaceViewer } from './demo-space/DemoSpaceViewer';

export type SpaceNavMode = 'ready' | 'walking';

export interface SpaceViewerProps {
  propertyTitle: string;
  navMode: SpaceNavMode;
  onStartWalking: () => void;
  onExitWalking: () => void;
  onOpenBooking: () => void;
  isSold?: boolean;
}

/**
 * Registro central de visores 3D por `spaceId`.
 *
 * Para conectar una propiedad nueva:
 * 1. Crea tu visor en `src/spaces/<mi-espacio>/MiEspacioViewer.tsx`
 *    implementando `SpaceViewerProps`.
 * 2. Impórtalo aquí y regístralo con la clave `spaceId` que usarás en
 *    `src/config/properties.config.ts`.
 */
export const SPACE_REGISTRY: Record<string, ComponentType<SpaceViewerProps>> = {
  'demo-space': DemoSpaceViewer,
};

export function resolveSpaceViewer(spaceId: string): ComponentType<SpaceViewerProps> {
  return SPACE_REGISTRY[spaceId] ?? DemoSpaceViewer;
}
