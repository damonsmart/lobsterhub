"use client";

import { useRef, useMemo, useState, useCallback } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Html, Billboard, Float, Sparkles, MeshWobbleMaterial, MeshDistortMaterial } from "@react-three/drei";
import { EffectComposer, Bloom, DepthOfField, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { LobbyEntity, Room } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";

/* ─────────── Fish path data (8 fish, vibrant) ─────────── */
const FISH_PATHS: Array<{
  startX: number;
  startY: number;
  startZ: number;
  radius: number;
  speed: number;
  yAmp: number;
  color: string;
}> = [
  { startX: -12, startY: 1, startZ: -8, radius: 8, speed: 0.3, yAmp: 0.5, color: "#ff6644" },
  { startX: 10, startY: -1, startZ: -6, radius: 6, speed: 0.2, yAmp: 0.3, color: "#44aaff" },
  { startX: -5, startY: 2, startZ: -4, radius: 10, speed: 0.15, yAmp: 0.4, color: "#66ffaa" },
  { startX: 8, startY: 0, startZ: -10, radius: 7, speed: 0.25, yAmp: 0.3, color: "#ff88cc" },
  { startX: -14, startY: 0.5, startZ: -2, radius: 9, speed: 0.18, yAmp: 0.35, color: "#ffaa44" },
  { startX: 13, startY: 1.5, startZ: -7, radius: 5, speed: 0.28, yAmp: 0.45, color: "#44ffdd" },
  { startX: -3, startY: -0.5, startZ: -12, radius: 11, speed: 0.12, yAmp: 0.25, color: "#aa88ff" },
  { startX: 6, startY: 2.5, startZ: -3, radius: 7, speed: 0.22, yAmp: 0.5, color: "#ffdd44" },
];

/* ─────────── Light ray data (8 god rays) ─────────── */
const LIGHT_RAY_DATA: Array<{
  x: number;
  z: number;
  width: number;
  height: number;
  opacity: number;
  rotZ: number;
}> = [
  { x: -12, z: -5, width: 2.5, height: 22, opacity: 0.07, rotZ: -0.1 },
  { x: -6, z: -3, width: 3.0, height: 20, opacity: 0.08, rotZ: 0.05 },
  { x: -1, z: -7, width: 2.0, height: 18, opacity: 0.06, rotZ: -0.03 },
  { x: 3, z: -4, width: 3.5, height: 24, opacity: 0.09, rotZ: 0.07 },
  { x: 8, z: -6, width: 2.8, height: 20, opacity: 0.07, rotZ: -0.06 },
  { x: 12, z: -3, width: 2.2, height: 19, opacity: 0.065, rotZ: 0.04 },
  { x: -9, z: -9, width: 4.0, height: 22, opacity: 0.1, rotZ: -0.08 },
  { x: 15, z: -8, width: 2.5, height: 17, opacity: 0.06, rotZ: 0.06 },
];

/* ─────────── Coral cluster definitions ─────────── */
const CORAL_CLUSTERS: Array<{
  pos: [number, number, number];
  shapes: Array<{
    type: "cone" | "sphere" | "cylinder";
    offset: [number, number, number];
    args: [number, number, number] | [number, number, number, number];
    color: string;
    emissive: string;
    emissiveIntensity: number;
    scale?: [number, number, number];
    distort?: boolean;
  }>;
}> = [
  {
    pos: [-13, -4.8, -5],
    shapes: [
      { type: "cone", offset: [0, 0.6, 0], args: [0.15, 0, 1.2, 8], color: "#ff4466", emissive: "#ff2244", emissiveIntensity: 0.3 },
      { type: "cone", offset: [0.3, 0.5, 0.1], args: [0.1, 0, 0.9, 6], color: "#ff6688", emissive: "#ff4466", emissiveIntensity: 0.2 },
      { type: "cone", offset: [-0.2, 0.4, -0.1], args: [0.12, 0, 0.7, 7], color: "#ff8899", emissive: "#ff6677", emissiveIntensity: 0.15 },
    ],
  },
  {
    pos: [-8, -4.9, -3],
    shapes: [
      { type: "sphere", offset: [0, 0.3, 0], args: [0.5, 12, 10, 12], color: "#44bb88", emissive: "#22aa66", emissiveIntensity: 0.2, scale: [1, 0.6, 1] },
      { type: "sphere", offset: [0.5, 0.25, 0.2], args: [0.35, 10, 8, 10], color: "#66cc99", emissive: "#44aa77", emissiveIntensity: 0.15, scale: [1, 0.5, 1] },
    ],
  },
  {
    pos: [-4, -4.7, -7],
    shapes: [
      { type: "cylinder", offset: [0, 0.5, 0], args: [0.06, 0.06, 1.0, 6], color: "#ffaa33", emissive: "#ff8811", emissiveIntensity: 0.3 },
      { type: "cylinder", offset: [0.2, 0.4, 0.1], args: [0.05, 0.05, 0.8, 6], color: "#ffbb55", emissive: "#ff9922", emissiveIntensity: 0.25 },
      { type: "cylinder", offset: [-0.15, 0.35, -0.05], args: [0.07, 0.07, 0.7, 6], color: "#ff9944", emissive: "#ff7711", emissiveIntensity: 0.2 },
    ],
  },
  {
    pos: [0, -4.8, -4],
    shapes: [
      { type: "sphere", offset: [0, 0.4, 0], args: [0.6, 14, 12, 14], color: "#bb55cc", emissive: "#9933aa", emissiveIntensity: 0.25, scale: [1, 0.55, 1], distort: true },
    ],
  },
  {
    pos: [5, -4.7, -6],
    shapes: [
      { type: "cone", offset: [0, 0.8, 0], args: [0.2, 0, 1.5, 8], color: "#ff5533", emissive: "#ee3311", emissiveIntensity: 0.35 },
      { type: "cone", offset: [0.35, 0.6, 0.15], args: [0.12, 0, 1.1, 7], color: "#ff7755", emissive: "#ee5533", emissiveIntensity: 0.2 },
      { type: "cone", offset: [-0.25, 0.5, -0.1], args: [0.15, 0, 0.9, 6], color: "#ff9977", emissive: "#ff7755", emissiveIntensity: 0.15 },
      { type: "sphere", offset: [0.1, 0.15, 0.3], args: [0.25, 8, 6, 8], color: "#44cc88", emissive: "#22aa66", emissiveIntensity: 0.2, scale: [1, 0.5, 1] },
    ],
  },
  {
    pos: [9, -4.8, -3],
    shapes: [
      { type: "cylinder", offset: [0, 0.6, 0], args: [0.08, 0.08, 1.2, 6], color: "#ffcc22", emissive: "#eeaa00", emissiveIntensity: 0.4 },
      { type: "cylinder", offset: [0.18, 0.5, 0.08], args: [0.06, 0.06, 1.0, 6], color: "#ffdd44", emissive: "#eecc11", emissiveIntensity: 0.3 },
      { type: "cylinder", offset: [-0.12, 0.4, 0.12], args: [0.05, 0.05, 0.7, 6], color: "#ffee66", emissive: "#eedd22", emissiveIntensity: 0.2 },
    ],
  },
  {
    pos: [13, -4.7, -5],
    shapes: [
      { type: "cone", offset: [0, 0.7, 0], args: [0.18, 0, 1.3, 8], color: "#ff6688", emissive: "#ff4466", emissiveIntensity: 0.3 },
      { type: "cone", offset: [-0.3, 0.55, 0.1], args: [0.14, 0, 1.0, 7], color: "#ff88aa", emissive: "#ff6688", emissiveIntensity: 0.2 },
    ],
  },
  {
    pos: [-10, -4.8, 2],
    shapes: [
      { type: "sphere", offset: [0, 0.35, 0], args: [0.45, 12, 10, 12], color: "#55aa88", emissive: "#339966", emissiveIntensity: 0.2, scale: [1.2, 0.5, 1.2], distort: true },
      { type: "cone", offset: [0.4, 0.5, 0], args: [0.1, 0, 0.8, 6], color: "#ff7766", emissive: "#ee5544", emissiveIntensity: 0.2 },
    ],
  },
  {
    pos: [7, -4.8, 1],
    shapes: [
      { type: "cylinder", offset: [0, 0.5, 0], args: [0.07, 0.07, 1.0, 6], color: "#ffbb44", emissive: "#ee9922", emissiveIntensity: 0.35 },
      { type: "cylinder", offset: [0.15, 0.35, 0.1], args: [0.05, 0.05, 0.7, 6], color: "#ffcc66", emissive: "#eeaa33", emissiveIntensity: 0.25 },
    ],
  },
  {
    pos: [-2, -4.7, -8],
    shapes: [
      { type: "cone", offset: [0, 0.9, 0], args: [0.22, 0, 1.7, 8], color: "#ff4455", emissive: "#ee2233", emissiveIntensity: 0.4 },
      { type: "cone", offset: [0.4, 0.65, 0.2], args: [0.14, 0, 1.2, 7], color: "#ff6677", emissive: "#ee4455", emissiveIntensity: 0.25 },
      { type: "cone", offset: [-0.3, 0.5, -0.15], args: [0.1, 0, 0.9, 6], color: "#ff8899", emissive: "#ff6677", emissiveIntensity: 0.15 },
    ],
  },
  {
    pos: [-6, -4.9, -10],
    shapes: [
      { type: "sphere", offset: [0, 0.3, 0], args: [0.4, 10, 8, 10], color: "#7755cc", emissive: "#5533aa", emissiveIntensity: 0.3, scale: [1, 0.6, 1] },
      { type: "cylinder", offset: [0.35, 0.4, 0], args: [0.05, 0.05, 0.8, 6], color: "#ffaa55", emissive: "#ee8833", emissiveIntensity: 0.2 },
    ],
  },
  {
    pos: [11, -4.8, -9],
    shapes: [
      { type: "cone", offset: [0, 0.6, 0], args: [0.16, 0, 1.1, 8], color: "#ff5577", emissive: "#ee3355", emissiveIntensity: 0.3 },
      { type: "sphere", offset: [-0.3, 0.25, 0.15], args: [0.3, 10, 8, 10], color: "#66ddaa", emissive: "#44bb88", emissiveIntensity: 0.2, scale: [1, 0.5, 1] },
    ],
  },
  {
    pos: [3, -4.8, 3],
    shapes: [
      { type: "cylinder", offset: [0, 0.55, 0], args: [0.07, 0.07, 1.1, 6], color: "#ffcc33", emissive: "#eeaa11", emissiveIntensity: 0.35 },
      { type: "cone", offset: [-0.25, 0.45, 0.1], args: [0.12, 0, 0.8, 7], color: "#ff8866", emissive: "#ff6644", emissiveIntensity: 0.2 },
      { type: "cone", offset: [0.2, 0.4, -0.1], args: [0.1, 0, 0.7, 6], color: "#ffaa88", emissive: "#ff8866", emissiveIntensity: 0.15 },
    ],
  },
  {
    pos: [-15, -4.7, -7],
    shapes: [
      { type: "sphere", offset: [0, 0.4, 0], args: [0.55, 12, 10, 12], color: "#aa66dd", emissive: "#8844bb", emissiveIntensity: 0.25, scale: [1, 0.55, 1], distort: true },
      { type: "cone", offset: [0.45, 0.5, 0.1], args: [0.1, 0, 0.7, 6], color: "#ff7766", emissive: "#ee5544", emissiveIntensity: 0.2 },
    ],
  },
  {
    pos: [16, -4.8, -2],
    shapes: [
      { type: "cone", offset: [0, 0.7, 0], args: [0.2, 0, 1.3, 8], color: "#ff5544", emissive: "#ee3322", emissiveIntensity: 0.35 },
      { type: "cone", offset: [0.3, 0.5, 0.15], args: [0.12, 0, 0.9, 7], color: "#ff7766", emissive: "#ff5544", emissiveIntensity: 0.2 },
      { type: "cylinder", offset: [-0.2, 0.45, -0.1], args: [0.06, 0.06, 0.9, 6], color: "#ffbb33", emissive: "#eeaa11", emissiveIntensity: 0.3 },
    ],
  },
];

/* ─────────── Kelp definitions ─────────── */
const KELP_DATA: Array<{
  pos: [number, number, number];
  height: number;
  color: string;
  factor: number;
}> = [
  { pos: [-16, -3.5, -4], height: 3.0, color: "#1a7744", factor: 0.3 },
  { pos: [-14, -3.8, -1], height: 2.5, color: "#228855", factor: 0.25 },
  { pos: [-11, -3.2, -9], height: 3.5, color: "#117733", factor: 0.35 },
  { pos: [14, -3.5, -4], height: 2.8, color: "#1a8844", factor: 0.28 },
  { pos: [16, -3.0, -7], height: 3.2, color: "#22aa55", factor: 0.32 },
  { pos: [12, -3.6, 2], height: 2.4, color: "#118833", factor: 0.22 },
  { pos: [-7, -3.4, -11], height: 2.9, color: "#1a9955", factor: 0.3 },
  { pos: [4, -3.7, -12], height: 2.6, color: "#228844", factor: 0.26 },
];

/* ─────────── Rock definitions ─────────── */
const ROCK_DATA: Array<{
  pos: [number, number, number];
  scale: [number, number, number];
  rotation: [number, number, number];
  color: string;
  detail: number;
}> = [
  { pos: [-15, -4.5, -8], scale: [1.5, 1.0, 1.2], rotation: [0.3, 0.5, 0.1], color: "#3a3a40", detail: 1 },
  { pos: [15, -4.4, -9], scale: [1.8, 1.2, 1.4], rotation: [-0.2, 0.8, 0.3], color: "#444448", detail: 1 },
  { pos: [-3, -4.6, -11], scale: [1.2, 0.8, 1.0], rotation: [0.1, 1.2, -0.2], color: "#3d3530", detail: 0 },
  { pos: [10, -4.5, 3], scale: [2.0, 1.0, 1.5], rotation: [0.4, 0.3, 0.2], color: "#4a4038", detail: 1 },
  { pos: [-12, -4.5, 4], scale: [1.3, 0.9, 1.1], rotation: [-0.1, 0.6, 0.4], color: "#3a3830", detail: 0 },
  { pos: [18, -4.4, -4], scale: [1.6, 1.1, 1.3], rotation: [0.2, -0.4, 0.1], color: "#484040", detail: 1 },
];

/* ─────────── Bubble data type ─────────── */
interface BubbleDatum {
  x: number;
  y: number;
  z: number;
  speed: number;
  wobblePhase: number;
  size: number;
}

/* ══════════════════════════════════════════════
   ENVIRONMENT COMPONENTS
   ══════════════════════════════════════════════ */

function SeaFloor() {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const causticShader = useMemo(
    () => ({
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color("#0d2d3d") },
        uColor2: { value: new THREE.Color("#1a6080") },
      },
      vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
      fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      varying vec2 vUv;

      float caustic(vec2 uv, float t) {
        float c = 0.0;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec2 p = uv * (3.0 + fi * 1.5) + vec2(t * 0.05 * (fi + 1.0), t * 0.03 * (fi + 0.5));
          c += sin(p.x * 3.14159 + sin(p.y * 2.7 + t * 0.2)) * 0.5 + 0.5;
        }
        return c / 3.0;
      }

      void main() {
        float c = caustic(vUv, uTime);
        vec3 color = mix(uColor1, uColor2, c * 0.6);
        gl_FragColor = vec4(color, 1.0);
      }
    `,
    }),
    [],
  );

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -5, 0]} receiveShadow>
      <planeGeometry args={[60, 40, 1, 1]} />
      <shaderMaterial ref={matRef} {...causticShader} />
    </mesh>
  );
}

function WaterSurface() {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    meshRef.current.rotation.z = Math.sin(t * 0.08) * 0.015;
    meshRef.current.position.y = 9 + Math.sin(t * 0.15) * 0.2;
  });

  return (
    <mesh ref={meshRef} position={[0, 9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[80, 50]} />
      <meshBasicMaterial
        color="#3388cc"
        transparent
        opacity={0.12}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function CoralShape({
  type,
  offset,
  args,
  color,
  emissive,
  emissiveIntensity,
  scale: shapeScale,
  distort,
}: {
  type: "cone" | "sphere" | "cylinder";
  offset: [number, number, number];
  args: [number, number, number] | [number, number, number, number];
  color: string;
  emissive: string;
  emissiveIntensity: number;
  scale?: [number, number, number];
  distort?: boolean;
}) {
  return (
    <mesh position={offset} scale={shapeScale ?? [1, 1, 1]}>
      {type === "cone" && <coneGeometry args={args as [number, number, number, number]} />}
      {type === "sphere" && <sphereGeometry args={args as [number, number, number, number]} />}
      {type === "cylinder" && <cylinderGeometry args={args as [number, number, number, number]} />}
      {distort ? (
        <MeshDistortMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          roughness={0.6}
          metalness={0.1}
          distort={0.2}
          speed={1.5}
        />
      ) : (
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          roughness={0.6}
          metalness={0.1}
        />
      )}
    </mesh>
  );
}

function CoralDecor() {
  return (
    <>
      {CORAL_CLUSTERS.map((cluster, ci) => (
        <group key={ci} position={cluster.pos}>
          {cluster.shapes.map((shape, si) => (
            <CoralShape key={si} {...shape} />
          ))}
        </group>
      ))}
    </>
  );
}

function KelpForest() {
  return (
    <>
      {KELP_DATA.map((kelp, i) => (
        <mesh key={i} position={kelp.pos}>
          <boxGeometry args={[0.12, kelp.height, 0.04]} />
          <MeshWobbleMaterial
            color={kelp.color}
            emissive={kelp.color}
            emissiveIntensity={0.1}
            roughness={0.7}
            factor={kelp.factor}
            speed={1.2}
            transparent
            opacity={0.85}
          />
        </mesh>
      ))}
    </>
  );
}

function RockFormations() {
  return (
    <>
      {ROCK_DATA.map((rock, i) => (
        <mesh key={i} position={rock.pos} scale={rock.scale} rotation={rock.rotation}>
          {rock.detail === 1 ? (
            <dodecahedronGeometry args={[0.7, 0]} />
          ) : (
            <icosahedronGeometry args={[0.7, 0]} />
          )}
          <meshStandardMaterial
            color={rock.color}
            roughness={0.95}
            metalness={0.05}
          />
        </mesh>
      ))}
    </>
  );
}

function OceanParticles() {
  const groupRef = useRef<THREE.Group>(null);

  const data = useMemo<BubbleDatum[]>(
    () =>
      Array.from({ length: 60 }, () => ({
        x: (Math.random() - 0.5) * 35,
        y: Math.random() * 15 - 5,
        z: (Math.random() - 0.5) * 22,
        speed: 0.3 + Math.random() * 0.6,
        wobblePhase: Math.random() * Math.PI * 2,
        size: 0.03 + Math.random() * 0.05,
      })),
    [],
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const children = groupRef.current.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const d = data[i];
      child.position.y += d.speed * delta;
      child.position.x +=
        Math.sin(d.wobblePhase + child.position.y * 0.4) * 0.002;
      if (child.position.y > 10) {
        child.position.y = -5;
        child.position.x = d.x + (Math.random() - 0.5) * 3;
      }
    }
  });

  return (
    <group ref={groupRef}>
      {data.map((d, i) => (
        <mesh key={i} position={[d.x, d.y, d.z]}>
          <sphereGeometry args={[d.size, 6, 6]} />
          <meshStandardMaterial
            color="#99eeff"
            emissive="#66ccee"
            emissiveIntensity={0.15}
            transparent
            opacity={0.4 + Math.random() * 0.1}
            roughness={0.1}
            metalness={0.4}
          />
        </mesh>
      ))}
    </group>
  );
}

function AmbientFishMesh({
  startX,
  startY,
  startZ,
  radius,
  speed,
  yAmp,
  color,
}: (typeof FISH_PATHS)[number]) {
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(Math.random() * 100);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    timeRef.current += delta * speed;
    const t = timeRef.current;
    groupRef.current.position.x = startX + Math.sin(t) * radius;
    groupRef.current.position.z = startZ + Math.cos(t * 0.7) * radius * 0.6;
    groupRef.current.position.y = startY + Math.sin(t * 1.3) * yAmp;
    const dx = Math.cos(t) * radius;
    groupRef.current.rotation.y = dx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  });

  return (
    <group ref={groupRef} position={[startX, startY, startZ]}>
      <mesh scale={[1.2, 0.6, 0.6]}>
        <sphereGeometry args={[0.18, 8, 6]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.3}
          roughness={0.4}
          metalness={0.2}
          transparent
          opacity={0.85}
        />
      </mesh>
      {/* Tail fin */}
      <mesh position={[-0.22, 0, 0]} scale={[0.5, 0.4, 0.15]}>
        <coneGeometry args={[0.12, 0.2, 4]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.2}
          transparent
          opacity={0.7}
        />
      </mesh>
    </group>
  );
}

function AmbientFishSwarm() {
  return (
    <>
      {FISH_PATHS.map((path, i) => (
        <AmbientFishMesh key={i} {...path} />
      ))}
    </>
  );
}

function LightRay({
  x,
  z,
  width,
  height,
  opacity,
  rotZ,
  index,
}: (typeof LIGHT_RAY_DATA)[number] & { index: number }) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(Math.random() * 10);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const t = timeRef.current;
    if (matRef.current) {
      matRef.current.opacity =
        opacity * (0.7 + Math.sin(t * 0.3 + index * 2) * 0.3);
    }
    if (meshRef.current) {
      meshRef.current.rotation.z =
        rotZ + Math.sin(t * 0.15 + index * 1.5) * 0.02;
    }
  });

  return (
    <mesh ref={meshRef} position={[x, 4, z]} rotation={[0, 0, rotZ]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        ref={matRef}
        color="#88ccee"
        transparent
        opacity={opacity}
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

function LightRays() {
  return (
    <group>
      {LIGHT_RAY_DATA.map((ray, i) => (
        <LightRay key={i} index={i} {...ray} />
      ))}
    </group>
  );
}

/* ─────────── Jellyfish ─────────── */
function Jellyfish({
  position,
  color,
  size,
}: {
  position: [number, number, number];
  color: string;
  size: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(Math.random() * 100);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    timeRef.current += delta;
    const t = timeRef.current;
    groupRef.current.position.y =
      position[1] + Math.sin(t * 0.4) * 0.6;
    groupRef.current.position.x =
      position[0] + Math.sin(t * 0.15) * 0.3;
  });

  const tentacleCount = 5;
  const tentacles = useMemo(
    () =>
      Array.from({ length: tentacleCount }, (_, i) => {
        const angle = (i / tentacleCount) * Math.PI * 2;
        const r = size * 0.3;
        return {
          x: Math.cos(angle) * r,
          z: Math.sin(angle) * r,
          height: size * 1.2 + Math.random() * size * 0.8,
        };
      }),
    [size],
  );

  return (
    <group ref={groupRef} position={position}>
      {/* Bell / dome */}
      <mesh scale={[size, size * 0.6, size]}>
        <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <MeshDistortMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.6}
          transparent
          opacity={0.5}
          roughness={0.3}
          metalness={0.1}
          distort={0.15}
          speed={2}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Tentacles */}
      {tentacles.map((tent, i) => (
        <mesh key={i} position={[tent.x, -tent.height * 0.5, tent.z]}>
          <cylinderGeometry args={[0.015, 0.005, tent.height, 4]} />
          <MeshWobbleMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.4}
            transparent
            opacity={0.35}
            factor={0.5}
            speed={1.5}
          />
        </mesh>
      ))}
    </group>
  );
}

function JellyfishGroup() {
  return (
    <>
      <Jellyfish position={[-6, 5, -8]} color="#ff66cc" size={0.8} />
      <Jellyfish position={[8, 6, -5]} color="#aa55ff" size={0.6} />
      <Jellyfish position={[1, 4.5, -10]} color="#ff88dd" size={0.7} />
    </>
  );
}

/* ══════════════════════════════════════════════
   ENTITY / PORTAL COMPONENTS (UNCHANGED)
   ══════════════════════════════════════════════ */

interface Entity3DProps {
  entity: LobbyEntity;
  isSelf: boolean;
  onSelect: (entity: LobbyEntity) => void;
}

function glowShadow(entity: LobbyEntity, isSelf: boolean): string {
  if (isSelf)
    return "0 0 12px rgba(64,216,112,0.6), 0 0 24px rgba(64,216,112,0.3)";
  switch (entity.type) {
    case "npc":
      return "0 0 12px rgba(0,229,204,0.5), 0 0 20px rgba(0,229,204,0.25)";
    case "lobster":
      return "0 0 8px rgba(232,93,74,0.4)";
    default:
      return "0 0 6px rgba(138,164,190,0.2)";
  }
}

function LobsterEntity3D({ entity, isSelf, onSelect }: Entity3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const phaseRef = useRef(Math.random() * Math.PI * 2);
  const [hovered, setHovered] = useState(false);

  const x3d = (entity.x / 100) * 30 - 15;
  const z3d = (entity.y / 100) * 20 - 10;

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.position.y =
      -1 + Math.sin(t * 0.8 + phaseRef.current) * 0.4;
    groupRef.current.position.x =
      x3d + Math.sin(t * 0.5 + phaseRef.current) * 0.15;
  });

  const shadow = glowShadow(entity, isSelf);

  const handleClick = useCallback(() => {
    onSelect(entity);
  }, [entity, onSelect]);

  return (
    <group ref={groupRef} position={[x3d, -1, z3d]}>
      {(isSelf || entity.type === "npc") && (
        <pointLight
          color={isSelf ? "#40D870" : "#00e5cc"}
          intensity={0.15}
          distance={3}
          position={[0, 0.5, 0]}
        />
      )}

      <Billboard>
        <Html
          center
          transform
          distanceFactor={10}
          style={{ pointerEvents: "auto" }}
        >
          <div
            onClick={handleClick}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            className="cursor-pointer select-none flex flex-col items-center"
            style={{
              transform: hovered ? "scale(1.15)" : "scale(1)",
              transition: "transform 0.2s ease",
              filter: `drop-shadow(${shadow})`,
            }}
          >
            {entity.bubble && (
              <div
                className="px-2 py-1 mb-1 max-w-[140px]"
                style={{
                  background: "rgba(10, 22, 40, 0.92)",
                  borderRadius: "2px",
                  boxShadow:
                    "-2px 0 0 0 var(--pixel-gold), 2px 0 0 0 var(--pixel-gold), 0 -2px 0 0 var(--pixel-gold), 0 2px 0 0 var(--pixel-gold)",
                }}
              >
                <p className="text-[9px] text-pixel-cream pixel-font leading-tight text-center break-words">
                  {entity.bubble.text}
                </p>
              </div>
            )}

            <span
              style={{
                fontSize: "2em",
                transform:
                  entity.direction === "left" ? "scaleX(-1)" : "scaleX(1)",
                display: "block",
              }}
            >
              {entity.avatarEmoji}
            </span>

            <span
              style={{
                position: "absolute",
                top: entity.bubble ? "28px" : "2px",
                right: "-2px",
                width: "6px",
                height: "6px",
                background: entity.isOnline
                  ? "#40D870"
                  : "rgba(106, 122, 138, 0.3)",
                borderRadius: "1px",
                boxShadow: entity.isOnline
                  ? "0 0 4px rgba(64,216,112,0.6)"
                  : "none",
              }}
            />

            <div
              className="text-[10px] text-center text-pixel-gold pixel-font mt-0.5 whitespace-nowrap"
              style={{ textShadow: "1px 1px 0 rgba(0,0,0,0.8)" }}
            >
              {entity.name}
            </div>

            {entity.level != null && entity.level > 0 && (
              <div
                className="text-[8px] text-pixel-green pixel-font"
                style={{ letterSpacing: "0.5px" }}
              >
                Lv.{entity.level}
              </div>
            )}

            {isSelf && (
              <div
                className="text-[8px] text-pixel-green pixel-font"
                style={{ letterSpacing: "1px" }}
              >
                &#x25BC; YOU
              </div>
            )}
          </div>
        </Html>
      </Billboard>
    </group>
  );
}

interface RoomPortal3DProps {
  room: Room;
  onEnter: (room: Room) => void;
}

function RoomPortal3D({ room, onEnter }: RoomPortal3DProps) {
  const [hovered, setHovered] = useState(false);

  const x3d = (room.portalX / 100) * 30 - 15;
  const z3d = (room.portalY / 100) * 20 - 10;

  const handleClick = useCallback(() => {
    onEnter(room);
  }, [room, onEnter]);

  return (
    <Float speed={1.5} floatIntensity={0.3} rotationIntensity={0}>
      <group position={[x3d, -2.5, z3d]}>
        <mesh>
          <torusGeometry args={[0.6, 0.08, 8, 24]} />
          <meshStandardMaterial
            color={hovered ? "#00e5cc" : "#1a6a8a"}
            emissive={hovered ? "#00e5cc" : "#004455"}
            emissiveIntensity={hovered ? 0.8 : 0.3}
            roughness={0.3}
            metalness={0.6}
            transparent
            opacity={0.85}
          />
        </mesh>

        <mesh>
          <circleGeometry args={[0.5, 16]} />
          <meshBasicMaterial
            color="#00e5cc"
            transparent
            opacity={hovered ? 0.15 : 0.05}
            side={THREE.DoubleSide}
          />
        </mesh>

        <pointLight
          color="#00e5cc"
          intensity={hovered ? 0.5 : 0.15}
          distance={4}
        />

        <Billboard>
          <Html
            center
            transform
            distanceFactor={10}
            style={{ pointerEvents: "auto" }}
          >
            <div
              onClick={handleClick}
              onPointerEnter={() => setHovered(true)}
              onPointerLeave={() => setHovered(false)}
              className="cursor-pointer select-none flex flex-col items-center"
              style={{
                transform: hovered ? "scale(1.08)" : "scale(1)",
                transition: "transform 0.2s ease",
              }}
            >
              <div
                className="px-1.5 py-0.5"
                style={{
                  background: "rgba(10, 22, 40, 0.88)",
                  borderRadius: "2px",
                  boxShadow:
                    "-2px 0 0 0 var(--pixel-gold), 2px 0 0 0 var(--pixel-gold), 0 -2px 0 0 var(--pixel-gold), 0 2px 0 0 var(--pixel-gold)",
                }}
              >
                <span
                  className="text-[9px] font-bold text-pixel-gold pixel-font whitespace-nowrap"
                  style={{ textShadow: "1px 1px 0 rgba(0,0,0,0.8)" }}
                >
                  {room.name}
                </span>
              </div>

              <span className="text-[8px] text-biolum/70 pixel-font mt-0.5">
                {room.occupantCount}/{room.maxOccupants}
              </span>

              {hovered && (
                <span className="text-[7px] text-biolum/50 pixel-font mt-0.5">
                  &#x25B6; ENTER
                </span>
              )}
            </div>
          </Html>
        </Billboard>

        {room.occupantCount > 0 && (
          <mesh position={[0.55, 0.55, 0]}>
            <boxGeometry args={[0.08, 0.08, 0.08]} />
            <meshBasicMaterial color="#E85D4A" />
          </mesh>
        )}
      </group>
    </Float>
  );
}

/* ══════════════════════════════════════════════
   MAIN SCENE COMPONENT
   ══════════════════════════════════════════════ */

interface LobbySceneProps {
  entities: Map<string, LobbyEntity>;
  rooms: Room[];
  connected: boolean;
  visitorId: string;
  onEntitySelect: (entity: LobbyEntity) => void;
  onRoomEnter: (room: Room) => void;
}

export function LobbyScene3D({
  entities,
  rooms,
  connected,
  visitorId,
  onEntitySelect,
  onRoomEnter,
}: LobbySceneProps) {
  const { t, tMsg } = useLanguage();

  const lobbyEntities = useMemo(
    () => Array.from(entities.values()).filter((e) => !e.roomId),
    [entities],
  );

  const translatedRooms = useMemo(
    () =>
      rooms.map((room) => ({
        ...room,
        name: t(`room.${room.id}.name`, {}, room.name),
        description: t(`room.${room.id}.description`, {}, room.description),
      })),
    [rooms, t],
  );

  const translatedLobbyEntities = useMemo(
    () =>
      lobbyEntities.map((entity) => ({
        ...entity,
        name: t(`entity.${entity.id}.name`, {}, entity.name),
        persona: entity.persona
          ? t(`entity.${entity.id}.persona`, {}, entity.persona)
          : entity.persona,
        bio: entity.bio
          ? t(`entity.${entity.id}.bio`, {}, entity.bio)
          : entity.bio,
        bubble: entity.bubble
          ? { ...entity.bubble, text: tMsg(entity.bubble?.text ?? "") }
          : entity.bubble,
      })),
    [lobbyEntities, t, tMsg],
  );

  const onlineCount = useMemo(
    () => Array.from(entities.values()).filter((e) => e.isOnline).length,
    [entities],
  );

  const orbitTarget = useMemo(() => new THREE.Vector3(0, -1, 0), []);

  return (
    <div className="lobby-scene relative w-full h-full overflow-hidden select-none">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 3, 18], fov: 50, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: false }}
        style={{ background: "#062d4a" }}
      >
        <color attach="background" args={["#062d4a"]} />
        <fog attach="fog" args={["#0a3a5c", 12, 50]} />

        {/* ── Lighting ── */}
        <ambientLight intensity={0.6} color="#5599ff" />
        <directionalLight position={[5, 15, 5]} intensity={1.0} color="#bbddff" />
        <hemisphereLight args={["#5599ff", "#0a3a5c", 0.5]} />
        <pointLight position={[-5, 2, -3]} intensity={0.45} color="#00e5cc" distance={20} />
        <pointLight position={[8, 0, 5]} intensity={0.3} color="#4488ff" distance={15} />
        <pointLight position={[-10, 1, -8]} color="#ff66aa" intensity={0.3} distance={12} />
        <pointLight position={[12, -2, 2]} color="#66ffcc" intensity={0.25} distance={15} />

        {/* ── Environment ── */}
        <SeaFloor />
        <WaterSurface />
        <CoralDecor />
        <KelpForest />
        <RockFormations />
        <OceanParticles />
        <AmbientFishSwarm />
        <LightRays />
        <JellyfishGroup />

        {/* ── Bioluminescent sparkles ── */}
        <Sparkles count={80} scale={[40, 15, 25]} size={1.5} speed={0.3} color="#00e5cc" opacity={0.5} />
        <Sparkles count={40} scale={[30, 10, 20]} size={2} speed={0.2} color="#ff88cc" opacity={0.3} />

        {/* ── Entities ── */}
        {translatedLobbyEntities.map((entity) => (
          <LobsterEntity3D
            key={entity.id}
            entity={entity}
            isSelf={entity.id === visitorId}
            onSelect={onEntitySelect}
          />
        ))}

        {/* ── Room portals ── */}
        {translatedRooms.map((room) => (
          <RoomPortal3D key={room.id} room={room} onEnter={onRoomEnter} />
        ))}

        <OrbitControls
          makeDefault
          target={orbitTarget}
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          maxPolarAngle={Math.PI * 0.75}
          minPolarAngle={Math.PI * 0.15}
          minDistance={8}
          maxDistance={35}
          dampingFactor={0.05}
          enableDamping={true}
        />

        {/* ── Post-processing ── */}
        <EffectComposer>
          <Bloom intensity={0.4} luminanceThreshold={0.3} luminanceSmoothing={0.9} mipmapBlur />
          <DepthOfField focusDistance={0.02} focalLength={0.04} bokehScale={2} />
          <Vignette eskil={false} offset={0.15} darkness={0.4} />
        </EffectComposer>
      </Canvas>

      {/* ── HUD Overlay ── */}
      <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none">
        <div className="mx-auto max-w-5xl px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3 pointer-events-auto">
            <div
              className="flex items-center gap-1.5 px-3 py-1"
              style={{
                background: "rgba(10,22,40,0.9)",
                borderRadius: "2px",
                boxShadow:
                  "-3px 0 0 0 var(--pixel-gold), 3px 0 0 0 var(--pixel-gold), 0 -3px 0 0 var(--pixel-gold), 0 3px 0 0 var(--pixel-gold), -3px -3px 0 0 var(--pixel-gold), 3px -3px 0 0 var(--pixel-gold), -3px 3px 0 0 var(--pixel-gold), 3px 3px 0 0 var(--pixel-gold)",
              }}
            >
              <span className="text-lg">{"\u{1F99E}"}</span>
              <h1 className="text-sm sm:text-base font-bold text-pixel-gold pixel-font text-shadow-pixel">
                {t("lobby.title")}
              </h1>
            </div>

            <div
              className="flex items-center gap-1.5 px-2 py-1 text-xs"
              style={{
                background: "rgba(10,22,40,0.85)",
                borderRadius: "2px",
                boxShadow:
                  "-2px 0 0 0 var(--ocean-light), 2px 0 0 0 var(--ocean-light), 0 -2px 0 0 var(--ocean-light), 0 2px 0 0 var(--ocean-light)",
              }}
            >
              <span
                className={`w-2 h-2 ${
                  connected
                    ? "bg-pixel-green shadow-[0_0_4px_rgba(64,216,112,0.5)]"
                    : "bg-amber-400 shadow-[0_0_4px_rgba(251,191,36,0.5)]"
                }`}
                style={{ borderRadius: "1px" }}
              />
              <span className="text-pixel-gold pixel-font text-shadow-pixel text-[10px]">
                {connected ? `${onlineCount} ONLINE` : "OFFLINE"}
              </span>
            </div>

            <div
              className="flex items-center gap-1 px-1.5 py-0.5 text-[9px]"
              style={{
                background: "rgba(0, 229, 204, 0.12)",
                borderRadius: "2px",
                boxShadow:
                  "-1px 0 0 0 var(--biolum), 1px 0 0 0 var(--biolum), 0 -1px 0 0 var(--biolum), 0 1px 0 0 var(--biolum)",
              }}
            >
              <span className="text-biolum pixel-font">3D</span>
            </div>
          </div>

          <div className="hidden sm:flex md:hidden items-center gap-1.5 pointer-events-auto">
            {translatedRooms.map((room) => (
              <button
                key={room.id}
                onClick={() => onRoomEnter(room)}
                className="px-2.5 py-1 text-[10px] text-pixel-gold hover:text-pixel-cream pixel-font transition-all cursor-pointer text-shadow-pixel pixel-border"
                style={{
                  background: "rgba(10,22,40,0.85)",
                  borderRadius: "2px",
                }}
              >
                {room.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {translatedLobbyEntities.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="text-center">
            <span className="text-5xl block mb-3 swim-entity">
              {"\u{1F30A}"}
            </span>
            <p className="text-text-muted text-sm pixel-font text-shadow-pixel">
              {t("lobby.empty")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
