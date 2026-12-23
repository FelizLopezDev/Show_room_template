# Showroom Inmobiliario 3D — Guía rápida de configuración

Sigue estos **3 pasos** para adaptar este template a un nuevo cliente o agente inmobiliario:

## Paso 1: Configura el perfil del agente
Edita [`src/config/agent.config.ts`](src/config/agent.config.ts) con los datos reales del cliente:
- `name`, `agency`, `role` y `zone`
- `whatsappNumber` (solo dígitos con código de país, ej. `18095550199`)
- `avatarUrl` (coloca la foto en `public/agent/` o usa una URL pública)
- `bio`, `instagram` y `accentColor` (ej. `#FF5A1F`)

## Paso 2: Añade los espacios 3D y propiedades
1. Crea una carpeta por propiedad dentro de `src/spaces/<mi-espacio>/` (por ejemplo `src/spaces/torre-norte/`).
   - Puedes reutilizar el motor genérico de cámara orbital centrada y vistas aéreas en `src/engine/orbitCameraEngine.ts` (y el motor peatonal en `src/engine/useStepNavigator.ts` + `routeEngine.ts` si la maqueta requiere recorrido paso a paso).
2. Registra el nuevo componente en [`src/spaces/registry.ts`](src/spaces/registry.ts) bajo un `spaceId` único.
3. Agrega la propiedad (con sus fotos reales en `public/spaces/<mi-espacio>/` y el mismo `spaceId`) en [`src/config/properties.config.ts`](src/config/properties.config.ts).

## Paso 3: Verifica y despliega
```bash
npm install
npm run lint
npm run build
```
Despliega directamente en **Vercel** (el archivo `vercel.json` ya incluye el rewrite SPA listo para producción).
