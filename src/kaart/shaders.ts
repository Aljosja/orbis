const KOP = `#version 300 es
precision highp float; precision highp int;
`;
/** Gedeeld: van hoekpunt naar kaartpositie, met de stand van het land uit de textuur. */
const LAND_IN = `
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aN; layout(location=2) in uvec2 aS;
uniform mat4 uM; uniform vec2 uT; uniform float uH; uniform highp sampler2D uStaat;
/* aS: soort in de onderste drie bits, daarboven de rest van het landnummer */
vec4 staat(int rij){ return texelFetch(uStaat, ivec2(int(aS.y) + int(aS.x >> 3u) * 256, rij), 0); }
`;
export const landV = KOP + LAND_IN + `
uniform float uRand; uniform float uPx;
out vec3 vKleur; out vec3 vP; out vec2 vN; out float vRand; out float vZij; out float vHoog; flat out float vGloed; flat out float vLift; flat out int vSoort; flat out float vGlans; flat out float vToon; flat out vec4 vDag;
void main(){
  vDag = staat(2); vec4 s = staat(0), t = staat(1); int soort = int(aS.x & 7u);
  float top = max(0.02 * uH, uH + s.r); vec2 n = aN * (127.0/63.0);
  vec3 p = vec3(aPos - uT, soort == 4 ? 0.0 : top);
  float w = (uM * vec4(p, 1.0)).w;
  if (soort == 2) p.xy -= n * uRand * w * uPx;
  gl_Position = uM * vec4(p, 1.0);
  if (soort == 1 || soort == 2) gl_Position.z -= 0.00012 * w; else if (soort == 5) gl_Position.z -= 0.00006 * w;
  vKleur = t.rgb; vToon = t.a; vGlans = s.b; vP = p; vN = n; vRand = soort == 1 ? 1.0 : 0.0; vZij = soort == 3 || soort == 4 ? 1.0 : 0.0; vHoog = soort == 4 ? 0.0 : 1.0;
  vGloed = s.g; vLift = s.r / uH; vSoort = soort;
}`;
/** Belichting: glazuur. Een brede glans die over het bord schuift als je kantelt of draait. */
const LICHT = `
uniform vec3 uOog; uniform vec3 uLicht; uniform float uDonker;
float glans(vec3 p, float macht){ vec3 v = normalize(uOog - p), h = normalize(v + uLicht); return pow(max(h.z, 0.0), macht); }
float ruis(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
`;
export const landF = KOP + LICHT + `
in vec3 vKleur; in vec3 vP; in vec2 vN; in float vRand; in float vZij; in float vHoog; flat in float vGloed; flat in float vLift; flat in int vSoort; flat in float vGlans; flat in float vToon; flat in vec4 vDag;
uniform float uDag; uniform vec3 uNieuw; uniform float uStreep; uniform vec2 uT;
uniform vec3 uKleiKleur; uniform float uKlei;
uniform sampler2D uSchaduw; uniform vec2 uScherm; uniform vec3 uAccent; uniform vec3 uMeer; uniform float uSterk;
out vec4 kleur;
void main(){
  // Ontdekte wereld: onbekende landen zijn ongebakken klei, elke laag glazuur brengt kleur en glans terug.
  float kaal = uKlei * pow(1.0 - vGlans, 1.7); vec3 basis = mix(vec3(dot(vKleur, vec3(0.3, 0.59, 0.11))), vKleur, 1.0 + 0.22 * vGlans);
  // Welke dag: één kleur per datum; strepen als de datumgrens nu door het land loopt.
  vec2 pl = vP.xy + uT; float st = (pl.x + pl.y) / uStreep; vec3 dag = mix(vDag.rgb, uNieuw, vDag.a * step(0.5, fract(st)));
  vec3 k = mix(mix(mix(basis, uKleiKleur, kaal * 0.94) * vToon, dag, uDag), uAccent * mix(vToon, 1.0, uDag), vGloed);
  if (vSoort == 5) k = mix(uMeer, uAccent * 0.72, vGloed * 0.8);
  vec2 l = normalize(uLicht.xy);
  if (vZij > 0.5) {
    float d = dot(normalize(vN), l);
    k *= mix(0.60, 0.50, uDonker) + 0.22 * d; k *= mix(0.72, 1.06, vHoog);
  } else {
    float g = glans(vP, 26.0);
    float sch = texture(uSchaduw, gl_FragCoord.xy / uScherm).g * (1.0 - smoothstep(0.1, 0.9, vLift));
    k *= 1.0 - uSterk * sch;
    k += (0.17 - 0.09 * uDonker) * g * (1.0 - 0.5 * sch) * (1.0 - 0.75 * kaal);
    k += vGlans * (0.13 - 0.05 * uDonker) * smoothstep(0.55, 0.95, glans(vP, 60.0)) * (1.0 - sch);
    float d = dot(vN, l), e = smoothstep(0.0, 1.0, vRand);
    k *= 1.0 + e * (d > 0.0 ? 0.34 : 0.30) * d;
    k = mix(k, k * 0.80, smoothstep(0.72, 1.0, vRand) * 0.55);
  }
  k += (ruis(gl_FragCoord.xy) - 0.5) / 200.0;
  kleur = vec4(k, 1.0);
}`;
/** Schaduw: het silhouet, verschoven langs het licht en platgeslagen op het ontvangende vlak. */
export const schaduwV = KOP + LAND_IN + `
uniform float uVlak; uniform vec2 uVal;
void main(){ float s = staat(0).r, z = (aS.x & 7u) == 4u ? 0.0 : uH + s; if (uVlak > 0.0 && s < 0.1 * uH) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } z = max(z - uVlak, 0.0); gl_Position = uM * vec4(aPos - uT + uVal * z, uVlak, 1.0); }`;
export const schaduwF = KOP + `out vec4 k; void main(){ k = vec4(1.0); }`;

export const vlakV = KOP + `out vec2 uv; void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.9999, 1.0); }`;
export const vaagF = KOP + `in vec2 uv; uniform sampler2D uBeeld; uniform vec2 uStap; out vec4 k;
void main(){ k = texture(uBeeld, uv) * 0.204;
  k += (texture(uBeeld, uv + uStap * 1.407) + texture(uBeeld, uv - uStap * 1.407)) * 0.304;
  k += (texture(uBeeld, uv + uStap * 3.294) + texture(uBeeld, uv - uStap * 3.294)) * 0.094; }`;
/** De tafel onder het bord. */
export const tafelF = KOP + `in vec2 uv; uniform sampler2D uSchaduw; uniform vec3 uTafel; uniform float uDonker; uniform float uVerh; out vec4 k;
float ruis(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){ vec2 c = (uv - vec2(0.42, 0.7)) * vec2(uVerh, 1.0); float v = smoothstep(0.1, 1.5, length(c));
  vec3 t = uTafel * mix(1.045, 0.86, v); float s = texture(uSchaduw, uv).b; t *= 1.0 - s * mix(0.34, 0.55, uDonker);
  k = vec4(t + (ruis(gl_FragCoord.xy) - 0.5) / 160.0, 1.0); }`;

/** Het bord: zee, opstaande rand en zijkant. aSoort: 0 zee, 1 rand, 2 zijkant boven, 3 zijkant onder, 4 graadnet */
export const bordV = KOP + `layout(location=0) in vec2 aPos; layout(location=1) in vec2 aN; layout(location=2) in float aSoort;
uniform mat4 uM; uniform vec2 uT; uniform float uDik; out vec3 vP; out vec2 vK; out vec2 vN; flat out int vS; out float vH;
void main(){ int s = int(aSoort + 0.5); vec3 p = vec3(aPos - uT, s == 3 ? -uDik : 0.0); gl_Position = uM * vec4(p, 1.0); if (s == 4) gl_Position.z -= 0.00003 * gl_Position.w;
  vP = p; vK = aPos; vN = aN; vS = s; vH = s == 3 ? 0.0 : 1.0; }`;
export const bordF = KOP + LICHT + `in vec3 vP; in vec2 vK; in vec2 vN; flat in int vS; in float vH;
uniform sampler2D uSchaduw; uniform vec2 uScherm; uniform vec3 uZee; uniform vec3 uOndiep; uniform vec3 uBordrand; uniform vec3 uLijn; uniform float uTijd; uniform float uGolf; uniform float uDiep; uniform float uSterk;
out vec4 kleur;
float breed(vec2 q){ // brede, zachte afstand tot de kust uit de mipmaps van de schaduwbuffer
  vec2 e = 14.0 / uScherm; float a = textureLod(uSchaduw, q, 4.0).r * 0.28;
  a += (textureLod(uSchaduw, q + e * vec2(1.0,0.35), 4.0).r + textureLod(uSchaduw, q - e * vec2(1.0,0.35), 4.0).r + textureLod(uSchaduw, q + e * vec2(-0.35,1.0), 4.0).r + textureLod(uSchaduw, q - e * vec2(-0.35,1.0), 4.0).r) * 0.18;
  return a; }
void main(){
  if (vS == 4) { kleur = vec4(uLijn, 0.5); return; }
  vec2 l = normalize(uLicht.xy);
  if (vS >= 2) { float d = dot(normalize(vN), l); kleur = vec4(uBordrand * (0.62 + 0.2 * d) * mix(0.7, 1.0, vH), 1.0); return; }
  vec2 q = gl_FragCoord.xy / uScherm; vec4 s = texture(uSchaduw, q); vec3 k;
  if (vS == 1) { k = uBordrand * (1.0 + 0.10 * dot(vN, l)); }
  else {
    float g = breed(q);
    // de zee ademt: het ondiepe water zwelt heel langzaam, met trage banen licht eroverheen
    float a = sin(uTijd * 0.55 + vK.x * 0.021 + sin(vK.y * 0.034 + uTijd * 0.21) * 1.6), b = sin(uTijd * 0.38 - vK.y * 0.05 + vK.x * 0.016 + a);
    float o = smoothstep(0.02, 0.62, g * (1.0 + 0.10 * a));
    k = mix(uZee, uOndiep, o);
    k *= 1.0 + uGolf * (0.016 * a + 0.014 * b);
    // dieptelijnen zoals op oude zeekaarten, meegolvend met de adem
    float f = g * 5.0 + 0.10 * a * uGolf, w = fwidth(f) * 1.1 + 0.03, r = abs(fract(f) - 0.5);
    k = mix(k, uOndiep * 1.05, (1.0 - smoothstep(0.02, 0.02 + w, r)) * 0.30 * uDiep * smoothstep(0.03, 0.14, g) * (1.0 - smoothstep(0.42, 0.6, g)));
  }
  k *= 1.0 - uSterk * s.r;
  k += (0.16 - 0.07 * uDonker) * glans(vP, 40.0) * (1.0 - 0.6 * s.r);
  k += (ruis(gl_FragCoord.xy) - 0.5) / 160.0;
  kleur = vec4(k, 1.0);
}`;

/** Labels en markeringen: allemaal in één geïnstantieerde tekenopdracht. */
export const labelV = KOP + `layout(location=0) in vec4 aPlek; /* x, y, land, verschuiving y */ layout(location=1) in vec4 aUv; layout(location=2) in vec2 aMaat; layout(location=3) in vec2 aDyn; /* dekking, schaal */
uniform mat4 uM; uniform vec2 uT; uniform vec2 uScherm; uniform float uH; uniform highp sampler2D uStaat; out vec2 uv; out float a; out float g;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec4 s = texelFetch(uStaat, ivec2(int(aPlek.z), 0), 0);
  vec4 p = uM * vec4(aPlek.xy - uT, uH + s.r, 1.0); vec2 px = (c - 0.5) * aMaat * aDyn.y + vec2(0.0, aPlek.w * aDyn.y);
  p.xy += vec2(px.x, -px.y) * 2.0 / uScherm * p.w; p.z = -0.98 * p.w; if (aDyn.x < 0.004) p = vec4(2.0, 2.0, 2.0, 1.0);
  gl_Position = p; uv = mix(aUv.xy, aUv.zw, c); a = aDyn.x; g = s.g; }`;
export const labelF = KOP + `in vec2 uv; in float a; in float g; uniform sampler2D uAtlas; uniform vec3 uInkt; uniform vec3 uHalo; uniform vec3 uOpAccent; uniform vec3 uAccent; out vec4 k;
void main(){ vec4 t = texture(uAtlas, uv); /* r: tekst, g: halo */ float i = t.r, h = max(t.g, i) * 0.92;
  vec3 c = mix(mix(uHalo, uAccent, g), mix(uInkt, uOpAccent, g), i / max(h, 0.001)); h = min(1.0, h); k = vec4(c * h, h) * a; }`;
