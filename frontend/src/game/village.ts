// VillageGame — the whole 3D runtime: snowy village scene + house interiors,
// third-person controls (WASD/pointer-lock + touch via `input`), remote player
// interpolation, snow/weather, and free-decoration placement interactions.
// Pure three.js, no framework per frame — React only talks through the API below.

import * as THREE from "three";
import type { AvatarT, PlacedItemT } from "@/lib/types";
import { buildAvatar, makeNameSprite } from "./avatar";
import { buildItemMesh } from "./items";
import { QUALITY_PARAMS, type QualityTier } from "./quality";

const HOUSE_SLOTS = 16;
const HOUSE_RX = 30;
const HOUSE_RZ = 22;
const PLAZA_RX = 14;
const PLAZA_RZ = 10;
const WORLD_R = 52;
const WALK_SPEED = 6;
const RUN_SPEED = 10.5;
const GRAVITY = 22;
const JUMP_V = 8.2;
const INTERIOR_BOUND = 4.2;
const EXTERIOR_BOUND = 6.5;

export const input = {
  moveX: 0,
  moveZ: 0,
  run: false,
  jump: false,
  interact: false,
  lookDX: 0,
  lookDY: 0,
};

export function resetInput() {
  input.moveX = 0;
  input.moveZ = 0;
  input.run = false;
  input.jump = false;
  input.interact = false;
  input.lookDX = 0;
  input.lookDY = 0;
}

export interface PromptInfo {
  kind: "enter" | "exit";
  playerId: string;
  nickname: string;
}

export interface PlaceInfo {
  item_id: string;
  x: number;
  z: number;
  area: "interior" | "exterior";
}

export interface EngineCallbacks {
  onPrompt(prompt: PromptInfo | null): void;
  onPlace(item: PlaceInfo): void;
  onRemove(index: number): void;
  onRotate(index: number, rotY: number): void;
  onMove(m: { x: number; z: number; ry: number; area: string; anim: string }): void;
  onAreaChange(area: string): void;
}

interface Collider {
  x: number;
  z: number;
  r: number;
}

interface HouseEntry {
  playerId: string;
  nickname: string;
  index: number;
  group: THREE.Group;
  exteriorGroup: THREE.Group;
  worldPos: THREE.Vector3;
  ry: number;
  door: THREE.Vector3;
}

interface RemoteEntry {
  group: THREE.Group;
  target: THREE.Vector3;
  targetRy: number;
  area: string;
  anim: string;
  lastArea: string;
}

const HOUSE_PASTELS = [0xe8b4b8, 0xbfd7ea, 0xf5e1a4, 0xc8e6c9, 0xe1bee7, 0xffccbc];
const ROOF_COLORS = [0xc81e1e, 0x1e4b38];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rotateY(x: number, z: number, angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c + z * s, -x * s + z * c];
}

export class VillageGame {
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private villageScene = new THREE.Scene();
  private interiorScene = new THREE.Scene();
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;
  private quality: QualityTier;
  private cb: EngineCallbacks;
  private canvas: HTMLCanvasElement;
  private isTouch: boolean;

  private me: { id: string; nickname: string; avatar: AvatarT } | null = null;
  private local = new THREE.Group();
  private localY = 0;
  private localVY = 0;
  private area = "village";
  private lastVillagePos = new THREE.Vector3(0, 0, 12);
  private localAnim = "idle";
  private yaw = 0;
  private pitch = 0.45;

  private remotes = new Map<string, RemoteEntry>();
  private houses = new Map<number, HouseEntry>();
  private colliders: Collider[] = [];
  private staticColliders: Collider[] = [];
  private layouts = new Map<string, PlacedItemT[]>();
  private myHouseId: string | null = null;
  private interiorFurniture: THREE.Group | null = null;
  private interiorOwnerId: string | null = null;

  private placing: string | null = null;
  private ghost: THREE.Group | null = null;
  private ghostValid = false;
  private deleteMode = false;
  private selected: number | null = null;
  private selectRing: THREE.Mesh;
  private prompt: PromptInfo | null = null;
  private pointerNDC = new THREE.Vector2(9, 9);
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private raycaster = new THREE.Raycaster();
  private controlsEnabled = true;
  private keys = new Set<string>();
  private moveTimer = 0;

  private snow: THREE.Points | null = null;
  private snowVel: Float32Array = new Float32Array(0);
  private dirLight: THREE.DirectionalLight;
  private treeLight: THREE.PointLight;
  private lampLights: THREE.PointLight[] = [];
  private interiorLight: THREE.PointLight;
  private ro: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, opts: { quality: QualityTier; isTouch: boolean; callbacks: EngineCallbacks }) {
    this.canvas = canvas;
    this.isTouch = opts.isTouch;
    this.quality = opts.quality;
    this.cb = opts.callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: QUALITY_PARAMS[this.quality].antialias,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);

    const night = new THREE.Color(0x0b1522);
    this.villageScene.background = night;
    this.villageScene.fog = new THREE.Fog(0x0b1522, 45, 130);
    this.interiorScene.background = new THREE.Color(0x1a1210);
    this.interiorScene.fog = null;

    // ---- lights ----
    this.villageScene.add(new THREE.HemisphereLight(0x33455e, 0x0e1626, 1.0));
    this.dirLight = new THREE.DirectionalLight(0xbfd3e6, 1.1);
    this.dirLight.position.set(30, 50, 20);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -50;
    this.dirLight.shadow.camera.right = 50;
    this.dirLight.shadow.camera.top = 50;
    this.dirLight.shadow.camera.bottom = -50;
    this.dirLight.shadow.camera.far = 140;
    this.villageScene.add(this.dirLight);
    this.treeLight = new THREE.PointLight(0xffaa33, 60, 34, 2);
    this.treeLight.position.set(0, 6, 0);
    this.villageScene.add(this.treeLight);

    this.interiorScene.add(new THREE.HemisphereLight(0x4a3a2a, 0x1a1210, 0.7));
    this.interiorLight = new THREE.PointLight(0xffc27a, 55, 22, 2);
    this.interiorLight.position.set(0, 2.6, 0);
    this.interiorScene.add(this.interiorLight);

    this.buildVillage();
    this.buildInteriorShell();

    // ---- local avatar ----
    this.local.position.set(0, 0, 12);
    this.villageScene.add(this.local);

    // selection ring for decoration
    const ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
    this.selectRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    this.selectRing.rotation.x = -Math.PI / 2;
    this.selectRing.visible = false;
    this.selectRing.renderOrder = 5;
    this.villageScene.add(this.selectRing);
    this.interiorScene.add(this.selectRing);

    this.applyQuality(this.quality);
    this.attachListeners();
    this.resize();
    this.clock.start();
    this.raf = requestAnimationFrame(this.tick);
  }

  // ================= public API =================

  setMe(me: { id: string; nickname: string; avatar: AvatarT }) {
    const changed =
      !this.me || this.me.id !== me.id || this.me.nickname !== me.nickname ||
      this.me.avatar.body_color !== me.avatar.body_color || this.me.avatar.hat !== me.avatar.hat;
    if (!changed) return;
    this.local.clear();
    this.local.add(buildAvatar(me.avatar, me.nickname));
    this.me = me;
  }

  setHouses(members: { player_id: string; nickname: string; house_index: number | null; role: string }[]) {
    for (const house of this.houses.values()) {
      house.group.removeFromParent();
    }
    this.houses.clear();
    this.colliders = [];
    for (const m of members) {
      if (m.house_index === null || m.house_index >= HOUSE_SLOTS) continue;
      if (this.houses.has(m.house_index)) continue;
      this.houses.set(m.house_index, this.buildHouse(m.house_index, m.player_id, m.nickname));
    }
    // static colliders (tree, lamps, pines) + one per house
    this.colliders = [...this.staticColliders];
    for (const house of this.houses.values()) {
      this.colliders.push({ x: house.worldPos.x, z: house.worldPos.z, r: 2.6 });
    }
    this.setLayouts(Object.fromEntries(this.layouts));
  }

  setMyHouse(playerId: string | null) {
    this.myHouseId = playerId;
  }

  setLayouts(layouts: Record<string, PlacedItemT[]>) {
    this.layouts = new Map(Object.entries(layouts));
    for (const [pid, items] of this.layouts) {
      const house = [...this.houses.values()].find((h) => h.playerId === pid);
      if (house) this.rebuildExterior(house, items);
      if (this.interiorOwnerId === pid) this.rebuildInterior(pid, items);
    }
  }

  setPlacing(itemId: string | null) {
    this.placing = itemId;
    this.selected = null;
    this.selectRing.visible = false;
    if (this.ghost) {
      this.ghost.removeFromParent();
      this.ghost = null;
    }
    if (itemId) {
      this.ghost = this.makeGhost(itemId);
      this.ghostValid = false;
      const scene = this.area === "village" ? this.villageScene : this.interiorScene;
      scene.add(this.ghost);
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    }
  }

  setDeleteMode(on: boolean) {
    this.deleteMode = on;
    if (on) {
      this.selected = null;
      this.selectRing.visible = false;
      if (this.ghost) this.setPlacing(null);
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    }
  }

  setSelected(index: number | null) {
    this.selected = index;
    this.updateSelectRing();
  }

  rotateSelected(delta: number) {
    if (this.selected === null || !this.me) return;
    const items = this.layouts.get(this.me.id) ?? [];
    const item = items[this.selected];
    if (!item) return;
    const newRy = item.rot_y + delta;
    item.rot_y = newRy;
    // rotate the live mesh without a full rebuild
    const target = this.findItemRoot(this.selected);
    if (target) target.rotation.y = newRy;
    this.cb.onRotate(this.selected, newRy);
    this.updateSelectRing();
  }

  enterHouse(playerId: string) {
    if (this.area === `house:${playerId}`) return;
    if (this.area === "village") this.lastVillagePos.copy(this.local.position);
    this.area = `house:${playerId}`;
    this.localY = 0;
    this.localVY = 0;
    this.local.position.set(0, 0, 3.4);
    this.yaw = 0; // camera looks toward -z (into the room)
    this.rebuildInteriorIfNeeded(playerId);
    this.cancelEditState();
    this.cb.onAreaChange(this.area);
    this.sendMoveNow();
  }

  exitToVillage() {
    if (this.area === "village") return;
    this.area = "village";
    this.localY = 0;
    this.localVY = 0;
    this.local.position.copy(this.lastVillagePos);
    this.cancelEditState();
    this.cb.onAreaChange(this.area);
    this.sendMoveNow();
  }

  currentArea(): string {
    return this.area;
  }

  setControlsEnabled(on: boolean) {
    this.controlsEnabled = on;
    if (!on) {
      this.keys.clear();
      input.moveX = 0;
      input.moveZ = 0;
      input.run = false;
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    }
  }

  setQuality(tier: QualityTier) {
    this.quality = tier;
    this.applyQuality(tier);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.detachListeners();
    this.ro?.disconnect();
    for (const scene of [this.villageScene, this.interiorScene]) {
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
    }
    this.renderer.dispose();
  }

  // ---- remote players (called from WebSocket events) ----

  upsertRemote(p: { id: string; nickname: string; avatar: AvatarT; area: string }) {
    let entry = this.remotes.get(p.id);
    if (!entry) {
      const group = buildAvatar(p.avatar, p.nickname);
      group.visible = false;
      (p.area === "village" ? this.villageScene : this.interiorScene).add(group);
      entry = { group, target: new THREE.Vector3(0, 0, 8), targetRy: 0, area: p.area, anim: "idle", lastArea: p.area };
      this.remotes.set(p.id, entry);
    } else if (p.area !== entry.area) {
      entry.area = p.area;
      (p.area === "village" ? this.villageScene : this.interiorScene).add(entry.group);
      entry.lastArea = p.area;
    }
  }

  removeRemote(id: string) {
    const entry = this.remotes.get(id);
    if (entry) entry.group.removeFromParent();
    this.remotes.delete(id);
  }

  moveRemote(m: { id: string; x: number; z: number; ry: number; area: string; anim: string }) {
    const entry = this.remotes.get(m.id);
    if (!entry) return;
    entry.target.set(m.x, 0, m.z);
    entry.targetRy = m.ry;
    entry.anim = m.anim;
    if (m.area !== entry.area) {
      entry.area = m.area;
      (m.area === "village" ? this.villageScene : this.interiorScene).add(entry.group);
      entry.lastArea = m.area;
    }
  }

  // ================= scene building =================

  private buildVillage() {
    const rnd = mulberry32(20231225);

    // ground snow
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(70, 48),
      new THREE.MeshLambertMaterial({ color: 0xeaf2fa })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.villageScene.add(ground);

    // elliptical central plaza + gold trim
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshLambertMaterial({ color: 0xf3f8fd })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.scale.set(PLAZA_RX, PLAZA_RZ, 1);
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    this.villageScene.add(plaza);
    const trim = new THREE.Mesh(
      new THREE.RingGeometry(0.965, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.4 })
    );
    trim.rotation.x = -Math.PI / 2;
    trim.scale.set(PLAZA_RX, PLAZA_RZ, 1);
    trim.position.y = 0.03;
    this.villageScene.add(trim);

    // giant central Christmas tree
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3, 10), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
    trunk.position.y = 1.5;
    tree.add(trunk);
    const layers: Array<[number, number, number]> = [
      [4.6, 4.2, 4.2],
      [3.5, 3.6, 6.6],
      [2.4, 3.0, 8.8],
      [1.4, 2.4, 10.6],
    ];
    for (const [r, h, y] of layers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), new THREE.MeshLambertMaterial({ color: 0x1e6b3a }));
      cone.position.y = y;
      cone.castShadow = true;
      tree.add(cone);
    }
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffc94d }));
    star.position.y = 12.4;
    tree.add(star);
    const bulbColors = [0xff6b6b, 0x64d2ff, 0xffd166, 0xff9f1c, 0x8f62b5];
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 4;
      const layer = i % 4;
      const [r, , y] = layers[layer];
      const bulbR = r * (0.82 - 0.1 * Math.abs(Math.sin(angle * 3)));
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 6, 5),
        new THREE.MeshLambertMaterial({ color: bulbColors[i % bulbColors.length], emissive: bulbColors[i % bulbColors.length] })
      );
      bulb.position.set(Math.cos(angle) * bulbR, y + 0.6 + (i % 3) * 0.5, Math.sin(angle) * bulbR);
      tree.add(bulb);
    }
    this.villageScene.add(tree);
    this.staticColliders.push({ x: 0, z: 0, r: 1.6 });

    // lampposts around the plaza
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * (PLAZA_RX + 5);
      const z = Math.sin(a) * (PLAZA_RZ + 5);
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x27364b }));
      pole.position.y = 1.7;
      lamp.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffe1a8, emissive: 0xffaa33 }));
      head.position.y = 3.55;
      lamp.add(head);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x27364b }));
      cap.position.y = 3.85;
      lamp.add(cap);
      lamp.position.set(x, 0, z);
      this.villageScene.add(lamp);
      this.staticColliders.push({ x, z, r: 0.45 });
      if (i < 4) {
        const pl = new THREE.PointLight(0xffaa33, 26, 16, 2);
        pl.position.set(x, 3.4, z);
        this.lampLights.push(pl);
        this.villageScene.add(pl);
      }
    }

    // pine forest ring
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 38 + rnd() * 16;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r * 0.85;
      if (Math.hypot(x / 1, z / 1) > 70) continue;
      const pine = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 6), new THREE.MeshLambertMaterial({ color: 0x4a3623 }));
      trunk.position.y = 0.7;
      pine.add(trunk);
      for (let l = 0; l < 3; l++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6 - l * 0.4, 2.2 - l * 0.3, 8), new THREE.MeshLambertMaterial({ color: l % 2 ? 0x1e5b34 : 0x1e6b3a }));
        cone.position.y = 2.0 + l * 1.3;
        pine.add(cone);
      }
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 8), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
      snowCap.position.y = 5.7;
      pine.add(snowCap);
      pine.position.set(x, 0, z);
      pine.rotation.y = rnd() * Math.PI;
      this.villageScene.add(pine);
      this.staticColliders.push({ x, z, r: 1.3 });
    }

    // frozen pond
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(1, 32),
      new THREE.MeshLambertMaterial({ color: 0x9fd3e8 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(5, 3.6, 1);
    pond.position.set(-15, 0.015, 6);
    this.villageScene.add(pond);
    const pondEdge = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })
    );
    pondEdge.rotation.x = -Math.PI / 2;
    pondEdge.scale.set(5, 3.6, 1);
    pondEdge.position.set(-15, 0.02, 6);
    this.villageScene.add(pondEdge);

    // stars
    const starCount = QUALITY_PARAMS[this.quality].starCount;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = rnd() * Math.PI * 2;
      const el = 0.15 + rnd() * 1.3;
      const r = 120;
      starPos[i * 3] = Math.cos(a) * Math.cos(el) * r;
      starPos[i * 3 + 1] = Math.sin(el) * r * 0.6 + 10;
      starPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe9f5, size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0.9 }));
    this.villageScene.add(stars);

    // moon
    const moon = new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf2f6fb }));
    moon.position.set(55, 62, -70);
    this.villageScene.add(moon);

    this.buildSnow(QUALITY_PARAMS[this.quality].snowCount);
  }

  private buildSnow(count: number) {
    if (this.snow) {
      this.snow.removeFromParent();
      this.snow.geometry.dispose();
      (this.snow.material as THREE.Material).dispose();
    }
    const pos = new Float32Array(count * 3);
    this.snowVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = Math.random() * 30;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 100;
      this.snowVel[i] = 1.2 + Math.random() * 1.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, opacity: 0.85, depthWrite: false }));
    this.villageScene.add(this.snow);
  }

  private buildInteriorShell() {
    const s = this.interiorScene;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.2, 9.8), new THREE.MeshLambertMaterial({ color: 0x8b5e3c }));
    floor.position.y = -0.1;
    s.add(floor);
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2f });
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(9.8, 3.2, 0.24), wallMat);
    wallN.position.set(0, 1.6, -4.9);
    s.add(wallN);
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 9.8), wallMat);
    wallW.position.set(-4.9, 1.6, 0);
    s.add(wallW);
    const wallE = wallW.clone();
    wallE.position.x = 4.9;
    s.add(wallE);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(9.8, 3.2, 0.24), wallMat);
    wallS.position.set(0, 1.6, 4.9);
    s.add(wallS);
    // window on the north wall (view to the night sky)
    const windowGlow = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 0.1), new THREE.MeshLambertMaterial({ color: 0x2a415c, emissive: 0x3a5a7c }));
    windowGlow.position.set(0, 1.8, -4.74);
    s.add(windowGlow);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 0.06), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
    frame.position.set(0, 1.8, -4.76);
    s.add(frame);
    // exit door on the south wall
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.14), new THREE.MeshLambertMaterial({ color: 0x3e2a1a }));
    door.position.set(0, 1.0, 4.8);
    s.add(door);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 8, 16), new THREE.MeshLambertMaterial({ color: 0x1e6b3a }));
    wreath.position.set(0, 1.5, 4.86);
    s.add(wreath);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xc81e1e }));
    bow.position.set(0, 1.5, 4.9);
    s.add(bow);
  }

  private buildHouse(index: number, playerId: string, nickname: string): HouseEntry {
    const angle = (index / HOUSE_SLOTS) * Math.PI * 2;
    const hx = Math.cos(angle) * HOUSE_RX;
    const hz = Math.sin(angle) * HOUSE_RZ;
    const ry = Math.atan2(-hx, -hz);
    const group = new THREE.Group();
    group.position.set(hx, 0, hz);
    group.rotation.y = ry;

    const bodyColor = HOUSE_PASTELS[index % HOUSE_PASTELS.length];
    const roofColor = ROOFS[index % ROOFS.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.6, 3.4), new THREE.MeshLambertMaterial({ color: bodyColor }));
    body.position.y = 1.3;
    body.castShadow = true;
    group.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.9, 4), new THREE.MeshLambertMaterial({ color: roofColor }));
    roof.position.y = 3.55;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(3.04, 0.35, 4), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
    roofSnow.position.y = 4.35;
    roofSnow.rotation.y = Math.PI / 4;
    group.add(roofSnow);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.5, 0.12), new THREE.MeshLambertMaterial({ color: 0x5c3a21 }));
    door.position.set(0, 0.75, 1.72);
    group.add(door);
    for (const wx of [-1.15, 1.15]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.1), new THREE.MeshLambertMaterial({ color: 0xffe1a8, emissive: 0xffaa33 }));
      win.position.set(wx, 1.6, 1.72);
      group.add(win);
    }
    const sign = makeNameSprite(nickname);
    sign.position.y = 3.2;
    sign.scale.set(1.9, 0.48, 1);
    group.add(sign);

    const exteriorGroup = new THREE.Group();
    group.add(exteriorGroup);
    this.villageScene.add(group);

    const forwardX = Math.sin(ry);
    const forwardZ = Math.cos(ry);
    const doorWorld = new THREE.Vector3(hx + forwardX * 2.4, 0, hz + forwardZ * 2.4);
    return { playerId, nickname, index, group, exteriorGroup, worldPos: new THREE.Vector3(hx, 0, hz), ry, door: doorWorld };
  }

  private rebuildExterior(house: HouseEntry, items: PlacedItemT[]) {
    for (const child of [...house.exteriorGroup.children]) {
      child.removeFromParent();
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.area !== "exterior") continue;
      const mesh = buildItemMesh(this.shapeOf(item.item_id));
      mesh.position.set(item.x, 0, item.z);
      mesh.rotation.y = item.rot_y;
      mesh.userData.itemIndex = i;
      mesh.traverse((o) => {
        o.userData.itemIndex = i;
      });
      house.exteriorGroup.add(mesh);
    }
  }

  private rebuildInteriorIfNeeded(ownerId: string) {
    if (this.interiorOwnerId === ownerId && this.interiorFurniture) return;
    this.rebuildInterior(ownerId, this.layouts.get(ownerId) ?? []);
  }

  private rebuildInterior(ownerId: string, items: PlacedItemT[]) {
    if (this.interiorFurniture) {
      this.interiorFurniture.removeFromParent();
      this.interiorFurniture = null;
    }
    this.interiorOwnerId = ownerId;
    const group = new THREE.Group();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.area !== "interior") continue;
      const mesh = buildItemMesh(this.shapeOf(item.item_id));
      mesh.position.set(item.x, 0, item.z);
      mesh.rotation.y = item.rot_y;
      mesh.userData.itemIndex = i;
      mesh.traverse((o) => {
        o.userData.itemIndex = i;
      });
      group.add(mesh);
    }
    this.interiorFurniture = group;
    this.interiorScene.add(group);
  }

  private shapeOf(itemId: string): string {
    // Shapes mirror backend/lib/catalog.py; unknown ids render the fallback box.
    return ITEM_SHAPES[itemId] ?? "unknown";
  }

  private makeGhost(itemId: string): THREE.Group {
    const g = buildItemMesh(this.shapeOf(itemId));
    g.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.material) {
        const mat = (mesh.material as THREE.MeshLambertMaterial).clone();
        mat.transparent = true;
        mat.opacity = 0.45;
        mat.depthWrite = false;
        mesh.material = mat;
      }
    });
    return g;
  }

  // ================= input =================

  private attachListeners() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("mousemove", this.onMouseMove);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("click", this.onCanvasClick);
    const parent = this.canvas.parentElement;
    if (parent) {
      this.ro = new ResizeObserver(this.resize);
      this.ro.observe(parent);
    }
  }

  private detachListeners() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("click", this.onCanvasClick);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.controlsEnabled) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    this.keys.add(e.code);
    if (e.code === "Space") {
      input.jump = true;
      e.preventDefault();
    }
    if (e.code === "KeyE") input.interact = true;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === this.canvas && this.controlsEnabled) {
      input.lookDX += e.movementX;
      input.lookDY += e.movementY;
    }
  };

  private onCanvasClick = () => {
    if (this.isTouch || this.placing || this.deleteMode || !this.controlsEnabled) return;
    if (document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock();
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.placing || this.deleteMode) {
      // touch + desktop placement/deletion both flow through here
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      if (this.placing) this.tryPlace();
      else this.tryDelete();
      return;
    }
    if (this.isTouch) return;
  };

  private worldFromPointer(): THREE.Vector3 | null {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    return hit;
  }

  private tryPlace() {
    if (!this.placing || !this.me) return;
    const hit = this.worldFromPointer();
    if (!hit) return;
    if (this.area === "village") {
      const myHouse = [...this.houses.values()].find((h) => h.playerId === this.me!.id);
      if (!myHouse) return;
      const dx = hit.x - myHouse.worldPos.x;
      const dz = hit.z - myHouse.worldPos.z;
      if (Math.hypot(dx, dz) > 9) return;
      const [lx, lz] = rotateY(dx, dz, -myHouse.ry);
      const x = clampSnap(lx, EXTERIOR_BOUND);
      const z = clampSnap(lz, EXTERIOR_BOUND);
      this.cb.onPlace({ item_id: this.placing, x, z, area: "exterior" });
    } else {
      const x = clampSnap(hit.x, INTERIOR_BOUND);
      const z = clampSnap(hit.z, INTERIOR_BOUND);
      this.cb.onPlace({ item_id: this.placing, x, z, area: "interior" });
    }
  }

  private tryDelete() {
    if (!this.me) return;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const target = this.area === "village"
      ? [...this.houses.values()].find((h) => h.playerId === this.me!.id)?.exteriorGroup
      : this.interiorFurniture;
    if (!target) return;
    const hits = this.raycaster.intersectObjects(target.children, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj && obj.userData.itemIndex === undefined) obj = obj.parent;
      if (obj && obj.userData.itemIndex !== undefined) {
        this.cb.onRemove(obj.userData.itemIndex as number);
        return;
      }
    }
  }

  private findItemRoot(index: number): THREE.Object3D | null {
    const target = this.area === "village"
      ? [...this.houses.values()].find((h) => h.playerId === this.me?.id)?.exteriorGroup
      : this.interiorFurniture;
    if (!target) return null;
    return target.children.find((c) => c.userData.itemIndex === index) ?? null;
  }

  private updateSelectRing() {
    if (this.selected === null) {
      this.selectRing.visible = false;
      return;
    }
    const root = this.findItemRoot(this.selected);
    if (!root) {
      this.selectRing.visible = false;
      return;
    }
    this.selectRing.visible = true;
    this.selectRing.position.set(root.position.x, 0.04, root.position.z);
  }

  private cancelEditState() {
    this.placing = null;
    this.ghost?.removeFromParent();
    this.ghost = null;
    this.selected = null;
    this.selectRing.visible = false;
  }

  // ================= per-frame updates =================

  private activeScene(): THREE.Scene {
    return this.area === "village" ? this.villageScene : this.interiorScene;
  }

  private updateLocal(dt: number) {
    const canMove = this.controlsEnabled;
    const kx = canMove
      ? ((this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0) - (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0))
      : 0;
    const kz = canMove
      ? ((this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0) - (this.keys.has("KeyS") || this.keys.has("ArrowDown") ? 1 : 0))
      : 0;
    const mx = kx !== 0 ? kx : canMove ? input.moveX : 0;
    const mz = kz !== 0 ? kz : canMove ? input.moveZ : 0;
    const running = canMove && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || input.run);

    let vx = 0;
    let vz = 0;
    if (mx !== 0 || mz !== 0) {
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      vx = fx * mz + rx * mx;
      vz = fz * mz + rz * mx;
      const len = Math.hypot(vx, vz);
      if (len > 1) {
        vx /= len;
        vz /= len;
      }
      const speed = running ? RUN_SPEED : WALK_SPEED;
      vx *= speed * dt;
      vz *= speed * dt;
      this.local.rotation.y = Math.atan2(vx, vz);
    }

    let nx = this.local.position.x + vx;
    let nz = this.local.position.z + vz;

    // collisions: simple circle push-out
    for (const c of this.colliders) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const dist = Math.hypot(dx, dz);
      const min = c.r + 0.45;
      if (dist < min && dist > 0.0001) {
        nx = c.x + (dx / dist) * min;
        nz = c.z + (dz / dist) * min;
      }
    }
    if (this.area === "village") {
      const r = Math.hypot(nx, nz);
      if (r > WORLD_R) {
        nx = (nx / r) * WORLD_R;
        nz = (nz / r) * WORLD_R;
      }
    } else {
      nx = Math.max(-INTERIOR_BOUND, Math.min(INTERIOR_BOUND, nx));
      nz = Math.max(-INTERIOR_BOUND - 0.4, Math.min(INTERIOR_BOUND, nz));
    }
    this.local.position.x = nx;
    this.local.position.z = nz;

    // jump / gravity
    if (input.jump && this.localY <= 0.001) {
      this.localVY = JUMP_V;
    }
    this.localY += this.localVY * dt;
    this.localVY -= GRAVITY * dt;
    if (this.localY < 0) {
      this.localY = 0;
      this.localVY = 0;
    }
    input.jump = false;

    const moving = mx !== 0 || mz !== 0;
    this.localAnim = this.localY > 0.05 ? "jump" : moving ? (running ? "run" : "walk") : "idle";
    const t = this.clock.elapsedTime;
    const bob = moving && this.localY <= 0.05 ? Math.abs(Math.sin(t * 9)) * 0.07 : 0;
    this.local.position.y = this.localY + bob;

    if (this.area === "village") this.lastVillagePos.set(nx, 0, nz);
  }

  private updateCamera(dt: number) {
    this.yaw -= input.lookDX * 0.0026;
    this.pitch = Math.max(-0.25, Math.min(1.05, this.pitch - input.lookDY * 0.0022));
    input.lookDX = 0;
    input.lookDY = 0;

    const dist = this.area === "village" ? 9 : 6.4;
    const tx = this.local.position.x;
    const ty = this.local.position.y + 1.7;
    const tz = this.local.position.z;
    const pc = Math.cos(this.pitch);
    const px = tx + Math.sin(this.yaw) * pc * dist;
    const pz = tz + Math.cos(this.yaw) * pc * dist;
    const py = ty + Math.sin(this.pitch) * dist;
    const k = 1 - Math.exp(-14 * dt);
    this.camera.position.x += (px - this.camera.position.x) * k;
    this.camera.position.y += (py - this.camera.position.y) * k;
    this.camera.position.z += (pz - this.camera.position.z) * k;
    this.camera.lookAt(tx, ty, tz);
  }

  private updateRemotes(dt: number) {
    const k = 1 - Math.exp(-12 * dt);
    for (const [id, entry] of this.remotes) {
      const visible = entry.area === this.area;
      entry.group.visible = visible;
      if (!visible) continue;
      entry.group.position.x += (entry.target.x - entry.group.position.x) * k;
      entry.group.position.z += (entry.target.z - entry.group.position.z) * k;
      let d = entry.targetRy - entry.group.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      entry.group.rotation.y += d * k;
      const t = this.clock.elapsedTime;
      const bob = entry.anim !== "idle" ? Math.abs(Math.sin(t * 9 + id.length)) * 0.07 : 0;
      entry.group.position.y = bob;
    }
  }

  private updateSnow(dt: number, t: number) {
    if (!this.snow) return;
    const pos = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < this.snowVel.length; i++) {
      arr[i * 3 + 1] -= this.snowVel[i] * dt;
      arr[i * 3] += Math.sin(t * 0.6 + i) * 0.35 * dt;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 28;
    }
    pos.needsUpdate = true;
  }

  private updateGhost() {
    if (!this.ghost || !this.placing) return;
    if (this.pointerNDC.x > 2) {
      this.ghost.visible = false;
      return;
    }
    const hit = this.worldFromPointer();
    if (!hit) {
      this.ghost.visible = false;
      return;
    }
    if (this.area === "village") {
      if (!this.me) return;
      const myHouse = [...this.houses.values()].find((h) => h.playerId === this.me.id);
      if (!myHouse) {
        this.ghost.visible = false;
        return;
      }
      const dx = hit.x - myHouse.worldPos.x;
      const dz = hit.z - myHouse.worldPos.z;
      if (Math.hypot(dx, dz) > 9) {
        this.ghost.visible = false;
        return;
      }
      const [lx, lz] = rotateY(dx, dz, -myHouse.ry);
      const [wx, wz] = rotateY(clampSnap(lx, EXTERIOR_BOUND), clampSnap(lz, EXTERIOR_BOUND), myHouse.ry);
      this.ghost.position.set(myHouse.worldPos.x + wx, 0, myHouse.worldPos.z + wz);
      this.ghost.rotation.y = myHouse.ry;
    } else {
      this.ghost.position.set(clampSnap(hit.x, INTERIOR_BOUND), 0, clampSnap(hit.z, INTERIOR_BOUND));
      this.ghost.rotation.y = 0;
    }
    this.ghost.visible = true;
  }

  private updatePrompt() {
    let next: PromptInfo | null = null;
    if (this.area === "village") {
      let best: HouseEntry | null = null;
      let bestDist = 3.6;
      for (const house of this.houses.values()) {
        const d = this.local.position.distanceTo(house.door);
        if (d < bestDist) {
          bestDist = d;
          best = house;
        }
      }
      if (best) next = { kind: "enter", playerId: best.playerId, nickname: best.nickname };
    } else {
      // near the interior exit door?
      const dx = this.local.position.x;
      const dz = this.local.position.z - 4.4;
      if (Math.hypot(dx, dz) < 1.7) next = { kind: "exit", playerId: "__exit__", nickname: "" };
    }
    const changed =
      (next === null) !== (this.prompt === null) ||
      (next !== null && this.prompt !== null &&
        (next.kind !== this.prompt.kind || next.playerId !== this.prompt.playerId));
    if (changed) {
      this.prompt = next;
      this.cb.onPrompt(next);
    }
    if (input.interact && next) {
      if (next.kind === "enter") this.enterHouse(next.playerId);
      else this.exitToVillage();
    }
    input.interact = false;
  }

  private sendMoveNow() {
    if (!this.me) return;
    this.cb.onMove({
      x: round2(this.local.position.x),
      z: round2(this.local.position.z),
      ry: round2(this.local.rotation.y),
      area: this.area,
      anim: this.localAnim,
    });
  }

  private sendMoveTick(dt: number) {
    this.moveTimer += dt;
    if (this.moveTimer >= 0.1) {
      this.moveTimer = 0;
      this.sendMoveNow();
    }
  }

  private applyQuality(tier: QualityTier) {
    const p = QUALITY_PARAMS[tier];
    this.renderer.setPixelRatio(Math.min(p.pixelRatio, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = p.shadows;
    this.dirLight.castShadow = p.shadows;
    if (this.dirLight.shadow) {
      this.dirLight.shadow.map?.dispose();
      this.dirLight.shadow.map = null as unknown as THREE.WebGLRenderTarget;
      this.dirLight.shadow.mapSize.set(p.shadowMapSize, p.shadowMapSize);
    }
    this.treeLight.visible = p.pointLights > 0;
    this.lampLights.forEach((l, i) => {
      l.visible = p.pointLights > i + 1;
    });
    this.buildSnow(p.snowCount);
    this.resize();
  }

  private resize = () => {
    const parent = this.canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private tick = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    this.updateLocal(dt);
    this.updateCamera(dt);
    this.updateRemotes(dt);
    if (this.area === "village") this.updateSnow(dt, t);
    this.updateGhost();
    this.updatePrompt();
    this.sendMoveTick(dt);
    this.renderer.render(this.activeScene(), this.camera);
  };
}

function clampSnap(v: number, bound: number): number {
  const snapped = Math.round(v * 2) / 2;
  return Math.max(-bound, Math.min(bound, snapped));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

// Mirrors backend/lib/catalog.py shapes (item_id -> shape key)
export const ITEM_SHAPES: Record<string, string> = {
  cot_cay_thong: "tree_big",
  cot_nguoi_tuyet: "snowman",
  cot_hop_qua: "gift",
  cot_den_phong: "lamp_post",
  cot_hang_rao: "fence",
  cot_keo_gay: "candy",
  cot_bang_ghe: "bench",
  cot_hop_thu: "mailbox",
  noi_giuong: "bed",
  noi_ban_go: "table",
  noi_ghe_go: "chair",
  noi_sofa: "sofa",
  noi_tham: "rug",
  noi_lo_suoi: "fireplace",
  noi_den: "floor_lamp",
  noi_ke_sach: "bookshelf",
  noi_cay_thong_nho: "tree_small",
  noi_banh_gung: "gingerbread",
};
