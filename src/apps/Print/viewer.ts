import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

export function create(host: HTMLElement, bytes: ArrayBuffer, triangles: number) {
  const scene = new THREE.Scene();
  const geometry = new STLLoader().parse(bytes);
  const material = new THREE.MeshStandardMaterial({
    color: 0x58c9da,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  let renderer: THREE.WebGLRenderer | undefined,
    controls: OrbitControls | undefined,
    observer: ResizeObserver | undefined;
  function dispose() {
    observer?.disconnect();
    controls?.dispose();
    geometry.dispose();
    material.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer?.domElement.remove();
  }
  try {
    if (geometry.attributes.position.count !== triangles * 3) throw new Error();
    geometry.center();
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const radius = geometry.boundingSphere?.radius;
    if (!radius || !Number.isFinite(radius)) throw new Error();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(1 / radius);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh, new THREE.HemisphereLight(0xffffff, 0x8999cc, 1.65));
    const light = new THREE.DirectionalLight(0xffffff, 2.4);
    light.position.set(3, 5, 4);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 100);
    camera.position.set(1.7, 1.6, 2.1);
    const draw = (renderer = new THREE.WebGLRenderer({ antialias: true }));
    draw.setPixelRatio(Math.min(2, window.devicePixelRatio));
    draw.setClearColor(0x102539);
    const canvas = draw.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Interaktive Modellvorschau');
    host.appendChild(canvas);
    const orbit = (controls = new OrbitControls(camera, canvas));
    orbit.minDistance = 0.15;
    orbit.maxDistance = 20;
    const render = () => draw.render(scene, camera);
    orbit.addEventListener('change', render);
    canvas.onkeydown = (e) => {
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
      const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
      if (dx || dy) {
        if (e.shiftKey) {
          const delta = new THREE.Vector3(dx, dy, 0).applyQuaternion(camera.quaternion).multiplyScalar(0.1);
          camera.position.add(delta);
          orbit.target.add(delta);
        } else {
          mesh.rotation.y += dx * 0.15;
          mesh.rotation.x += dy * 0.15;
        }
      } else if (['+', '-'].includes(e.key))
        camera.position
          .sub(orbit.target)
          .multiplyScalar(e.key === '+' ? 0.9 : 1.1)
          .add(orbit.target);
      else return;
      e.preventDefault();
      orbit.update();
      render();
    };
    observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      draw.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    });
    observer.observe(host);
    return {
      dispose,
      reset() {
        mesh.rotation.set(-Math.PI / 2, 0, 0);
        orbit.reset();
        render();
      },
    };
  } catch (e) {
    dispose();
    throw e;
  }
}
