"use client";

import { Suspense, useRef, useMemo, useEffect, useState, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, Stars, Html } from "@react-three/drei";
import * as THREE from "three";
import type { ScoredSeat, HallGeometry, SeatBlock } from "@/lib/types";
import { scoreToColour } from "@/lib/scoring";
import { buildHallFromSeats, estimateHall, detectAisleColumns } from "@/lib/hallEstimator";

// ── Camera controller ────────────────────────────────────────────────────────

function CameraController({
  targetPosition,
  targetLookAt,
  orbitRef,
}: {
  targetPosition: THREE.Vector3 | null;
  targetLookAt: THREE.Vector3 | null;
  orbitRef: React.RefObject<any>;
}) {
  const { camera } = useThree();
  const lerpRef = useRef(0);

  useEffect(() => {
    if (targetPosition) lerpRef.current = 0;
  }, [targetPosition]);

  useFrame((_, delta) => {
    if (!targetPosition || !targetLookAt) return;
    lerpRef.current = Math.min(lerpRef.current + delta * 1.2, 1);
    const t = 1 - Math.pow(1 - lerpRef.current, 4); // ease-out quart

    camera.position.lerp(targetPosition, t * 0.08);
    if (orbitRef.current) {
      orbitRef.current.target.lerp(targetLookAt, t * 0.08);
      orbitRef.current.update();
    }
  });

  return null;
}

// ── Animated movie screen ────────────────────────────────────────────────────

function MovieScreen({ width, height }: { width: number; height: number }) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);

  const { tex, canvas, ctx } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const tex = new THREE.CanvasTexture(canvas);
    return { tex, canvas, ctx };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Animated dark-cinema background
    const hue = (t * 5) % 360;
    ctx.fillStyle = `hsl(${220 + Math.sin(t * 0.3) * 20},70%,8%)`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Fake scene shapes
    const cx = 256 + 60 * Math.sin(t * 0.4);
    const cy = 128 + 20 * Math.cos(t * 0.3);

    // Glow circle
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, 100);
    grd.addColorStop(0, `hsla(${200 + Math.sin(t) * 40},80%,60%,0.3)`);
    grd.addColorStop(1, "transparent");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, 100, 0, Math.PI * 2);
    ctx.fill();

    // Scan lines
    for (let y = 0; y < canvas.height; y += 3) {
      ctx.fillStyle = `rgba(0,0,0,${0.08 + 0.04 * Math.sin(y * 0.5 + t * 10)})`;
      ctx.fillRect(0, y, canvas.width, 1);
    }

    tex.needsUpdate = true;
    if (matRef.current) {
      matRef.current.emissiveIntensity = 0.5 + 0.15 * Math.sin(t * 1.5);
    }
  });

  return (
    <mesh position={[0, height / 2 + 0.3, 0.06]} ref={meshRef}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        ref={matRef}
        map={tex}
        emissive={new THREE.Color(0x1a3a7a)}
        emissiveIntensity={0.5}
        roughness={1}
        metalness={0}
      />
    </mesh>
  );
}

// ── Individual 3-D seat ──────────────────────────────────────────────────────

function Seat3D({
  position,
  colour,
  isSelected,
  isBest,
  isSold,
  onClick,
}: {
  position: [number, number, number];
  colour: string;
  isSelected: boolean;
  isBest: boolean;
  isSold: boolean;
  onClick: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const [hovered, setHovered] = useState(false);

  useFrame(() => {
    if (!groupRef.current) return;
    const target = isSelected ? 1.25 : hovered ? 1.1 : 1;
    groupRef.current.scale.lerp(new THREE.Vector3(target, target, target), 0.14);
  });

  const col = isSelected ? "#6366f1" : isBest ? "#a5b4fc" : isSold ? "#1f2937" : colour;
  const emissive = isSelected ? "#4338ca" : isBest ? "#4f46e5" : "#000000";

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => { e.stopPropagation(); if (!isSold) onClick(); }}
      onPointerOver={(e) => { e.stopPropagation(); if (!isSold) { setHovered(true); document.body.style.cursor = "pointer"; } }}
      onPointerOut={() => { setHovered(false); document.body.style.cursor = "default"; }}
    >
      {/* Seat cushion */}
      <mesh position={[0, 0, 0]} castShadow>
        <boxGeometry args={[0.44, 0.07, 0.44]} />
        <meshStandardMaterial
          color={col}
          emissive={emissive}
          emissiveIntensity={isSelected ? 0.4 : 0}
          roughness={0.75}
          metalness={0.05}
          opacity={isSold ? 0.35 : 1}
          transparent={isSold}
        />
      </mesh>
      {/* Seat back */}
      <mesh position={[0, 0.26, -0.19]} castShadow>
        <boxGeometry args={[0.44, 0.44, 0.07]} />
        <meshStandardMaterial
          color={isSelected ? "#4338ca" : isSold ? "#111827" : col}
          roughness={0.8}
          opacity={isSold ? 0.35 : 1}
          transparent={isSold}
        />
      </mesh>
      {/* Legs */}
      {[[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, -0.11, lz]} castShadow>
          <boxGeometry args={[0.04, 0.15, 0.04]} />
          <meshStandardMaterial color="#111827" roughness={1} />
        </mesh>
      ))}
      {/* Selection glow ring */}
      {isSelected && (
        <mesh position={[0, 0.01, 0]}>
          <ringGeometry args={[0.26, 0.3, 32]} />
          <meshBasicMaterial color="#818cf8" side={THREE.DoubleSide} transparent opacity={0.6} />
        </mesh>
      )}
    </group>
  );
}

// ── Aisle floor light strip ──────────────────────────────────────────────────

function AisleLight({ x, startZ, endZ }: { x: number; startZ: number; endZ: number }) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const len = Math.abs(endZ - startZ);
  const midZ = (startZ + endZ) / 2;

  useFrame(({ clock }) => {
    if (meshRef.current) {
      (meshRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.8 + 0.2 * Math.sin(clock.getElapsedTime() * 2.5);
    }
  });

  return (
    <group position={[x, 0.02, midZ]}>
      <mesh ref={meshRef}>
        <boxGeometry args={[0.07, 0.03, len]} />
        <meshStandardMaterial
          color="#f59e0b"
          emissive="#f59e0b"
          emissiveIntensity={1}
        />
      </mesh>
      <pointLight color="#f59e0b" intensity={0.5} distance={4} decay={2} position={[0, 0.1, 0]} />
    </group>
  );
}

// ── Raked floor mesh ─────────────────────────────────────────────────────────

function RakedFloor({
  rows, rowPitch, rakeRad, totalWidth, firstRowZ,
}: {
  rows: number; rowPitch: number; rakeRad: number; totalWidth: number; firstRowZ: number;
}) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts: number[] = [];
    const idxs: number[] = [];
    for (let r = 0; r <= rows; r++) {
      const z = firstRowZ + r * rowPitch * Math.cos(rakeRad);
      const y = r * rowPitch * Math.sin(rakeRad);
      verts.push(-totalWidth / 2, y, z, totalWidth / 2, y, z);
    }
    for (let r = 0; r < rows; r++) {
      const b = r * 2;
      idxs.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idxs);
    g.computeVertexNormals();
    return g;
  }, [rows, rowPitch, rakeRad, totalWidth, firstRowZ]);

  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial color="#0f0f1a" roughness={0.95} metalness={0.05} />
    </mesh>
  );
}

// ── Full scene ───────────────────────────────────────────────────────────────

function Scene({
  scoredSeats,
  selectedSeats,
  bestBlockSeats,
  geometry,
  positions,
  onSeatClick,
  cameraTarget,
  orbitRef,
}: {
  scoredSeats: ScoredSeat[];
  selectedSeats: ScoredSeat[];
  bestBlockSeats: Set<string>;
  geometry: HallGeometry;
  positions: Map<string, { x: number; y: number; z: number }>;
  onSeatClick: (seat: ScoredSeat) => void;
  cameraTarget: { position: THREE.Vector3; lookAt: THREE.Vector3 } | null;
  orbitRef: React.RefObject<any>;
}) {
  const selectedSet = useMemo(
    () => new Set(selectedSeats.map((s) => `${s.row},${s.col}`)),
    [selectedSeats]
  );

  const {
    screenWidth, screenHeight, firstRowDistance,
    rowPitch, rakeAngleDeg, rows, cols, seatWidth,
  } = geometry;

  const rakeRad = (rakeAngleDeg * Math.PI) / 180;
  const totalWidth = cols * seatWidth * 1.3;
  const lastRowZ = firstRowDistance + rows * rowPitch * Math.cos(rakeRad);
  const hallHeight = 12;

  // Aisle X positions for lights
  const aisleXPositions = useMemo(() => {
    const xs: number[] = [];
    for (const col of geometry.aisleColsAfter) {
      const pos = positions.get(`0,${col}`);
      if (pos) xs.push(pos.x + seatWidth / 2);
    }
    return xs;
  }, [geometry.aisleColsAfter, positions, seatWidth]);

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 6, lastRowZ + 6]} fov={58} near={0.1} far={600} />
      <CameraController targetPosition={cameraTarget?.position ?? null} targetLookAt={cameraTarget?.lookAt ?? null} orbitRef={orbitRef} />
      <OrbitControls
        ref={orbitRef}
        target={[0, 2, lastRowZ / 2]}
        maxPolarAngle={Math.PI * 0.88}
        minDistance={1}
        maxDistance={lastRowZ * 2.5}
        enableDamping
        dampingFactor={0.08}
      />

      {/* Lighting */}
      <ambientLight intensity={0.12} color="#1a1a3e" />
      <spotLight position={[0, hallHeight - 1, lastRowZ / 3]} angle={0.55} penumbra={0.5} intensity={2} castShadow color="#ffffff" />
      <pointLight position={[-totalWidth / 2 + 1, hallHeight / 2, lastRowZ / 2]} intensity={0.4} color="#1e3a5f" />
      <pointLight position={[totalWidth / 2 - 1, hallHeight / 2, lastRowZ / 2]} intensity={0.4} color="#1e3a5f" />
      <pointLight position={[0, 8, 1]} intensity={1.2} color="#6366f1" distance={screenWidth * 2} decay={2} />

      {/* Stars */}
      <Stars radius={300} depth={60} count={4000} factor={4} fade />

      {/* Screen wall */}
      <mesh position={[0, screenHeight / 2 + 1, -0.6]} receiveShadow>
        <boxGeometry args={[screenWidth + 3, screenHeight + 4, 0.4]} />
        <meshStandardMaterial color="#080812" roughness={1} />
      </mesh>

      {/* Screen surface */}
      <MovieScreen width={screenWidth} height={screenHeight} />

      {/* Screen frame */}
      <mesh position={[0, screenHeight / 2 + 0.3, 0.07]}>
        <boxGeometry args={[screenWidth + 0.4, screenHeight + 0.4, 0.06]} />
        <meshStandardMaterial color="#1f1f2e" roughness={0.9} metalness={0.6} />
      </mesh>

      {/* Raked floor */}
      <RakedFloor
        rows={rows}
        rowPitch={rowPitch}
        rakeRad={rakeRad}
        totalWidth={totalWidth + 2}
        firstRowZ={firstRowDistance}
      />

      {/* Walls */}
      {[[-totalWidth / 2 - 0.3, 0], [totalWidth / 2 + 0.3, 0]].map(([wx], i) => (
        <mesh key={i} position={[wx, hallHeight / 2, (firstRowDistance + lastRowZ) / 2]}>
          <boxGeometry args={[0.35, hallHeight, lastRowZ - firstRowDistance + 4]} />
          <meshStandardMaterial color="#05050f" roughness={1} />
        </mesh>
      ))}

      {/* Back wall */}
      <mesh position={[0, hallHeight / 2, lastRowZ + 1]}>
        <boxGeometry args={[totalWidth + 1, hallHeight, 0.35]} />
        <meshStandardMaterial color="#05050f" roughness={1} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[0, hallHeight, (firstRowDistance + lastRowZ) / 2]}>
        <boxGeometry args={[totalWidth + 1, 0.35, lastRowZ - firstRowDistance + 4]} />
        <meshStandardMaterial color="#030308" roughness={1} />
      </mesh>

      {/* Ceiling recessed lights */}
      {Array.from({ length: 4 }, (_, i) => {
        const lz = firstRowDistance + (i + 0.5) * ((lastRowZ - firstRowDistance) / 4);
        return (
          <group key={i}>
            <pointLight position={[-totalWidth / 3, hallHeight - 0.5, lz]} intensity={0.2} color="#c7d2fe" distance={8} />
            <pointLight position={[totalWidth / 3, hallHeight - 0.5, lz]} intensity={0.2} color="#c7d2fe" distance={8} />
          </group>
        );
      })}

      {/* Aisle lights */}
      {aisleXPositions.map((ax, i) => (
        <AisleLight key={i} x={ax} startZ={firstRowDistance} endZ={lastRowZ} />
      ))}

      {/* All seats */}
      {scoredSeats.map((seat) => {
        if (seat.status === "AISLE") return null;
        const pos = positions.get(`${seat.row},${seat.col}`);
        if (!pos) return null;
        const key = `${seat.row},${seat.col}`;
        return (
          <Seat3D
            key={key}
            position={[pos.x, pos.y - 0.07, pos.z]}
            colour={scoreToColour(seat.score)}
            isSelected={selectedSet.has(key)}
            isBest={bestBlockSeats.has(key)}
            isSold={seat.status === "SOLD"}
            onClick={() => onSeatClick(seat)}
          />
        );
      })}
    </>
  );
}

// ── Public component ─────────────────────────────────────────────────────────

interface Auditorium3DProps {
  scoredSeats: ScoredSeat[];
  selectedSeats: ScoredSeat[];
  bestBlocks: SeatBlock[];
  rows: number;
  cols: number;
  isImax: boolean;
  onSeatClick: (seat: ScoredSeat) => void;
  focusSeat: ScoredSeat | null;
}

export function Auditorium3D({
  scoredSeats, selectedSeats, bestBlocks,
  rows, cols, isImax, onSeatClick, focusSeat,
}: Auditorium3DProps) {
  const orbitRef = useRef<any>(null);
  const [cameraTarget, setCameraTarget] = useState<{ position: THREE.Vector3; lookAt: THREE.Vector3 } | null>(null);

  const { geometry, positions } = useMemo(() => {
    return buildHallFromSeats(scoredSeats, rows, cols, isImax);
  }, [scoredSeats, rows, cols, isImax]);

  const bestBlockSeats = useMemo(() => {
    if (!bestBlocks.length) return new Set<string>();
    return new Set(bestBlocks[0].seats.map((s) => `${s.row},${s.col}`));
  }, [bestBlocks]);

  // Animate camera to focused seat
  useEffect(() => {
    if (!focusSeat) return;
    const pos = positions.get(`${focusSeat.row},${focusSeat.col}`);
    if (!pos) return;
    setCameraTarget({
      position: new THREE.Vector3(pos.x, pos.y + 0.4, pos.z + 0.8),
      lookAt: new THREE.Vector3(0, geometry.screenHeight / 2, 0),
    });
  }, [focusSeat, positions, geometry.screenHeight]);

  const resetCamera = useCallback(() => setCameraTarget(null), []);

  return (
    <div className="relative w-full h-full bg-gray-950 rounded-xl overflow-hidden border border-gray-800">
      {/* Overlay hints */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 pointer-events-none">
        <span className="text-gray-500 text-[11px] bg-black/60 backdrop-blur-sm px-2.5 py-1.5 rounded-lg border border-gray-800">
          🖱 Drag to orbit · Scroll to zoom · Click seat for POV
        </span>
        {isImax && (
          <span className="text-indigo-300 text-[11px] bg-indigo-950/80 px-2.5 py-1.5 rounded-lg border border-indigo-800/50 font-semibold">
            ◉ IMAX · 22° Rake · {cols}×{rows}
          </span>
        )}
      </div>

      {/* Colour legend */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-col gap-1 pointer-events-none">
        {[
          ["#22c55e", "Excellent (85+)"],
          ["#eab308", "Good (55–84)"],
          ["#ef4444", "Poor (<55)"],
          ["#6366f1", "Selected"],
        ].map(([c, l]) => (
          <div key={l} className="flex items-center gap-1.5 bg-black/50 px-2 py-0.5 rounded">
            <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: c }} />
            <span className="text-gray-400 text-[10px]">{l}</span>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button
          onClick={resetCamera}
          className="bg-gray-800/90 backdrop-blur-sm border border-gray-700 text-gray-300 text-xs px-3 py-1.5 rounded-lg hover:bg-gray-700 transition-colors"
        >
          ⟳ Reset View
        </button>
        {bestBlocks[0] && (
          <button
            onClick={() => {
              const mid = bestBlocks[0].seats[Math.floor(bestBlocks[0].seats.length / 2)];
              const pos = positions.get(`${mid.row},${mid.col}`);
              if (pos) {
                setCameraTarget({
                  position: new THREE.Vector3(pos.x, pos.y + 0.4, pos.z + 0.8),
                  lookAt: new THREE.Vector3(0, geometry.screenHeight / 2, 0),
                });
              }
            }}
            className="bg-indigo-800/80 backdrop-blur-sm border border-indigo-700 text-indigo-200 text-xs px-3 py-1.5 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            ★ Best Seat POV
          </button>
        )}
      </div>

      <Canvas
        shadows
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        style={{ background: "linear-gradient(to bottom, #030308, #05051a)" }}
        onCreated={({ gl }) => { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; }}
      >
        <Suspense fallback={null}>
          <Scene
            scoredSeats={scoredSeats}
            selectedSeats={selectedSeats}
            bestBlockSeats={bestBlockSeats}
            geometry={geometry}
            positions={positions}
            onSeatClick={onSeatClick}
            cameraTarget={cameraTarget}
            orbitRef={orbitRef}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
