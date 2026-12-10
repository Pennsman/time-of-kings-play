// Time stretch: when time slows, units smear out behind themselves; at full speed the smear is gone.
// Each unit mesh gets a see-through twin whose rear vertices are dragged backwards along the way it faces.
// Models face +x, so "behind" is read straight off each mesh's own matrix and one shared material does them all.
import * as THREE from 'three';

const STRETCH = { value: 0 };     // 0 = time flowing, 1 = stopped
const LENGTH = { value: 1.05 };    // longest streak, in world units (a hex has radius 1)
const materials = [];

const VERT_DECL = /* glsl */`
uniform float uStretch;
uniform float uLength;
varying float vTail;
varying float vBand;
float smearHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

const VERT_BODY = /* glsl */`
mat4 smearMat = modelMatrix;
#ifdef USE_INSTANCING
  smearMat = modelMatrix * instanceMatrix;
#endif
vec4 smearPos = smearMat * vec4(transformed, 1.0);
vec3 smearFwd = normalize(vec3(smearMat[0].x, 0.0, smearMat[0].z) + vec3(1e-5, 0.0, 0.0));
float back = clamp((0.12 - position.x) / 0.3, 0.0, 1.0);            // the front stays put, the back is pulled
back *= smoothstep(0.15, 0.3, position.y);                          // pedestals and feet stay planted
float ragged = 0.45 + 0.55 * smearHash(floor(position.yz * 9.0));   // uneven streak ends
vTail = back * ragged;
vBand = position.y * 38.0 + position.z * 17.0;
smearPos.xyz -= smearFwd * vTail * uLength * uStretch;
vec4 mvPosition = viewMatrix * smearPos;
gl_Position = projectionMatrix * mvPosition;
`;

const FRAG_DECL = /* glsl */`
uniform float uStretch;
varying float vTail;
varying float vBand;
`;

const FRAG_BODY = /* glsl */`
#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb * 1.25, vec3(0.45, 0.72, 1.0), 0.25 + 0.65 * vTail);
float lines = 0.7 + 0.3 * sin(vBand);
diffuseColor.a = smoothstep(0.0, 0.14, vTail) * (1.0 - 0.88 * vTail) * lines * min(1.0, uStretch * 1.6) * 0.62;
`;

/** A smear material. `prepare(shader)` runs first, for meshes that move their own vertices (the enemy rigs). */
export function smearMaterial(prepare, key = 'tok-smear') {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    prepare?.(sh);
    sh.uniforms.uStretch = STRETCH; sh.uniforms.uLength = LENGTH;
    sh.vertexShader = VERT_DECL + sh.vertexShader.replace('#include <project_vertex>', VERT_BODY);
    sh.fragmentShader = FRAG_DECL + sh.fragmentShader.replace('#include <color_fragment>', FRAG_BODY);
  };
  mat.customProgramCacheKey = () => key;
  mat.visible = false;
  materials.push(mat);
  return mat;
}

const MAT_SMEAR = smearMaterial();

/** Give a unit model its smear. Only the body: floating bits spin on their own and are left alone. */
export function addSmear(model) {
  const body = model.children.filter((c) => c.isMesh && c.geometry.attributes.color);
  for (const mesh of body) {
    const twin = new THREE.Mesh(mesh.geometry, MAT_SMEAR);
    twin.position.copy(mesh.position); twin.quaternion.copy(mesh.quaternion); twin.scale.copy(mesh.scale);
    twin.frustumCulled = false; twin.renderOrder = 4; twin.raycast = () => {};
    model.add(twin);
  }
}

/** How stopped time is right now, 0..1. Costs nothing at 0: the smears are not drawn at all. */
export function setSmear(amount) {
  const v = Math.max(0, Math.min(1, amount || 0));
  STRETCH.value = v;
  for (const m of materials) m.visible = v > 0.01;
}
