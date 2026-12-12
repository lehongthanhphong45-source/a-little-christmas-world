// Small rotating 3D avatar preview used in the character creator (Lobby).

import * as THREE from "three";
import type { AvatarT } from "@/lib/types";
import { buildAvatar } from "./avatar";

export function mountAvatarPreview(canvas: HTMLCanvasElement, avatar: AvatarT): () => void {
  const w = canvas.clientWidth || 220;
  const h = canvas.clientHeight || 260;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 30);
  camera.position.set(0.4, 1.35, 3.9);
  camera.lookAt(0, 0.95, 0);
  scene.add(new THREE.HemisphereLight(0xfff2dd, 0x22304a, 1.4));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6);
  dl.position.set(2, 4, 3);
  scene.add(dl);

  const group = buildAvatar(avatar);
  scene.add(group);

  let raf = 0;
  let disposed = false;
  const loop = () => {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    group.rotation.y += 0.012;
    renderer.render(scene, camera);
  };
  loop();

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
    renderer.dispose();
  };
}
