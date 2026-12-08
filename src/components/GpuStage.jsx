import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

export default function GpuStage({
  sceneKey,
  setupScene,
  simState,
  telemetry = [],
  statusBadge = 'WEBGL2 GPU SIMULATION',
}) {
  const hostRef = useRef(null);
  const labelsContainerRef = useRef(null);
  const simStateRef = useRef(simState);
  simStateRef.current = simState;

  const [camPresets, setCamPresets] = useState([]);
  const [activeCamId, setActiveCamId] = useState('default');
  const activeCamRef = useRef('default');
  const camTargetRef = useRef(null);
  const [fps, setFps] = useState(60);

  const engineRef = useRef(null);
  const controllerRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#06080b');
    scene.fog = new THREE.FogExp2('#06080b', 0.011);

    const w = host.clientWidth || 800;
    const h = host.clientHeight || 560;
    const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 300);
    camera.position.set(0, 9, 16);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2.5;
    controls.maxDistance = 65;

    const hemi = new THREE.HemisphereLight('#cbd5e1', '#0f172a', 0.88);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.75);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 70;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#76b900', 0.55);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);

    engineRef.current = { scene, camera, renderer, controls, contentGroup };

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const nw = host.clientWidth || 800;
      const nh = host.clientHeight || 560;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(host);

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    let frames = 0;
    let fpsTimer = lastTime;
    const projVec = new THREE.Vector3();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      const elapsed = (now - startTime) / 1000;
      lastTime = now;

      frames++;
      if (now - fpsTimer >= 650) {
        setFps(Math.round((frames * 1000) / (now - fpsTimer)));
        frames = 0;
        fpsTimer = now;
      }

      if (camTargetRef.current) {
        const { pos, lookAt } = camTargetRef.current;
        camera.position.lerp(pos, 0.12);
        controls.target.lerp(lookAt, 0.12);
        if (camera.position.distanceTo(pos) < 0.06 && controls.target.distanceTo(lookAt) < 0.06) {
          camTargetRef.current = null;
        }
      }

      let anchors = [];
      if (controllerRef.current?.update) {
        anchors =
          controllerRef.current.update(dt, elapsed, simStateRef.current, activeCamRef.current, {
            camera,
            controls,
          }) || [];
      }

      if (!controllerRef.current?.lockControls) {
        controls.update();
      }

      renderer.render(scene, camera);

      const labelHost = labelsContainerRef.current;
      if (labelHost) {
        const cw = host.clientWidth;
        const ch = host.clientHeight;
        while (labelHost.children.length < anchors.length) {
          const el = document.createElement('div');
          el.className = 'label-3d';
          labelHost.appendChild(el);
        }
        while (labelHost.children.length > anchors.length) {
          labelHost.removeChild(labelHost.lastChild);
        }
        for (let i = 0; i < anchors.length; i++) {
          const a = anchors[i];
          const el = labelHost.children[i];
          if (a.visible === false) {
            el.style.display = 'none';
            continue;
          }
          projVec.set(a.x, a.y, a.z).project(camera);
          if (projVec.z > 1 || projVec.z < -1) {
            el.style.display = 'none';
            continue;
          }
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          el.style.display = 'block';
          el.style.left = `${sx.toFixed(1)}px`;
          el.style.top = `${sy.toFixed(1)}px`;
          if (el.textContent !== a.text) el.textContent = a.text;
          el.style.borderLeftColor = a.color || '#76b900';
          el.style.color = a.textColor || '#e2e8f0';
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      disposeObject3D(contentGroup);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !setupScene) return;

    disposeObject3D(eng.contentGroup);
    while (eng.contentGroup.children.length > 0) {
      eng.contentGroup.remove(eng.contentGroup.children[0]);
    }
    eng.scene.fog = new THREE.FogExp2('#06080b', 0.011);

    const ctrl = setupScene({
      THREE,
      group: eng.contentGroup,
      scene: eng.scene,
      camera: eng.camera,
      controls: eng.controls,
    });
    controllerRef.current = ctrl;

    const presets = ctrl?.cameras || [
      { id: 'default', label: 'CAM 01 // 3D ORBIT', pos: [0, 9, 16], lookAt: [0, 1, 0] },
    ];
    setCamPresets(presets);
    const first = presets[0];
    setActiveCamId(first.id);
    activeCamRef.current = first.id;
    eng.controls.enabled = !first.lockOrbit;
    controllerRef.current.lockControls = Boolean(first.lockOrbit);
    if (!first.dynamic) {
      eng.camera.position.set(...first.pos);
      eng.controls.target.set(...first.lookAt);
      eng.controls.update();
    }
    camTargetRef.current = null;
  }, [sceneKey, setupScene]);

  const selectCamera = (preset) => {
    setActiveCamId(preset.id);
    activeCamRef.current = preset.id;
    const eng = engineRef.current;
    if (!eng) return;
    eng.controls.enabled = !preset.lockOrbit;
    if (controllerRef.current) controllerRef.current.lockControls = Boolean(preset.lockOrbit);
    if (!preset.dynamic && preset.pos && preset.lookAt) {
      camTargetRef.current = {
        pos: new THREE.Vector3(...preset.pos),
        lookAt: new THREE.Vector3(...preset.lookAt),
      };
    } else {
      camTargetRef.current = null;
    }
  };

  return (
    <div className="gpu-viewport-col">
      <div className="gpu-canvas-host" ref={hostRef}>
        <div
          ref={labelsContainerRef}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
        />

        <div className="gpu-hud-top">
          <div className="gpu-hud-chip">
            <span className="hud-indicator" />
            <span style={{ fontWeight: 700, color: '#f8fafc' }}>{statusBadge}</span>
            <span style={{ color: '#64748b' }}>|</span>
            <span style={{ color: '#94a3b8' }}>WEBGL2 · {fps} FPS</span>
            <span style={{ color: '#64748b' }}>|</span>
            <span style={{ color: '#64748b' }}>DRAG: ORBIT · SCROLL: ZOOM</span>
          </div>

          {camPresets.length > 1 && (
            <div className="gpu-cam-bar">
              {camPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`cam-btn ${activeCamId === p.id ? 'active' : ''}`}
                  onClick={() => selectCamera(p)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {telemetry.length > 0 && (
          <div className="gpu-hud-bottom">
            <div className="gpu-telemetry-bar">
              {telemetry.map((t, idx) => (
                <div key={idx} className="tele-item">
                  <span className="tele-label">{t.label}</span>
                  <span className="tele-val" style={{ color: t.color || '#f8fafc' }}>
                    {t.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
