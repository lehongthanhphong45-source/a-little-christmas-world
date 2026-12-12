// Procedural mesh builders for every free catalog item (lib/catalog.py).
// Shapes are simple primitives with Lambert materials — cheap on integrated GPUs.

import * as THREE from "three";

type ColorLike = number | string;

function mat(color: ColorLike, emissive?: number): THREE.MeshLambertMaterial {
  return emissive
    ? new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(emissive) })
    : new THREE.MeshLambertMaterial({ color });
}

function box(g: THREE.Group, w: number, h: number, d: number, color: ColorLike,
             x: number, y: number, z: number, emissive?: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, emissive));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function cyl(g: THREE.Group, rTop: number, rBot: number, h: number, color: ColorLike,
             x: number, y: number, z: number, seg = 12, emissive?: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat(color, emissive));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function sphere(g: THREE.Group, r: number, color: ColorLike,
                x: number, y: number, z: number, emissive?: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(color, emissive));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function cone(g: THREE.Group, r: number, h: number, color: ColorLike,
              x: number, y: number, z: number, seg = 10, emissive?: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color, emissive));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

const GOLD = 0xffd166;
const WOOD = 0x8b5e3c;
const WOOD_DARK = 0x6b4a2f;
const SNOW = 0xf8fafc;
const RED = 0xc81e1e;
const GREEN = 0x2e8b57;
const PINE = 0x1e6b3a;

function christmasTree(g: THREE.Group, scale: number): void {
  cyl(g, 0.16 * scale, 0.24 * scale, 1.0 * scale, WOOD_DARK, 0, 0.5 * scale, 0);
  cone(g, 1.25 * scale, 1.7 * scale, PINE, 0, 1.6 * scale, 0);
  cone(g, 0.95 * scale, 1.5 * scale, GREEN, 0, 2.5 * scale, 0);
  cone(g, 0.62 * scale, 1.2 * scale, PINE, 0, 3.35 * scale, 0);
  sphere(g, 0.14 * scale, GOLD, 0, 4.05 * scale, 0, 0xffcc55);
  const bulbs: Array<[number, number, number]> = [
    [0.7, 1.7, 0.4], [-0.6, 1.9, -0.5], [0.45, 2.7, -0.3], [-0.4, 2.9, 0.4],
    [0.2, 3.6, 0.2], [-0.2, 3.5, -0.25],
  ];
  const colors = [0xff6b6b, 0x64d2ff, 0xffd166, 0xff9f1c];
  bulbs.forEach(([bx, by, bz], i) => {
    sphere(g, 0.07 * scale, colors[i % colors.length], bx * scale, by * scale, bz * scale, colors[i % colors.length]);
  });
}

export function buildItemMesh(shape: string): THREE.Group {
  const g = new THREE.Group();
  switch (shape) {
    case "tree_big":
      christmasTree(g, 1);
      break;
    case "tree_small":
      christmasTree(g, 0.42);
      break;
    case "snowman": {
      sphere(g, 0.5, SNOW, 0, 0.5, 0);
      sphere(g, 0.37, SNOW, 0, 1.18, 0);
      sphere(g, 0.27, SNOW, 0, 1.72, 0);
      const nose = cone(g, 0.06, 0.3, 0xff9f1c, 0, 1.74, 0.3);
      nose.rotation.x = Math.PI / 2;
      sphere(g, 0.035, 0x202020, -0.09, 1.82, 0.24);
      sphere(g, 0.035, 0x202020, 0.09, 1.82, 0.24);
      cyl(g, 0.2, 0.2, 0.05, 0x202020, 0, 1.95, 0);
      cyl(g, 0.13, 0.15, 0.24, 0x202020, 0, 2.05, 0);
      break;
    }
    case "gift": {
      box(g, 0.8, 0.7, 0.8, RED, 0, 0.35, 0);
      box(g, 0.84, 0.14, 0.16, GOLD, 0, 0.35, 0);
      box(g, 0.16, 0.14, 0.84, GOLD, 0, 0.35, 0);
      sphere(g, 0.1, GOLD, 0, 0.74, 0);
      break;
    }
    case "lamp_post": {
      cyl(g, 0.05, 0.09, 2.3, 0x27364b, 0, 1.15, 0);
      sphere(g, 0.22, 0xffe1a8, 0, 2.35, 0, 0xffaa33);
      cone(g, 0.26, 0.24, 0x27364b, 0, 2.6, 0);
      break;
    }
    case "fence": {
      [-0.55, 0, 0.55].forEach((x) => box(g, 0.09, 0.72, 0.09, SNOW, x, 0.36, 0));
      box(g, 1.3, 0.08, 0.06, SNOW, 0, 0.5, 0.03);
      box(g, 1.3, 0.08, 0.06, SNOW, 0, 0.26, 0.03);
      break;
    }
    case "candy": {
      cyl(g, 0.07, 0.07, 1.15, SNOW, 0, 0.575, 0);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 14, Math.PI), mat(RED));
      hook.position.set(0, 1.15, 0);
      hook.rotation.y = Math.PI / 2;
      g.add(hook);
      break;
    }
    case "bench": {
      box(g, 1.25, 0.09, 0.42, WOOD, 0, 0.46, 0);
      box(g, 1.25, 0.42, 0.07, WOOD, 0, 0.78, -0.18);
      box(g, 1.25, 0.05, 0.42, SNOW, 0, 0.53, 0);
      box(g, 0.09, 0.46, 0.4, WOOD_DARK, -0.55, 0.23, 0);
      box(g, 0.09, 0.46, 0.4, WOOD_DARK, 0.55, 0.23, 0);
      break;
    }
    case "mailbox": {
      box(g, 0.09, 0.95, 0.09, WOOD_DARK, 0, 0.475, 0);
      box(g, 0.36, 0.26, 0.26, RED, 0, 1.05, 0);
      box(g, 0.05, 0.18, 0.05, GOLD, 0.22, 1.28, 0);
      break;
    }
    case "bed": {
      box(g, 1.05, 0.28, 1.9, WOOD_DARK, 0, 0.22, 0);
      box(g, 0.98, 0.16, 1.8, SNOW, 0, 0.45, 0);
      box(g, 0.55, 0.12, 0.32, 0xffffff, 0, 0.57, -0.62);
      box(g, 0.98, 0.1, 1.0, RED, 0, 0.56, 0.35);
      break;
    }
    case "table": {
      box(g, 1.2, 0.08, 0.85, WOOD, 0, 0.74, 0);
      [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.32], [0.5, 0.32]].forEach(([x, z]) =>
        box(g, 0.09, 0.74, 0.09, WOOD_DARK, x, 0.37, z));
      break;
    }
    case "chair": {
      box(g, 0.52, 0.07, 0.52, WOOD, 0, 0.46, 0);
      box(g, 0.52, 0.58, 0.07, WOOD, 0, 0.78, -0.22);
      [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([x, z]) =>
        box(g, 0.07, 0.46, 0.07, WOOD_DARK, x, 0.23, z));
      break;
    }
    case "sofa": {
      box(g, 1.6, 0.38, 0.85, 0x7a4f9e, 0, 0.32, 0);
      box(g, 1.6, 0.6, 0.22, 0x7a4f9e, 0, 0.8, -0.32);
      box(g, 0.22, 0.4, 0.85, 0x6a4188, -0.7, 0.62, 0);
      box(g, 0.22, 0.4, 0.85, 0x6a4188, 0.7, 0.62, 0);
      box(g, 0.68, 0.14, 0.66, 0x8f62b5, -0.36, 0.58, 0.05);
      box(g, 0.68, 0.14, 0.66, 0x8f62b5, 0.36, 0.58, 0.05);
      break;
    }
    case "rug": {
      cyl(g, 1.15, 1.15, 0.02, 0xa63a4b, 0, 0.012, 0, 24);
      cyl(g, 0.85, 0.85, 0.02, GOLD, 0, 0.022, 0, 24);
      cyl(g, 0.5, 0.5, 0.02, 0x1e4b38, 0, 0.03, 0, 24);
      break;
    }
    case "fireplace": {
      box(g, 1.7, 1.5, 0.62, 0x8a4a3a, 0, 0.75, -0.2);
      box(g, 0.95, 0.75, 0.1, 0x1a1210, 0, 0.55, 0.13);
      box(g, 1.8, 0.12, 0.75, SNOW, 0, 1.55, -0.2);
      sphere(g, 0.16, 0xff9f1c, -0.15, 0.4, 0.18, 0xff7711);
      sphere(g, 0.13, 0xffd166, 0.12, 0.38, 0.18, 0xffaa33);
      break;
    }
    case "floor_lamp": {
      cyl(g, 0.24, 0.3, 0.07, 0x27364b, 0, 0.035, 0);
      cyl(g, 0.04, 0.04, 1.35, 0x27364b, 0, 0.73, 0);
      cone(g, 0.34, 0.42, 0xffe1a8, 0, 1.6, 0, 12, 0xffaa33);
      break;
    }
    case "bookshelf": {
      box(g, 1.05, 1.7, 0.36, WOOD_DARK, 0, 0.85, 0);
      [0.45, 0.85, 1.25].forEach((y) => box(g, 0.92, 0.05, 0.3, WOOD, 0, y, 0.02));
      const bookColors = [RED, GOLD, GREEN, 0x64d2ff, 0xff9f1c];
      let bx = -0.38;
      for (let shelf = 0; shelf < 3; shelf++) {
        for (let i = 0; i < 5; i++) {
          box(g, 0.09, 0.3, 0.22, bookColors[(shelf + i) % bookColors.length], bx + i * 0.1, 0.62 + shelf * 0.4, 0.02);
        }
      }
      break;
    }
    case "gingerbread": {
      sphere(g, 0.16, 0xa5713d, 0, 0.86, 0);
      box(g, 0.3, 0.4, 0.13, 0xa5713d, 0, 0.48, 0);
      box(g, 0.34, 0.09, 0.11, 0xa5713d, -0.28, 0.56, 0);
      box(g, 0.34, 0.09, 0.11, 0xa5713d, 0.28, 0.56, 0);
      box(g, 0.12, 0.09, 0.11, 0xa5713d, -0.1, 0.16, 0);
      box(g, 0.12, 0.09, 0.11, 0xa5713d, 0.1, 0.16, 0);
      sphere(g, 0.03, 0xffffff, -0.06, 0.9, 0.14);
      sphere(g, 0.03, 0xffffff, 0.06, 0.9, 0.14);
      break;
    }
    default: {
      // Unknown shape (future catalog additions): visible red placeholder.
      box(g, 0.5, 0.5, 0.5, RED, 0, 0.25, 0);
      break;
    }
  }
  return g;
}
