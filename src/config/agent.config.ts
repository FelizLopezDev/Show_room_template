import type { PropertyItem } from './properties.config';

export interface AgentConfig {
  /** Nombre completo del asesor o broker */
  name: string;
  /** Nombre de la inmobiliaria o firma */
  agency: string;
  /** Cargo o especialidad */
  role: string;
  /** Solo dígitos con código de país (ej. 18095550100) */
  whatsappNumber: string;
  /** Ruta local en public/ o URL de foto de perfil (vacío muestra iniciales) */
  avatarUrl: string;
  /** Descripción breve opcional del asesor */
  bio: string;
  /** Usuario de Instagram sin @ (opcional, ej. miinmobiliaria) */
  instagram: string;
  /** Ciudad o zona principal de operación */
  zone: string;
  /** Color de acento principal en formato hexadecimal */
  accentColor: string;
}

/**
 * Configura aquí la identidad del agente inmobiliario.
 */
export const agentConfig: AgentConfig = {
  name: 'Nombre del Asesor',
  agency: 'Tu Inmobiliaria',
  role: 'Asesor Inmobiliario',
  whatsappNumber: '',
  avatarUrl: '',
  bio: 'Especialista en propiedades residenciales con recorridos interactivos en 3D.',
  instagram: '',
  zone: 'Ciudad · Zona Principal',
  accentColor: '#FF5A1F',
};

export interface BookingSummaryPayload {
  property: PropertyItem;
  financing: string;
  timeline: string;
  clientName: string;
}

export function buildBookingMessage({
  property,
  financing,
  timeline,
  clientName,
}: BookingSummaryPayload): string {
  const firstName = agentConfig.name.trim().split(' ')[0] || 'hola';
  const actionLine =
    property.status === 'Vendida'
      ? `Hola ${firstName}, vi esta propiedad vendida en tu Showroom 3D y me interesan opciones similares:`
      : `Hola ${firstName}, quiero agendar una cita desde tu Showroom 3D:`;

  return [
    actionLine,
    '',
    `Propiedad: ${property.title} (${property.sector})`,
    `Precio: ${property.price}`,
    `Estado: ${property.status}`,
    '',
    `• Nombre: ${clientName.trim()}`,
    `• Forma de compra: ${financing}`,
    `• Horizonte: ${timeline}`,
  ].join('\n');
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const cleanNumber = whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}
