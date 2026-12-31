const KOP = `#version 300 es
precision highp float; precision highp int;
`;
/** De lucht, ook gebruikt als nevel, zodat het land zonder naad in de horizon overgaat. */
const LUCHT = `
uniform vec3 uBoven; uniform vec3 uZon; uniform float uDip; uniform float uRuimte;
vec3 lucht(vec3 d){
  float e = asin(clamp(dot(d, uBoven), -1.0, 1.0)) + uDip, b = mix(0.42, 0.13, uRuimte);
  vec3 laag = mix(vec3(0.82, 0.89, 0.95), vec3(0.62, 0.80, 0.97), uRuimte), hoog = mix(vec3(0.25, 0.49, 0.80), vec3(0.015, 0.03, 0.09), uRuimte);
  vec3 k = mix(laag, hoog, 1.0 - exp(-max(e, 0.0) / b));
  float z = max(dot(d, uZon), 0.0); return k + vec3(1.0, 0.86, 0.62) * (0.16 * pow(z, 9.0) + 0.9 * smoothstep(0.9993, 0.9998, z));
}
float ruis(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
/* satellietopnamen (fel 0.95) zijn donker en wat vlak, luchtfoto's nauwelijks; sneeuw mag niet uitbijten */
vec3 kleuren(vec3 k, float fel){ k = k * (1.0 + 0.95 * fel) / (1.0 + fel * k); return mix(vec3(dot(k, vec3(0.3, 0.59, 0.11))), k, 1.0 + 0.13 * fel); }
`;
export const tegelV = KOP + `layout(location=0) in vec4 aPos; /* km vanaf het midden van de tegel, en licht */ layout(location=1) in vec2 aUv;
uniform mat4 uM; uniform vec3 uO; out vec3 vP; out vec2 vUv; out float vL;
void main(){ vP = aPos.xyz + uO; vUv = aUv; vL = aPos.w; gl_Position = uM * vec4(vP, 1.0); }`;
export const tegelF = KOP + LUCHT + `in vec3 vP; in vec2 vUv; in float vL; uniform sampler2D uNieuw; uniform sampler2D uOud; uniform vec3 uDeel; uniform float uMix; uniform vec2 uFel; uniform float uZicht; uniform float uNevel; out vec4 kleur;
void main(){
  vec3 k = kleuren(texture(uOud, vUv * uDeel.z + uDeel.xy).rgb, uFel.y); if (uMix > 0.0) k = mix(k, kleuren(texture(uNieuw, vUv).rgb, uFel.x), uMix); k *= vL;
  float d = length(vP), f = uNevel * (1.0 - exp(-pow(d / uZicht, 1.7)));
  kleur = vec4(mix(k, lucht(vP / d), f) + (ruis(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
/** Gebouwen: x en y in tegeleenheden, hoogte in dm. */
export const gebouwV = KOP + `layout(location=0) in vec4 aPos; layout(location=1) in vec2 aKleur; layout(location=2) in vec3 aN; layout(location=3) in float aBasis;
uniform mat4 uM; uniform vec3 uO; uniform vec3 uE; uniform vec3 uS; uniform vec3 uOp; uniform float uGroei; uniform float uBereik; uniform float uRek; uniform vec3 uLicht; out vec3 vP; out vec2 vK; out vec2 vMuur; out float vL; flat out float vDak;
void main(){ vec3 p = uO + (uE * aPos.x + uS * aPos.y) / 4096.0 + uOp * aBasis; float g = uGroei * uGroei * (3.0 - 2.0 * uGroei) * (1.0 - smoothstep(uBereik * 0.7, uBereik, length(p)));
  p += uOp * aPos.z * 1e-4 * uRek * g; vP = p; vK = aKleur / 4096.0; vMuur = vec2(aPos.w, aPos.z) * 0.1; vDak = aN.z;
  vec3 n = normalize(uE) * aN.x + normalize(uS) * aN.y; vL = aN.z > 0.5 ? 1.04 : 0.70 + 0.36 * dot(n, uLicht); gl_Position = g < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : uM * vec4(p, 1.0); }`;
export const gebouwF = KOP + LUCHT + `in vec3 vP; in vec2 vK; in vec2 vMuur; in float vL; flat in float vDak; uniform sampler2D uOud; uniform vec3 uDeel; uniform vec2 uFel; uniform float uZicht; uniform float uNevel; out vec4 kleur;
void main(){
  vec2 q = clamp(vK * uDeel.z + uDeel.xy, 0.0, 1.0); vec3 k;
  // eerst alle afgeleiden, dan pas kiezen
  vec2 m = vMuur / vec2(3.6, 3.2), w = fwidth(m) + 0.001; vec3 dak = kleuren(texture(uOud, q).rgb, uFel.y);
  if (vDak > 0.5) k = dak * 1.03 + 0.012;
  else {
    k = mix(kleuren(textureLod(uOud, q, 3.0).rgb, uFel.y), vec3(0.90, 0.85, 0.78), 0.55);
    vec2 f = abs(fract(m) - 0.5), r = smoothstep(vec2(0.30, 0.32) + w, vec2(0.30, 0.32) - w, f); float zie = 1.0 - smoothstep(0.25, 0.7, max(w.x, w.y));
    k = mix(k, k * 0.42 + vec3(0.02, 0.045, 0.08), r.x * r.y * zie * 0.75 + (1.0 - zie) * 0.2); k *= mix(0.78, 1.0, smoothstep(0.0, 9.0, vMuur.y));
  }
  k *= vL; float d = length(vP), f2 = uNevel * (1.0 - exp(-pow(d / uZicht, 1.7))); kleur = vec4(mix(k, lucht(vP / d), f2) + (ruis(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
export const luchtV = KOP + `uniform vec3 uR; uniform vec3 uOp; uniform vec3 uKijk; out vec3 vD;
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vD = uKijk + uR * p.x + uOp * p.y; gl_Position = vec4(p, 0.99999, 1.0); }`;
export const luchtF = KOP + LUCHT + `in vec3 vD; out vec4 kleur; void main(){ kleur = vec4(lucht(normalize(vD)) + (ruis(gl_FragCoord.xy) - 0.5) / 200.0, 1.0); }`;
/** Papieren vliegtuigje: platte vlakken, licht dat door het papier schijnt. */
export const papierV = KOP + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in float aToon; uniform mat4 uM; uniform mat3 uDraai; uniform vec3 uPlek; out vec3 vN; out float vT; out vec3 vP;
void main(){ vP = uDraai * aPos + uPlek; vN = uDraai * aN; vT = aToon; gl_Position = uM * vec4(vP, 1.0); }`;
export const papierF = KOP + `in vec3 vN; in float vT; in vec3 vP; uniform vec3 uLicht; out vec4 kleur;
void main(){ vec3 n = normalize(vN); if (dot(n, vP) > 0.0) n = -n; float d = dot(n, uLicht);
  float l = d > 0.0 ? 0.66 + 0.36 * d : 0.66 + 0.20 * d; kleur = vec4(mix(vec3(0.70, 0.72, 0.90), vec3(1.0, 0.99, 0.965), l) * (0.42 + 0.58 * l) * vT, 1.0); }`;
