import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, MessageCircle, X } from 'lucide-react';
import {
  agentConfig,
  buildBookingMessage,
  buildWhatsAppUrl,
} from '../config/agent.config';
import type { PropertyItem } from '../config/properties.config';

interface BookingModalProps {
  isOpen: boolean;
  property: PropertyItem;
  onClose: () => void;
}

const FINANCING_OPTIONS = [
  'Financiamiento bancario',
  'Fondos propios',
  'Aún evaluando',
] as const;

const TIMELINE_OPTIONS = [
  'Este mes',
  'En 1–3 meses',
  'Solo explorando',
] as const;

export function BookingModal({ isOpen, property, onClose }: BookingModalProps) {
  const [financing, setFinancing] = useState<string>(FINANCING_OPTIONS[0]);
  const [timeline, setTimeline] = useState<string>(TIMELINE_OPTIONS[1]);
  const [clientName, setClientName] = useState('');
  const [nameError, setNameError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSubmitted(false);
    setNameError('');
    setCopied(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const message = buildBookingMessage({
    property,
    financing,
    timeline,
    clientName: clientName.trim() || 'Interesado',
  });
  const whatsappUrl = buildWhatsAppUrl(agentConfig.whatsappNumber, message);
  const canConfirm = clientName.trim().length >= 2;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) {
      setNameError('Escribe tu nombre para preparar el mensaje.');
      return;
    }
    setNameError('');
    setSubmitted(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Silencio si el entorno restringe clipboard
    }
  };

  const isSold = property.status === 'Vendida';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <button
        type="button"
        aria-label="Cerrar ventana"
        onClick={onClose}
        className="absolute inset-0 bg-[#111111]/45 transition-opacity"
      />

      <div className="relative z-10 w-full max-w-md rounded-t-2xl border border-[#E5E5EA] bg-[#FFFFFF] sm:rounded-2xl">
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#E5E5EA]" />
        </div>

        <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-4 sm:pt-5">
          <div className="min-w-0">
            <h2
              id="booking-modal-title"
              className="text-lg font-semibold tracking-tight text-[#111111]"
            >
              {isSold ? 'Consultar similares' : 'Agendar cita'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#6E6E73]">
              {property.title} ·{' '}
              <span className="font-semibold tabular-nums text-[#111111]">{property.price}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] text-[#111111] transition-colors hover:bg-[#E5E5EA]/70"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-t border-[#E5E5EA]" />

        {!submitted ? (
          <form onSubmit={handleConfirm} className="space-y-5 px-5 py-5 pb-safe sm:pb-6">
            <div>
              <label className="mb-2.5 flex items-baseline gap-2 text-sm font-semibold text-[#111111]">
                <span className="font-mono text-xs text-[var(--color-accent)]">01</span>
                ¿Cómo planeas comprar?
              </label>
              <div className="grid grid-cols-1 gap-2">
                {FINANCING_OPTIONS.map((option) => {
                  const selected = financing === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setFinancing(option)}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 text-left text-sm font-medium transition-colors ${
                        selected
                          ? 'border-[var(--color-accent)] bg-[#F5F5F7] text-[#111111]'
                          : 'border-[#E5E5EA] bg-[#FFFFFF] text-[#6E6E73] hover:border-[#111111]/30 hover:text-[#111111]'
                      }`}
                    >
                      <span>{option}</span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[#FFFFFF]'
                            : 'border-[#E5E5EA] bg-[#FFFFFF]'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-2.5 flex items-baseline gap-2 text-sm font-semibold text-[#111111]">
                <span className="font-mono text-xs text-[var(--color-accent)]">02</span>
                ¿Cuándo te gustaría mudarte o comprar?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {TIMELINE_OPTIONS.map((option) => {
                  const selected = timeline === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTimeline(option)}
                      className={`flex min-h-[44px] items-center justify-center rounded-xl border px-2 text-center text-xs font-medium leading-tight transition-colors ${
                        selected
                          ? 'border-[var(--color-accent)] bg-[#F5F5F7] font-semibold text-[#111111]'
                          : 'border-[#E5E5EA] bg-[#FFFFFF] text-[#6E6E73] hover:border-[#111111]/30 hover:text-[#111111]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-client-name"
                className="mb-2 flex items-baseline gap-2 text-sm font-semibold text-[#111111]"
              >
                <span className="font-mono text-xs text-[var(--color-accent)]">03</span>
                Tu nombre
              </label>
              <input
                id="booking-client-name"
                type="text"
                autoComplete="name"
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value);
                  if (nameError) setNameError('');
                }}
                placeholder="Ej. Laura Fernández"
                className="min-h-[46px] w-full rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-3.5 text-sm text-[#111111] placeholder:text-[#6E6E73]/70 transition-colors focus:border-[var(--color-accent)] focus:outline-none"
              />
              {nameError && (
                <p className="mt-1.5 text-xs font-medium text-[var(--color-accent)]">
                  {nameError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 active:scale-[0.99]"
            >
              <MessageCircle className="h-4 w-4" />
              Preparar mensaje de WhatsApp
            </button>
          </form>
        ) : (
          <div className="space-y-4 px-5 py-5 pb-safe sm:pb-6">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#111111]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-accent)] text-[#FFFFFF]">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              Resumen listo para enviar a {agentConfig.name}
            </div>

            <pre className="whitespace-pre-wrap rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] p-3.5 font-sans text-xs leading-relaxed text-[#111111]">
              {message}
            </pre>

            <div className="flex flex-col gap-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 active:scale-[0.99]"
              >
                Abrir WhatsApp
                <ArrowUpRight className="h-4 w-4" />
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F7]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar texto
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F7]"
                >
                  Editar respuestas
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
