export type PropertyStatus = 'Disponible' | 'Reservada' | 'Vendida';

export interface PropertySpecs {
  beds: number;
  baths: number;
  parking: number;
  sqm: number;
}

export interface PropertyPhoto {
  url: string;
  caption: string;
  alt: string;
}

export interface PropertyItem {
  id: string;
  title: string;
  sector: string;
  city: string;
  price: string;
  priceValue: number;
  status: PropertyStatus;
  specs: PropertySpecs;
  /** Identificador registrado en src/spaces/registry.ts */
  spaceId: string;
  /** Galería fotográfica real (coloca tus imágenes en public/spaces/<spaceId>/) */
  photos: PropertyPhoto[];
  summary: string;
  yearBuilt: string;
}

/**
 * Catálogo de propiedades del Showroom.
 * Agrega aquí cada propiedad y conéctala mediante `spaceId` en `src/spaces/registry.ts`.
 */
export const propertiesConfig: PropertyItem[] = [
  {
    id: 'propiedad-ejemplo-01',
    title: 'Residencia Modelo 01',
    sector: 'Sector Residencial',
    city: 'Ciudad',
    price: 'USD $350,000',
    priceValue: 350000,
    status: 'Disponible',
    specs: {
      beds: 3,
      baths: 2.5,
      parking: 2,
      sqm: 220,
    },
    spaceId: 'demo-space',
    photos: [
      {
        url: '',
        caption: 'Agrega fotos reales en public/spaces/demo-space/',
        alt: 'Fotografía de ejemplo de Residencia Modelo 01',
      },
    ],
    summary: 'Propiedad de ejemplo lista para reemplazar por tu maqueta 3D y fotos reales.',
    yearBuilt: 'Entrega inmediata',
  },
];

export function formatCompactSpecs(specs: PropertySpecs): string {
  const bathsLabel = specs.baths === 1 ? 'Baño' : 'Baños';
  return `${specs.beds} Hab · ${specs.baths} ${bathsLabel} · ${specs.sqm} m²`;
}

export function formatFullSpecs(specs: PropertySpecs): string {
  const bathsLabel = specs.baths === 1 ? 'Baño' : 'Baños';
  return `${specs.beds} Hab · ${specs.baths} ${bathsLabel} · ${specs.parking} Parq. · ${specs.sqm} m²`;
}
