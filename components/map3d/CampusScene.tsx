"use client";
// 3D 캠퍼스 장면 — MapExplorer에서 next/dynamic(ssr:false)로 3D 토글 시에만 로드된다.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Edges, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { BUILDINGS, DORM_BUILDING_ID, type Building } from "@/data/buildings";
import type { MapPin } from "@/components/CampusMap";

const W = 10; // 지도 가로 (월드 단위)
const D = 7; // 지도 세로
const FH = 0.075; // 한 층 높이
const ACCENT = "#ff5a1f";

const wx = (x_pct: number) => (x_pct / 100 - 0.5) * W;
const wz = (y_pct: number) => (y_pct / 100 - 0.5) * D;

export interface Scene3DProps {
  pins: (MapPin & { buildingId?: string })[];
  selectedId: string | null;
  highlightedId: string | null;
  buildingFilter: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onBuildingClick: (id: string | null) => void;
  dormFloorLink: boolean;
}

type Preset = "all" | "edu" | "dorm";
const bAt = (id: string) => BUILDINGS.find((b) => b.id === id)!;
function presetOf(p: Preset) {
  if (p === "edu") {
    const b = bAt("minjok");
    const t = new THREE.Vector3(wx(b.x_pct), 0.1, wz(b.y_pct));
    return { target: t, pos: t.clone().add(new THREE.Vector3(-1.6, 2.6, 2.8)) };
  }
  if (p === "dorm") {
    const b = bAt(DORM_BUILDING_ID);
    const t = new THREE.Vector3(wx(b.x_pct), 0.5, wz(b.y_pct));
    return { target: t, pos: t.clone().add(new THREE.Vector3(-2.4, 2.0, 3.0)) };
  }
  return { target: new THREE.Vector3(0, 0, 0.2), pos: new THREE.Vector3(0.6, 7.2, 7.4) };
}

export default function CampusScene(props: Scene3DProps) {
  const [preset, setPreset] = useState<{ p: Preset; n: number }>({ p: "all", n: 0 });
  const [hint, setHint] = useState(true);
  const [floor, setFloor] = useState(8);
  const [texSrc, setTexSrc] = useState<string | null>(null);
  const reduced = useMemo(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const dormOpen = props.buildingFilter === DORM_BUILDING_ID;

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 3000);
    // 2D와 같은 지도 이미지를 바닥 텍스처로 (png가 있으면 png, 없으면 svg)
    fetch("/campus-map.png", { method: "HEAD" })
      .then((r) => setTexSrc(r.ok && (r.headers.get("content-type") ?? "").startsWith("image/") ? "/campus-map.png" : "/campus-map-3d.svg"))
      .catch(() => setTexSrc("/campus-map-3d.svg"));
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="relative aspect-[10/7] w-full overflow-hidden rounded-2xl border border-line bg-[#f3efe6]">
      <Canvas shadows flat dpr={[1, 2]} camera={{ position: [0.6, 7.2, 7.4], fov: 38, near: 0.1, far: 100 }} onPointerMissed={() => props.onBuildingClick(null)}>
        <color attach="background" args={["#f3efe6"]} />
        <ambientLight intensity={1.6} />
        <directionalLight
          position={[4, 9, 5]}
          intensity={1.4}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-7}
          shadow-camera-right={7}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
          shadow-bias={-0.0005}
          shadow-radius={4}
        />
        {/* 지도 밖 바닥 */}
        <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow>
          <planeGeometry args={[40, 30]} />
          <meshStandardMaterial color="#ece6d9" />
        </mesh>
        <Suspense fallback={null}>{texSrc && <Ground src={texSrc} />}</Suspense>
        {BUILDINGS.map((b) => (
          <BuildingMesh
            key={b.id}
            b={b}
            active={props.buildingFilter === b.id || props.pins.some((p) => (p.id === props.highlightedId || p.id === props.selectedId) && p.buildingId === b.id)}
            exploded={b.id === DORM_BUILDING_ID && dormOpen}
            floor={floor}
            reduced={reduced}
            onClick={() => props.onBuildingClick(props.buildingFilter === b.id ? null : b.id)}
          />
        ))}
        {props.pins.map((p, i) => (
          <Pin3D key={p.id} p={p} n={p.n ?? i + 1} {...props} />
        ))}
        <Controls preset={preset} reduced={reduced} />
      </Canvas>

      {/* 카메라 프리셋 */}
      <div className="absolute left-3 top-3 z-50 flex gap-1 rounded-lg bg-white/90 p-1 shadow-sm backdrop-blur">
        {([
          ["all", "전체"],
          ["edu", "교육관 쪽"],
          ["dorm", "기숙사"],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setPreset((x) => ({ p: k, n: x.n + 1 }))}
            className={`rounded-md px-2.5 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${preset.p === k ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {/* 덕고관 층 슬라이더 */}
      {dormOpen && (
        <div className="absolute bottom-3 left-3 z-50 w-64 rounded-xl bg-white/95 p-3 shadow-lg backdrop-blur">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-black">덕고관 {floor}층</p>
            <p className="text-[11px] text-muted">1~10층 거주층</p>
          </div>
          <input type="range" min={1} max={10} value={floor} onChange={(e) => setFloor(Number(e.target.value))} className="mt-2 w-full accent-[#ff5a1f]" aria-label="층 선택" />
          {props.dormFloorLink && (
            <Link href={`/dorm?floor=${floor}`} className="btn btn-primary btn-sm mt-2 w-full">
              이 층 방문·옷장 광고 보기
            </Link>
          )}
        </div>
      )}

      {hint && (
        <div className="pointer-events-none absolute bottom-3 right-3 z-50 rounded-lg bg-ink/80 px-3 py-1.5 text-xs font-semibold text-paper transition-opacity">
          드래그로 회전 · 스크롤로 확대
        </div>
      )}
    </div>
  );
}

function Ground({ src }: { src: string }) {
  const tex = useLoader(THREE.TextureLoader, src);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    // three 텍스처 설정은 객체를 직접 바꾸는 방식이 정석
    /* eslint-disable react-hooks/immutability */
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    tex.needsUpdate = true;
    /* eslint-enable react-hooks/immutability */
  }, [tex, gl]);
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[W, D]} />
      <meshStandardMaterial map={tex} />
    </mesh>
  );
}

function hanokRoof(w: number, d: number, h: number) {
  const short = Math.min(w, d) + 0.06;
  const long = Math.max(w, d) + 0.06;
  const s = new THREE.Shape();
  s.moveTo(-short / 2, 0);
  s.lineTo(short / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false });
  g.translate(0, 0, -long / 2);
  if (w >= d) g.rotateY(Math.PI / 2); // 용마루를 긴 변 방향으로
  return g;
}

function BuildingMesh({
  b,
  active,
  exploded,
  floor,
  reduced,
  onClick,
}: {
  b: Building;
  active: boolean;
  exploded: boolean;
  floor: number;
  reduced: boolean;
  onClick: () => void;
}) {
  const w = b.w / 10;
  const d = b.d / 10;
  const h = b.floors * FH;
  const [hover, setHover] = useState(false);
  const roof = useMemo(() => (b.roof === "hanok" ? hanokRoof(w, d, Math.min(w, d) * 0.32) : null), [b.roof, w, d]);
  const color = b.inactive ? "#ddd7cc" : "#e6e2da";
  const edge = active || hover ? ACCENT : "#bdb6a8";
  const isTower = b.id === DORM_BUILDING_ID;

  // 덕고관: 층별 슬랩 (클릭 시 위로 살짝 벌어짐, 최대 1초)
  const spread = useRef(0);
  const slabs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, dt) => {
    if (!isTower) return;
    const target = exploded ? 1 : 0;
    spread.current = reduced ? target : THREE.MathUtils.damp(spread.current, target, 6, dt);
    slabs.current.forEach((m, i) => {
      if (m) m.position.y = i * FH + FH / 2 + i * 0.028 * spread.current;
    });
  });

  const handlers = {
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      if (!b.inactive) onClick();
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      if (!b.inactive) {
        setHover(true);
        document.body.style.cursor = "pointer";
      }
    },
    onPointerOut: () => {
      setHover(false);
      document.body.style.cursor = "";
    },
  };

  return (
    <group position={[wx(b.x_pct), 0, wz(b.y_pct)]} rotation-y={(-b.rot * Math.PI) / 180}>
      {isTower ? (
        <group {...handlers}>
          {/* 지하 1층 + 1~12층 */}
          {Array.from({ length: b.floors }, (_, i) => {
            const fl = i + 1;
            const sel = exploded && fl === floor;
            return (
              <mesh key={i} ref={(m) => { slabs.current[i] = m; }} position={[0, i * FH + FH / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[w, FH * 0.94, d]} />
                <meshStandardMaterial color={sel ? ACCENT : fl >= 11 ? "#dcd6cb" : color} />
                <Edges color={sel ? ACCENT : edge} threshold={20} />
              </mesh>
            );
          })}
          <Html position={[0, h + 0.18, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
            <span className="whitespace-nowrap rounded bg-white/90 px-1.5 py-0.5 text-[11px] font-black text-ink shadow-sm">덕고관 · 기숙사</span>
          </Html>
        </group>
      ) : (
        <group {...handlers}>
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={color} transparent={b.inactive} opacity={b.inactive ? 0.7 : 1} />
            <Edges color={edge} threshold={20} />
          </mesh>
          {roof && (
            <mesh geometry={roof} position={[0, h, 0]} castShadow>
              <meshStandardMaterial color={b.inactive ? "#c9c3b7" : "#7d8794"} />
              {(active || hover) && <Edges color={ACCENT} threshold={20} />}
            </mesh>
          )}
          {!b.inactive && (
            <Html position={[0, h + (roof ? Math.min(w, d) * 0.32 : 0) + 0.12, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
              <span className="whitespace-nowrap rounded bg-white/85 px-1.5 py-0.5 text-[11px] font-bold text-ink-2 shadow-sm">{b.name}</span>
            </Html>
          )}
        </group>
      )}
    </group>
  );
}

function Pin3D({ p, n, selectedId, highlightedId, onSelect, onHover }: Scene3DProps & { p: Scene3DProps["pins"][number]; n: number }) {
  const active = p.id === selectedId || p.id === highlightedId;
  const premium = p.tier === "premium";
  return (
    <Html position={[wx(p.x_pct), 0.32, wz(p.y_pct)]} center zIndexRange={[30, 10]}>
      <button
        type="button"
        onClick={() => onSelect(p.id)}
        onMouseEnter={() => onHover(p.id)}
        onMouseLeave={() => onHover(null)}
        aria-label={`${p.name}${p.soldOut ? " (마감)" : ""}`}
        className="group relative focus-visible:outline-none"
      >
        <span
          className={`grid h-7 w-7 place-items-center rounded-full border-2 border-white text-xs font-black text-white shadow-md transition-transform tnum ${premium ? "bg-accent" : "bg-ink-2"} ${
            p.soldOut ? "opacity-40" : ""
          } ${active ? "scale-125 ring-2 ring-ink ring-offset-1" : "group-hover:scale-110"}`}
        >
          {n}
        </span>
        {p.id === highlightedId && (
          <span className={`pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-1 text-xs font-bold text-white shadow-lg ${premium ? "bg-accent" : "bg-ink"}`}>
            {p.name}
          </span>
        )}
      </button>
    </Html>
  );
}

/** OrbitControls + 프리셋 카메라 이동 (부드럽게, 사용자 조작 시 중단) */
function Controls({ preset, reduced }: { preset: { p: Preset; n: number }; reduced: boolean }) {
  const ref = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const anim = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    const goal = presetOf(preset.p);
    if (preset.n === 0) return;
    if (reduced && ref.current) {
      camera.position.copy(goal.pos);
      ref.current.target.copy(goal.target);
      ref.current.update();
    } else anim.current = goal;
  }, [preset, reduced, camera]);

  useFrame((_, dt) => {
    const c = ref.current;
    if (!c) return;
    if (anim.current) {
      const k = 1 - Math.exp(-5 * dt);
      camera.position.lerp(anim.current.pos, k);
      c.target.lerp(anim.current.target, k);
      if (camera.position.distanceTo(anim.current.pos) < 0.02) anim.current = null;
    }
    // 지도 밖으로 못 나가게 시점 중심을 가둔다
    c.target.x = THREE.MathUtils.clamp(c.target.x, -W / 2, W / 2);
    c.target.z = THREE.MathUtils.clamp(c.target.z, -D / 2, D / 2);
    c.target.y = THREE.MathUtils.clamp(c.target.y, 0, 1.2);
    c.update();
  });

  return (
    <OrbitControls
      ref={ref}
      makeDefault
      target={[0, 0, 0.2]}
      enableDamping
      minDistance={2.2}
      maxDistance={13}
      minPolarAngle={0.15}
      maxPolarAngle={1.3}
      screenSpacePanning={false}
      onStart={() => {
        anim.current = null;
      }}
    />
  );
}
