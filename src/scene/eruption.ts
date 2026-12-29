import * as THREE from "three";
import { mulberry32, range } from "./rand";

export const ERUPTION_SECONDS = 7;

export function buildEruption(crater: number) {
  const group = new THREE.Group();
  group.name = "volcano eruption";
  group.visible = false;
  const rng = mulberry32(145);
  const dummy = new THREE.Object3D();
  const shade = new THREE.Color();
  const flame = new THREE.Color("#ff3514");
  const whiteHot = new THREE.Color("#fff2a0");
  const ash = new THREE.Color("#3b3056");
  const pinkAsh = new THREE.Color("#83516d");
  const cinder = new THREE.Color("#c92216");

  const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
  const fireGeo = cloudGeo.clone();
  const firePositions = fireGeo.attributes.position!;
  const gradients: number[] = [];
  for (let i = 0; i < firePositions.count; i++) {
    const height = firePositions.getY(i);
    const heat = THREE.MathUtils.smoothstep(-height + firePositions.getZ(i) * 0.35, -0.8, 0.9);
    gradients.push(0.77 + heat * 0.23, 0.19 + heat * 0.81, 0.07 + heat * 0.93);
  }
  fireGeo.setAttribute("color", new THREE.Float32BufferAttribute(gradients, 3));
  const fire = new THREE.InstancedMesh(
    fireGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    47,
  );
  const smoke = new THREE.InstancedMesh(
    cloudGeo,
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
    52,
  );
  const sparks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial(),
    144,
  );
  const waveMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uAge: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uAge, uOpacity;
      void main(){
        vec2 p = vUv*2.0-1.0;
        float a = atan(p.y,p.x);
        float r = length(p) + .013*sin(a*16.0-uAge*11.0) + .018*sin(a*7.0);
        float front = exp(-abs(r-.92)*72.0);
        float wake = exp(-abs(r-.81)*33.0) * (.52+.48*sin(a*23.0+uAge*13.0));
        float haze = exp(-abs(r-.87)*13.0);
        gl_FragColor = vec4(mix(vec3(.28,.81,.91),vec3(1.0,.92,.72),front),uOpacity*(.84*front+.31*wake+.17*haze));
        #include <colorspace_fragment>
      }`,
  });
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), waveMat);
  wave.position.y = 0.52;
  wave.renderOrder = 2.6;
  group.add(smoke, fire, sparks, wave);
  for (const mesh of [smoke, fire, sparks]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color("#ffffff"));
    mesh.count = 0;
  }

  const flames = Array.from({ length: fire.instanceMatrix.count }, (_, i) => ({
    angle: rng() * Math.PI * 2,
    delay: i < 9 ? range(rng, 0, 0.13) : range(rng, 0.12, 1.48),
    lift: i > 36 ? range(rng, 5, 17) : range(rng, 16, 39),
    spread: i > 36 ? range(rng, 0.4, 2.7) : range(rng, 2, 13),
    size: i > 36 ? range(rng, 1.7, 3.25) : range(rng, 1.25, 3.1),
    life: range(rng, 0.7, 1.65),
  }));
  const clouds = Array.from({ length: smoke.instanceMatrix.count }, (_, i) => ({
    angle: rng() * Math.PI * 2,
    delay: i < 13 ? range(rng, 0.11, 0.45) : range(rng, 0.25, 2.3),
    lift: range(rng, 13, 32),
    spread: range(rng, 3, 15),
    size: range(rng, 2.4, 6.5),
    tint: rng(),
  }));
  const debris = Array.from({ length: sparks.instanceMatrix.count }, () => ({
    angle: rng() * Math.PI * 2,
    delay: range(rng, 0, 0.92),
    speed: range(rng, 6, 23),
    lift: range(rng, 16, 37),
    size: range(rng, 0.13, 0.43),
  }));
  const direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  function addParticle(mesh: THREE.InstancedMesh, color: THREE.Color) {
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    mesh.setColorAt(mesh.count, color);
    mesh.count++;
  }

  function update(age: number, reduced: boolean) {
    group.visible = age >= 0 && age < ERUPTION_SECONDS;
    if (!group.visible) return;
    // Keep an epic still frame available for reduced motion, without a flash or moving shockwave.
    const t = reduced ? 1.12 : age;
    smoke.count = 0;
    fire.count = 0;
    sparks.count = 0;
    for (const p of clouds) {
      const u = t - p.delay;
      if (u <= 0) continue;
      const rise = 1 - Math.exp(-u * 1.38);
      const radius = p.spread * rise;
      const size =
        p.size * Math.min(1, u * 2) * (1 - THREE.MathUtils.smoothstep(age, 4.5, ERUPTION_SECONDS));
      dummy.position.set(
        Math.cos(p.angle) * radius + u * 0.73,
        crater + p.lift * rise,
        Math.sin(p.angle) * radius,
      );
      dummy.rotation.set(u * 0.29, p.angle, u * 0.22);
      dummy.scale.set(size * 1.23, size * 0.83, size);
      addParticle(smoke, shade.copy(ash).lerp(pinkAsh, p.tint));
    }
    for (const p of flames) {
      const u = (t - p.delay) / p.life;
      if (u < 0 || u >= 1) continue;
      const rise = Math.sin(u * Math.PI * 0.56);
      const r = 1 + p.spread * rise;
      const size = p.size * Math.sin(Math.PI * u) ** 0.55;
      dummy.position.set(Math.cos(p.angle) * r, crater + p.lift * rise, Math.sin(p.angle) * r);
      dummy.rotation.set(p.angle, u * 2, u);
      dummy.scale.set(size, size * (1.07 + (1 - u) * 1.5), size);
      addParticle(
        fire,
        shade
          .copy(whiteHot)
          .lerp(flame, Math.min(1, u * 1.2))
          .multiplyScalar(1.6 - u * 0.55),
      );
    }
    for (const p of debris) {
      const u = t - p.delay;
      if (u < 0) continue;
      const y = crater + p.lift * u - 13 * u * u;
      if (y < 0.45) continue;
      const x = Math.cos(p.angle) * p.speed,
        z = Math.sin(p.angle) * p.speed;
      direction.set(x, p.lift - 26 * u, z).normalize();
      dummy.position.set(x * u, y, z * u);
      dummy.quaternion.setFromUnitVectors(up, direction);
      dummy.scale.set(p.size, p.size * (2.2 + direction.y ** 2 * 3), p.size);
      addParticle(
        sparks,
        shade
          .copy(whiteHot)
          .lerp(cinder, Math.min(0.9, u * 0.39))
          .multiplyScalar(2.1),
      );
    }
    for (const mesh of [smoke, fire, sparks]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    wave.visible = !reduced && age < 2.2;
    wave.scale.setScalar(15 + age * 23);
    waveMat.uniforms.uAge!.value = age;
    waveMat.uniforms.uOpacity!.value = 0.84 * (1 - THREE.MathUtils.smoothstep(0.18, 2.2, age));
  }
  return { group, update };
}
