// Procedural low-poly avatar builder (three.js). No model files — everything is
// primitives so the whole 3D layer stays tiny for low-end devices.

import * as THREE from "three";

export interface AvatarConfig {
  body_color: string;
  hat: string; // santa | beanie | elf
}

const SKIN = 0xffd9b3;

export function buildAvatar(avatar: AvatarConfig, name?: string): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = new THREE.Color(avatar.body_color || "#C81E1E");
  const bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });
  const skinMat = new THREE.MeshLambertMaterial({ color: SKIN });

  const legGeo = new THREE.BoxGeometry(0.16, 0.35, 0.18);
  const legMat = new THREE.MeshLambertMaterial({ color: 0x27364b });
  const legL = new THREE.Mesh(legGeo, legMat);
  legL.position.set(-0.14, 0.175, 0);
  g.add(legL);
  const legR = new THREE.Mesh(legGeo, legMat);
  legR.position.set(0.14, 0.175, 0);
  g.add(legR);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.78, 12), bodyMat);
  torso.position.y = 0.74;
  g.add(torso);

  const armGeo = new THREE.BoxGeometry(0.12, 0.55, 0.14);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  armL.position.set(-0.45, 0.86, 0);
  g.add(armL);
  const armR = new THREE.Mesh(armGeo, bodyMat);
  armR.position.set(0.45, 0.86, 0);
  g.add(armR);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), skinMat);
  head.position.y = 1.44;
  g.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.035, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x202020 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.11, 1.49, 0.28);
  g.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.11, 1.49, 0.28);
  g.add(eyeR);

  const scarf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.11, 12),
    new THREE.MeshLambertMaterial({ color: 0x1e4b38 })
  );
  scarf.position.y = 1.17;
  g.add(scarf);

  const white = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  if (avatar.hat === "beanie") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xffd166 }));
    cap.position.y = 1.5;
    g.add(cap);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), white);
    pom.position.y = 1.88;
    g.add(pom);
  } else if (avatar.hat === "elf") {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 10),
      new THREE.MeshLambertMaterial({ color: 0x2e8b57 }));
    cone.position.y = 1.86;
    g.add(cone);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 12), white);
    brim.position.y = 1.62;
    g.add(brim);
  } else {
    // santa (default)
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 12),
      new THREE.MeshLambertMaterial({ color: 0xc81e1e }));
    cone.position.y = 1.85;
    cone.rotation.z = 0.18;
    g.add(cone);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 12), white);
    brim.position.y = 1.63;
    g.add(brim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), white);
    pom.position.set(0.1, 2.06, 0);
    g.add(pom);
  }

  if (name) g.add(makeNameSprite(name));
  return g;
}

const spriteCache = new Map<string, THREE.SpriteMaterial>();

export function makeNameSprite(name: string): THREE.Sprite {
  const cached = spriteCache.get(name);
  const material =
    cached ??
    (() => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "rgba(8,17,29,0.85)";
      const r = 14;
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, r);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,209,102,0.55)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 26px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(name.slice(0, 14), 128, 33, 224);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, depthWrite: false });
      spriteCache.set(name, mat);
      return mat;
    })();
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.0, 0.5, 1);
  sprite.position.y = 2.35;
  return sprite;
}
