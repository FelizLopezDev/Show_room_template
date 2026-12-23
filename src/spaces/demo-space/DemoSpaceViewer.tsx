import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Compass, MessageCircle, RotateCcw } from 'lucide-react';
import {
  createOrbitCameraEngine,
  type AerialZoneTarget,
  type OrbitCameraEngineHandle,
} from '../../engine/orbitCameraEngine';
import type { SpaceViewerProps } from '../registry';

const DEMO_ZONES: AerialZoneTarget[] = [
  { id: 'overview', label: 'General', position: [0, 0, 0] },
  { id: 'sala', label: 'Sala', position: [-2.2, 0, 1.4] },
  { id: 'cocina', label: 'Cocina', position: [2.2, 0, -1.2] },
  { id: 'terraza', label: 'Terraza', position: [2.4, 0, 1.8] },
];

/**
 * Visor 3D placeholder genérico que demuestra el motor `createOrbitCameraEngine`.
 * Reemplaza este módulo por tu maqueta 3D real en `src/spaces/<tu-espacio>/`.
 */
export function DemoSpaceViewer({
  propertyTitle,
  navMode,
  onStartWalking,
  onExitWalking,
  onOpenBooking,
  isSold = false,
}: SpaceViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OrbitCameraEngineHandle | null>(null);

  const [activeZone, setActiveZone] = useState<string>('overview');
  const [hasInteracted, setHasInteracted] = useState(false);

  const isWalking = navMode === 'walking';

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111318);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdcebff, 0x262422, 0.9);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(10, 14, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(hemi, sun);

    // Simple architectural placeholder volume (replace with your GLB / procedural scene)
    const houseGroup = new THREE.Group();
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xe8e5df, roughness: 0.45 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.7 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xd99b66, roughness: 0.5 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.25, 7.2), floorMat);
    slab.position.set(0, -0.125, 0);
    slab.receiveShadow = true;
    houseGroup.add(slab);

    const walls = [
      new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.7, 0.18), wallMat),
      new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 7.2), wallMat),
      new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 7.2), wallMat),
      new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.7, 0.18), accentMat),
    ];
    walls[0].position.set(0, 1.35, -3.51);
    walls[1].position.set(-4.71, 1.35, 0);
    walls[2].position.set(4.71, 1.35, 0);
    walls[3].position.set(-2.8, 1.35, 3.51);
    walls.forEach((w) => {
      w.castShadow = true;
      w.receiveShadow = true;
      houseGroup.add(w);
    });

    const roofGroup = new THREE.Group();
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.22, 7.8), roofMat);
    roofSlab.position.set(0, 2.81, 0);
    roofSlab.castShadow = true;
    roofGroup.add(roofSlab);
    houseGroup.add(roofGroup);

    scene.add(houseGroup);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.18,
      120
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    let frameId = 0;
    let disposed = false;

    const requestRender = () => {
      if (disposed || frameId) return;
      frameId = requestAnimationFrame((nowMs) => {
        frameId = 0;
        if (disposed) return;
        const animating = engine.update(nowMs);
        const damped = controls.update();
        renderer.render(scene, camera);
        if (animating || damped) {
          requestRender();
        }
      });
    };

    const engine = createOrbitCameraEngine({
      camera,
      controls,
      container,
      houseGroup,
      roofGroup,
      ceilingHeightM: 2.7,
      onRequestRender: requestRender,
    });
    engineRef.current = engine;

    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      engine.dispose();
      controls.dispose();
      envRT.dispose();
      floorMat.dispose();
      wallMat.dispose();
      roofMat.dispose();
      accentMat.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isWalking) {
      setActiveZone('overview');
      engineRef.current?.showFrontFacade();
    }
  }, [isWalking]);

  const handleSelectZone = useCallback((zone: AerialZoneTarget) => {
    setActiveZone(zone.id);
    if (zone.id === 'overview') {
      engineRef.current?.showOverview();
    } else {
      engineRef.current?.focusZoneAerial(zone.position);
    }
  }, []);

  const handleStartExplore = useCallback(() => {
    onStartWalking();
    setActiveZone('overview');
    engineRef.current?.showOverview();
  }, [onStartWalking]);

  const handleExitExplore = useCallback(() => {
    setActiveZone('overview');
    engineRef.current?.showFrontFacade();
    onExitWalking();
  }, [onExitWalking]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0B0C] select-none touch-none">
      <div
        ref={mountRef}
        onPointerDown={() => setHasInteracted(true)}
        className="h-full w-full cursor-grab active:cursor-grabbing touch-none"
        aria-label={`Visor 3D interactivo de ${propertyTitle}`}
      />

      {!isWalking && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0B0B0C]/90 via-[#0B0B0C]/35 to-transparent"
          />

          {!hasInteracted && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[72px] flex justify-center">
              <span className="text-[11px] font-medium tracking-wide text-[#C8C8CF]/85">
                Arrastra para rotar · Pellizca para zoom
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex items-center justify-center px-4">
            <button
              type="button"
              onClick={handleStartExplore}
              className="pointer-events-auto inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--color-accent)] px-5 text-sm font-semibold text-[#0B0B0C] shadow-xl shadow-black/45 transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <Compass className="h-4 w-4 stroke-[2.2]" />
              <span>Comenzar recorrido</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveZone('overview');
                engineRef.current?.showFrontFacade();
              }}
              title="Centrar fachada"
              aria-label="Centrar fachada"
              className="pointer-events-auto absolute right-4 flex h-[44px] w-[44px] items-center justify-center rounded-full border border-white/15 bg-[#161618]/92 text-[#C8C8CF] shadow-lg transition-colors hover:border-white/30 hover:text-white active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </>
      )}

      {isWalking && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 pt-safe">
            <button
              type="button"
              onClick={handleExitExplore}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-[#161618]/92 px-3.5 text-xs font-semibold text-[#F5F5F7] shadow-lg shadow-black/35 whitespace-nowrap shrink-0 transition-colors hover:bg-[#222226] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>

            <button
              type="button"
              onClick={onOpenBooking}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--color-accent)] px-4 text-xs font-semibold text-[#0B0B0C] shadow-lg shadow-black/35 whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <MessageCircle className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>{isSold ? 'Consultar similares' : 'Agendar cita'}</span>
            </button>
          </header>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-safe">
            <div className="pointer-events-auto mx-auto flex w-full max-w-xl items-center gap-1.5 overflow-x-auto rounded-full border border-white/12 bg-[#161618]/94 p-1.5 shadow-2xl shadow-black/60">
              {DEMO_ZONES.map((zone) => {
                const isActive = activeZone === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handleSelectZone(zone)}
                    className={`min-h-[40px] rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[var(--color-accent)] text-[#0B0B0C]'
                        : 'text-[#D4D4D8] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {zone.label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
