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
`;
export const tegelV = KOP + `layout(location=0) in vec4 aPos; /* km vanaf het midden van de tegel, en licht */ layout(location=1) in vec2 aUv;
uniform mat4 uM; uniform vec3 uO; out vec3 vP; out vec2 vUv; out float vL;
void main(){ vP = aPos.xyz + uO; vUv = aUv; vL = aPos.w; gl_Position = uM * vec4(vP, 1.0); }`;
export const tegelF = KOP + LUCHT + `in vec3 vP; in vec2 vUv; in float vL; uniform sampler2D uNieuw; uniform sampler2D uOud; uniform vec3 uDeel; uniform float uMix; uniform float uZicht; uniform float uNevel; out vec4 kleur;
void main(){
  vec3 k = texture(uOud, vUv * uDeel.z + uDeel.xy).rgb; if (uMix > 0.0) k = mix(k, texture(uNieuw, vUv).rgb, uMix);
  // de opnamen zijn donker en wat vlak; sneeuw mag niet uitbijten
  k = k * 1.85 / (1.0 + 0.95 * k); k = mix(vec3(dot(k, vec3(0.3, 0.59, 0.11))), k, 1.12) * vL;
  float d = length(vP), f = uNevel * (1.0 - exp(-pow(d / uZicht, 1.7)));
  kleur = vec4(mix(k, lucht(vP / d), f) + (ruis(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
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
