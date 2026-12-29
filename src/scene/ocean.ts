import * as THREE from "three";
import { shared } from "./materials";

export const MAX_ISLANDS = 16;

export const oceanUniforms = {
  uDeep: { value: new THREE.Color("#1569a8") },
  uMid: { value: new THREE.Color("#1fa0c4") },
  uShallow: { value: new THREE.Color("#4fe0d2") },
  uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
  uSunColor: { value: new THREE.Color("#fff1cf") },
  uIslands: { value: Array.from({ length: MAX_ISLANDS }, () => new THREE.Vector3(0, 0, -1)) },
  /** Per-island shallow-water tint (rgb) and strength (a). */
  uTints: { value: Array.from({ length: MAX_ISLANDS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  /** Per-island emissive glow in the shallows. */
  uGlows: { value: new Array<number>(MAX_ISLANDS).fill(0) },
  uWaveAmp: { value: 1 },
  /** Unit vector on the sea plane pointing away from the sun (islands darken the water that way). */
  uShadowOff: { value: new THREE.Vector2(1, 0) },
};

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uWaveAmp;
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vec3 p = position;
    vec4 w = modelMatrix * vec4(p, 1.0);
    float amp = 0.085 * uWaveAmp;
    float h = sin(w.x * 0.22 + uTime * 0.9) * 0.6 + sin(w.z * 0.31 - uTime * 1.1) * 0.4 + sin((w.x + w.z) * 0.53 + uTime * 1.7) * 0.25;
    w.y += h * amp;
    vWorld = w.xyz;

    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const frag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep, uMid, uShallow, uSunDir, uSunColor;
  varying vec3 vWorld;
  uniform vec3 uIslands[${MAX_ISLANDS}];
  uniform vec4 uTints[${MAX_ISLANDS}];
  uniform float uGlows[${MAX_ISLANDS}];
  uniform vec2 uShadowOff;
  #include <fog_pars_fragment>
  void main() {
    vec2 p = vWorld.xz;
    float time = uTime * .55;
    float ripple = sin(p.x*1.3 + time + sin(p.y*.84)) * sin(p.y*1.62-time);
    vec2 q = p + .22*ripple + .65*sin(p.yx*.67+sin(p*.51+time*.4));
    // Sample the nearest reef in world space so even small bays stay sharp at low mesh density.
    float depth = 1000.;
    vec4 tint = vec4(0.);
    float glow = 0.;
    vec2 delta = vec2(0.);
    for(int i=0;i<${MAX_ISLANDS};i++) {
      vec3 isle = uIslands[i];
      if(isle.z < 0.) break;
      vec2 d = q-isle.xy;
      float edge = length(d)-isle.z;
      if(edge < depth){depth=edge; tint=uTints[i];glow=uGlows[i];delta=d;}
    }
    float reef = 1.-smoothstep(-2.,10.,depth);
    float swell = sin(q.x*.19+time*.12)*cos(q.y*.22-time*.14);
    vec3 col = mix(uMid,uDeep,smoothstep(2.,34.,depth+swell*4.));
    col = mix(col,mix(uShallow,tint.rgb,tint.a*.52),reef*.66);
    col *= .85 + .12*swell + .09*step(.2,swell);
    col *= 1.-.42*(1.-smoothstep(-1.,3.,depth))*smoothstep(-6.,6.,dot(delta,uShadowOff));
    // Broken bands of light over the shelf and short, wind-stretched sun flecks.
    float crest = depth-.45*sin(time+p.x*.42+p.y*.25);
    float lace = 1.-smoothstep(.02,.18,abs(crest-1.9));
    col += uShallow * (lace*.3 + .12*step(crest,1.8) + .12*step(crest,4.));
    vec2 wind = vec2(p.x-p.y,p.x+p.y);
    float glint = sin(wind.x*.87+sin(p.y*.7)+time)*cos(wind.y*1.7-time+sin(p.x));
    col += uSunColor*(.032+.52*max(0.,swell))*smoothstep(.953,.999,glint);
    col += tint.rgb * glow * reef * (.85+.15*sin(time*2.+p.x));
    gl_FragColor = vec4(col, .95-.19*reef);
    #include <fog_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildOcean(segments: number) {
  const size = 900;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
  });
  Object.assign(mat.uniforms, oceanUniforms, { uTime: shared.uTime });
  const ocean = new THREE.Mesh(geo, mat);
  ocean.renderOrder = 1;
  ocean.frustumCulled = false;

  // dark seabed so deep water reads deep, shelves read shallow
  const bed = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#0b3d66" }),
  );
  bed.position.y = -6;
  const group = new THREE.Group();
  group.add(bed, ocean);
  return { group, bedMat: bed.material as THREE.MeshBasicMaterial };
}
