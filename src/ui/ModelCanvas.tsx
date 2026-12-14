"use client";
/* eslint-disable @next/next/no-img-element -- Locally optimized WebP model posters in a static export. */

import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping, AmbientLight, Box3, Color, DirectionalLight,
  Mesh, PerspectiveCamera, PMREMGenerator, Scene, Sphere, Vector3, WebGLRenderer,
} from "three";
import type { Material, Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import styles from "./ModelInspect.module.css";

type Status = "loading" | "ready" | "fallback";
type ViewControls = { turn: (amount: number) => void; zoom: (factor: number) => void; reset: () => void };

function releaseModel(root: Object3D) {
  const materials = new Set<Material>();
  root.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
      const m: Material[] = Array.isArray(node.material) ? node.material : [node.material];
      m.forEach((item) => materials.add(item));
    }
  });
  for (const material of materials) material.dispose();
}

export default function ModelCanvas({ url, poster, name }: { url: string; poster: string; name: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const api = useRef<ViewControls | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const host = viewport.current;
    if (!host) return;
    let stopped = false;
    const abort = new AbortController();
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      const task = window.setTimeout(() => setStatus("fallback"), 0);
      return () => window.clearTimeout(task);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setClearColor(new Color("#f8f3e7"), 0);
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(34, 1, 0.05, 1000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = false;
    controls.rotateSpeed = 0.8;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.78;

    const pmrem = new PMREMGenerator(renderer);
    let environment: ReturnType<PMREMGenerator["fromScene"]> | null = null;
    const warm = new DirectionalLight("#fff1d6", 1.55);
    warm.position.set(-4, 6, 5);
    scene.add(warm);
    const fill = new DirectionalLight("#cce4ff", 1.05);
    fill.position.set(4, 3, -3);
    scene.add(fill, new AmbientLight("#fff9ea", 0.45));
    let loaded: Object3D | null = null;
    let fitted = false;
    const sphere = new Sphere(new Vector3(), 1);
    const direction = new Vector3(0.56, 0.39, 1).normalize();
    const render = () => {
      if (!stopped) renderer.render(scene, camera);
    };
    const syncSize = (): boolean => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return false;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      return true;
    };
    const fit = () => {
      if (stopped) return;
      const aspect = camera.aspect;
      const vFov = camera.fov * Math.PI / 180;
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
      const distance = sphere.radius * 1.02 / Math.sin(Math.min(vFov,hFov) / 2);
      controls.target.copy(sphere.center);
      camera.position.copy(sphere.center).addScaledVector(direction, distance);
      controls.minDistance = sphere.radius * 1.35;
      controls.maxDistance = distance * 2.8;
      camera.near = Math.max(sphere.radius / 100, 0.01);
      camera.far = Math.max(100, distance * 12);
      fitted = true;
      camera.updateProjectionMatrix();
      controls.update();
      render();
    };
    const resize = () => {
      if (stopped || !syncSize()) return;
      if (loaded) {
        if (!fitted) fit();
        else render();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener("change", render);
    const handleLost = (event: Event) => { event.preventDefault(); if (!stopped) setStatus("fallback"); };
    renderer.domElement.addEventListener("webglcontextlost", handleLost);
    resize();

    api.current = {
      turn(amount) {
        const relative = camera.position.clone().sub(controls.target);
        relative.applyAxisAngle(new Vector3(0, 1, 0), amount);
        camera.position.copy(controls.target).add(relative);
        controls.update();
        render();
      },
      zoom(factor) {
        const relative = camera.position.clone().sub(controls.target);
        const len = Math.max(controls.minDistance, Math.min(controls.maxDistance, relative.length() * factor));
        camera.position.copy(controls.target).add(relative.setLength(len));
        controls.update();
        render();
      },
      reset: fit,
    };

    async function load() {
      try {
        const response = await fetch(url, { signal: abort.signal });
        if (!response.ok) throw new Error("Model unavailable");
        const bytes = await response.arrayBuffer();
        if (stopped) return;
        const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
        const model = await loader.parseAsync(bytes, url.slice(0, url.lastIndexOf("/") + 1));
        if (stopped) {
          releaseModel(model.scene);
          return;
        }
        loaded = model.scene;
        scene.add(loaded);
        new Box3().setFromObject(loaded).getBoundingSphere(sphere);
        if (!(sphere.radius > 0) || !Number.isFinite(sphere.radius)) throw new Error("Empty model");
        const studio = new RoomEnvironment();
        try {
          environment = pmrem.fromScene(studio, 0.04);
          scene.environment = environment.texture;
          scene.environmentIntensity = 0.85;
        } finally {
          studio.dispose();
        }
        if (syncSize()) fit();
        setStatus("ready");
      } catch {
        if (!stopped) setStatus("fallback");
      }
    }
    void load();

    return () => {
      stopped = true;
      abort.abort();
      api.current = null;
      observer.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", handleLost);
      if (loaded) releaseModel(loaded);
      environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [url]);

  const ready = status === "ready";
  return (
    <>
      <div className={styles.viewport}>
        <div className={styles.stage} role="img" aria-label={`${name} 입체 모형`}>
          {status !== "ready" ? <img className={styles.fallback} src={poster} alt="" /> : null}
          <div ref={viewport} className={styles.canvas} style={{ visibility: ready ? "visible" : "hidden" }} />
        </div>
        {status !== "ready" ? <span className={styles.status} role="status">{status === "loading" ? "모형을 불러오는 중…" : "이 기기에서는 모형 그림으로 보여 드려요."}</span> : null}
      </div>
      {ready ? (
        <div className={styles.controls} aria-label="모형 조작">
          <button type="button" aria-label="왼쪽으로 회전" onClick={() => api.current?.turn(-Math.PI / 6)}>↶</button>
          <button type="button" aria-label="오른쪽으로 회전" onClick={() => api.current?.turn(Math.PI / 6)}>↷</button>
          <button type="button" aria-label="축소" onClick={() => api.current?.zoom(1.25)}>−</button>
          <button type="button" aria-label="확대" onClick={() => api.current?.zoom(0.8)}>+</button>
          <button type="button" className={styles.reset} onClick={() => api.current?.reset()}>처음 위치</button>
        </div>
      ) : null}
    </>
  );
}
