// De renderer: één vertexbuffer per detailniveau, de stand van elk land in een textuur, ongeveer tien tekenopdrachten per frame.
import { delenVan, landen, ouder, tegels } from '../data';
import { Veer, rustig, wek } from '../veer';
import type { Bouwsel } from './bouw.worker';
import { Camera, KANTEL, RAND_X, RAND_Y } from './camera';
import { gebaren } from './gebaren';
import { Labels } from './labels';
import * as S from './shaders';
import { DONKER, LICHT, type Naam } from './thema';

interface Niveau extends Bouwsel { vao: WebGLVertexArrayObject; schaduwVao?: WebGLVertexArrayObject; landDoos: Float32Array }
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };
/** Stand van een tegel in de daglaag: is de nieuwste datum er al, hoeveel uur scheelt dat, en loopt de grens erdoorheen? */
export interface Dagstand { al: boolean; uren: number; deels: boolean }
const DIK = 7, BREED = 1024, TOON = [1, 0.925, 1.07, 0.965, 1.035];

export class Kaart {
  cam = new Camera(); labels!: Labels;
  gekozen = -1; private zweefLand = -1; private drukLand = -1;
  opKies: (iso: string | null) => void = () => {}; opFrame: () => void = () => {};
  private gl: WebGL2RenderingContext;
  private niveaus: (Niveau | undefined)[] = []; private actiefNiveau = 0;
  private lift: Veer[]; private gloed: Veer[]; private glans: Veer[];
  /** Uit elkaar gevallen landen, met hoe ver het kleurverschil tussen de stukken al zichtbaar is. */ private open = new Map<number, Veer>();
  /** Tegels die getekend worden: gesloten landen en de stukken van open landen; en per nummer hoeveel er tot daar niet meedoen. */ private zichtbaar: number[] = []; private weggelaten = new Uint16Array(BREED + 1);
  /** 'auto': landen vallen uiteen bij inzoomen of kiezen; 'uit': nooit; een nummer: alleen dat land. */ deling: 'auto' | 'uit' | number = 'auto'; /** Verberg namen tijdens het oefenen. */ geheim = false; private buurt = false; private zoekPlek = false;
  private dag = new Veer(0, 6, 1, 0.002); private dagen: (Dagstand | null)[] = []; /** Landen die open blijven zolang de daglaag aanstaat, omdat ze meer tijdzones hebben. */ private dagOpen = new Set<number>();
  private klei = new Veer(0, 5, 1, 0.002); private laden: (Promise<void> | undefined)[] = [];
  private levend = new Set<number>(); private stoten: { t: number; land: number; v: number }[] = [];
  private staat = new Float32Array(BREED * 3 * 4); private staatTex!: WebGLTexture; private staatVuil = true;
  private thema = new Veer(0, 8); private P: Record<string, Prog> = {};
  private bord!: { vao: WebGLVertexArrayObject; zee: number; rest: number; lijnBegin: number; lijn: number };
  private lab!: { vao: WebGLVertexArrayObject; vast: WebGLBuffer; dyn: WebGLBuffer; tex: WebGLTexture };
  private fb: { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number }[] = [];
  private dpr = 1; private kwaliteit = 1; private tijd = 0; private golf = new Veer(1, 2); private vuil = true; private schaduwVuil = true; private laatst = performance.now(); private overslaan = false;
  private bed: ReturnType<typeof gebaren>; private vrij = { l: 0, r: 0, o: 0, b: 0 }; private zweefPlek: [number, number] | null = null;
  private uit = new Float32Array(12); private weg = false;
  /** Tijdens het vliegen staat de kaart stil. */ pauze = false;
  /** Metingen voor de prestatietest. */
  meting = { frames: 0, cpu: 0, tekenopdrachten: 0, driehoeken: 0, tijden: [] as number[] };

  constructor(private el: HTMLCanvasElement) {
    const gl = el.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.lift = tegels.map(() => new Veer(0, 15, 0.5, 0.002)); this.gloed = tegels.map(() => new Veer(0, 16, 1, 0.004)); this.glans = tegels.map(() => new Veer(0, 3.2, 1, 0.004)); this.telZichtbaar();
    this.start();
    el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.weg = true; });
    el.addEventListener('webglcontextrestored', () => { this.weg = false; this.start(); this.niveaus.forEach((n) => n && this.zetNiveau(n)); this.maakLabels(); this.maat(); this.wek(); });
    this.bed = gebaren(el, this.cam, {
      wek: () => this.wek(), midden: () => this.raak(this.cam.W / 2 + this.cam.ox.x, this.cam.H / 2 + this.cam.oy.x), tik: (l) => { this.opKies(l < 0 ? null : tegels[l].i); if (l >= 0) this.golfVan(l); },
      druk: (p) => { const l = p ? this.raak(p[0], p[1]) : -1; this.druk(l); return l; }, zweef: (p) => { this.zweefPlek = p; if (!p) this.zweef(-1); this.wek(); }
    });
    new ResizeObserver(() => { this.maat(); this.wek(); }).observe(el);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wek(); });
  }

  private start() {
    const gl = this.gl;
    const prog = (v: string, f: string): Prog => {
      const p = gl.createProgram()!;
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getAttachedShaders(p)!.map((h) => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p));
      const u: Prog['u'] = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n)!; }
      return { p, u };
    };
    this.P = { land: prog(S.landV, S.landF), schaduw: prog(S.schaduwV, S.schaduwF), vaag: prog(S.vlakV, S.vaagF), tafel: prog(S.vlakV, S.tafelF), bord: prog(S.bordV, S.bordF), label: prog(S.labelV, S.labelF) };
    this.staatTex = this.textuur(gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, BREED, 3, 0, gl.RGBA, gl.FLOAT, null); this.staatVuil = true;
    this.fb = [0, 1].map(() => ({ f: gl.createFramebuffer()!, t: this.textuur(gl.LINEAR), w: 0, h: 0 }));
    this.maakBord();
  }
  private textuur(filter: number) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }

  private maakBord() {
    const gl = this.gl, M = Math.sqrt(3) / 2;
    const ee = (l: number, lat: number) => { const t = Math.asin(M * Math.sin(lat * Math.PI / 180)), t2 = t * t, t6 = t2 ** 3; return [100 * l * Math.PI / 180 * Math.cos(t) / (M * (1.340264 - 0.243318 * t2 + t6 * (0.006251 + 0.034164 * t2))), 100 * t * (1.340264 - 0.081106 * t2 + t6 * (0.000893 + 0.003796 * t2))]; };
    // omtrek van Equal Earth, iets verruimd en met ronde hoeken
    const om: number[][] = [], R = 7, kern: number[][] = [];
    for (let a = -90; a <= 90; a += 3) kern.push(ee(180, a)); for (let a = 90; a >= -90; a -= 3) kern.push(ee(-180, a));
    const n0 = kern.length;
    for (let i = 0; i < n0; i++) {
      const a = kern[(i + n0 - 1) % n0], b = kern[i], c = kern[(i + 1) % n0], h1 = Math.atan2(b[0] - a[0], a[1] - b[1]) + Math.PI, h2 = Math.atan2(c[0] - b[0], b[1] - c[1]) + Math.PI;
      let d = h2 - h1; d = Math.atan2(Math.sin(d), Math.cos(d)); const st = Math.max(1, Math.ceil(Math.abs(d) / 0.12));
      for (let k = 0; k <= st; k++) { const h = h1 + d * k / st; om.push([b[0] + R * Math.cos(h), b[1] + R * Math.sin(h), Math.cos(h), Math.sin(h)]); }
    }
    const v: number[] = [], n = om.length, B = 2.6;
    const p = (i: number, uit: number, s: number) => { const q = om[i % n]; v.push(q[0] + q[2] * uit, q[1] + q[3] * uit, q[2], q[3], s); };
    for (let i = 0; i < n; i++) { v.push(0, 0, 0, 0, 0); p(i, 0, 0); p(i + 1, 0, 0); }
    const zee = v.length / 5;
    for (let i = 0; i < n; i++) { p(i, 0, 1); p(i, B, 1); p(i + 1, 0, 1); p(i + 1, 0, 1); p(i, B, 1); p(i + 1, B, 1); p(i, B, 2); p(i, B, 3); p(i + 1, B, 2); p(i + 1, B, 2); p(i, B, 3); p(i + 1, B, 3); }
    const lijnBegin = v.length / 5;
    const lijn = (f: (t: number) => number[], van: number, tot: number, stap: number) => { for (let t = van; t < tot; t += stap) for (const q of [f(t), f(Math.min(tot, t + stap))]) v.push(q[0], q[1], 0, 0, 4); };
    for (let l = -180; l <= 180; l += 30) lijn((a) => ee(l === -180 ? -180 : l === 180 ? 180 : l - 11, a), -90, 90, 5);
    for (let a = -60; a <= 60; a += 30) lijn((l) => ee(l, a), -180, 180, 360);
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    [[0, 2, 0], [1, 2, 8], [2, 1, 16]].forEach(([i, m, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, m, gl.FLOAT, false, 20, o); });
    gl.bindVertexArray(null);
    this.bord = { vao, zee, rest: lijnBegin - zee, lijnBegin, lijn: v.length / 5 - lijnBegin };
  }

  /** Haalt een detailniveau op; niveau 1 pas als je ver genoeg inzoomt. */
  laad(n: 0 | 1): Promise<void> {
    return this.laden[n] ??= new Promise<void>((ok, mis) => {
      const w = new Worker(new URL('./bouw.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Bouwsel & { fout?: string }>) => {
        w.terminate(); if (e.data.fout) { this.laden[n] = undefined; mis(new Error(e.data.fout)); return; }
        const b = e.data as unknown as Niveau; b.landDoos = new Float32Array(tegels.length * 4);
        for (let l = 0; l < tegels.length; l++) { const d = [1e9, 1e9, -1e9, -1e9]; for (let k = 0; k < b.landVlak[2 * l + 1]; k++) { const i = 4 * (b.landVlak[2 * l] + k); for (let q = 0; q < 2; q++) { d[q] = Math.min(d[q], b.dozen[i + q]); d[q + 2] = Math.max(d[q + 2], b.dozen[i + q + 2]); } } b.landDoos.set(d, 4 * l); }
        this.zetNiveau(b); this.niveaus[n] = b; this.schaduwVuil = true; this.wek(); ok();
      };
      w.onerror = (e) => { this.laden[n] = undefined; mis(e); };
      w.postMessage(new URL(`${import.meta.env.BASE_URL}data/kaart-${n}.bin`, location.href).href);
    });
  }
  private zetNiveau(b: Niveau) {
    const gl = this.gl, vao = b.vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, b.hoeken, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.BYTE, true, 12, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, 12, 10);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
  }
  maakLabels() {
    const gl = this.gl; this.labels ??= new Labels(tegels, devicePixelRatio);
    const tex = this.textuur(gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, this.labels.atlas); gl.generateMipmap(gl.TEXTURE_2D);
    const vao = gl.createVertexArray()!, vast = gl.createBuffer()!, dyn = gl.createBuffer()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vast); gl.bufferData(gl.ARRAY_BUFFER, this.labels.vast, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([i, m, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, m, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); });
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, this.labels.dyn, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null); this.lab = { vao, vast, dyn, tex }; this.wek();
  }

  /* ------------------------------------------------ maat, thema, vrije ruimte */
  maat() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.dpr = Math.min(devicePixelRatio || 1, 2) * this.kwaliteit; this.el.width = Math.round(w * this.dpr); this.el.height = Math.round(h * this.dpr);
    this.cam.maat(w, h);
    const gl = this.gl;
    for (const b of this.fb) { b.w = Math.max(16, Math.round(w / 2.5)); b.h = Math.max(16, Math.round(h / 2.5)); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, b.w, b.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.vuil = this.schaduwVuil = true;
  }
  zetThema(donker: boolean, direct = false) { if (direct || rustig()) this.thema.zet(donker ? 1 : 0); else this.thema.doel = donker ? 1 : 0; this.staatVuil = this.vuil = true; this.wek(); }
  private kleur(n: Naam): number[] { const t = this.thema.x; return LICHT[n].map((v, i) => v + (DONKER[n][i] - v) * t); }
  /** Ruimte die knoppen en paneel innemen; het midden van de kaart schuift mee. */
  zetVrij(l: number, r: number, o: number, b: number, direct = false) {
    this.vrij = { l, r, o, b }; const { ox, oy } = this.cam; ox.doel = (l - r) / 2; oy.doel = (o - b) / 2;
    if (direct || rustig()) { ox.zet(ox.doel); oy.zet(oy.doel); this.cam.reken(); } this.wek();
  }

  /* ------------------------------------------------ kiezen, zweven, golf */
  /** Dikte van een tegel: dunner in het overzicht, op het scherm hooguit zo'n 10 pixels. */
  private get H() { return 10 / (this.cam.schaal + 1.9); }
  /** Hoogte van een gekozen land; kleine eilanden komen minder ver omhoog, anders worden het pilaren. */
  private hef(l: number) { return 3.4 * this.H * Math.min(1, Math.max(0.3, Math.sqrt(tegels[l].g) * this.cam.schaal / 120)); }
  /** Een land dat uiteengevallen is, beweegt als al zijn stukken samen. */
  private naar(l: number) { this.stuur(l); if (this.open.has(l)) for (const d of delenVan.get(l)!) this.stuur(d); }
  private stuur(l: number) {
    const o = ouder[l], is = (k: number) => k >= 0 && (k === l || k === o), s = this.lift[l], g = this.gloed[l], H = this.H, sel = is(this.gekozen), dr = is(this.drukLand), zw = is(this.zweefLand);
    s.freq = sel ? 13 : 15; s.doel = (sel ? this.hef(this.gekozen) : 0) + (dr ? -0.45 * H : zw && !sel ? 0.7 * H : 0); g.doel = sel ? 1 : dr ? 0.42 : zw ? 0.28 : 0;
    s.rust = H * 0.002; if (rustig()) { s.zet(s.doel); g.zet(g.doel); } this.levend.add(l); this.wek();
  }
  private druk(l: number) { const v = this.drukLand; if (v === l) return; this.drukLand = l; if (v >= 0) this.naar(v); if (l >= 0) this.naar(l); }
  private zweef(l: number) { const v = this.zweefLand; if (v === l) return; this.zweefLand = l; if (v >= 0) this.naar(v); if (l >= 0) this.naar(l); this.el.style.cursor = l >= 0 ? 'pointer' : ''; }
  /** 'ruim' groter dan 1 laat meer van de omgeving zien. */
  kies(l: number, vlieg = true, ruim = 1) {
    const v = this.gekozen; this.gekozen = l; if (v >= 0 && v !== l) this.naar(v);
    this.deel(); if (l < 0) return; this.naar(l);
    if (vlieg) this.vliegNaar(l, ruim);
  }
  vliegNaar(l: number, ruim = 1) {
    const { v, q } = tegels[l], stuk = ouder[l] >= 0, { cam, vrij } = this, w = v[2] - v[0], h = v[3] - v[1], W = cam.W - vrij.l - vrij.r, H = cam.H - vrij.o - vrij.b;
    const min = stuk ? 1.6 : 4.5; let mx = (v[0] + v[2]) / 2, my = (v[1] + v[3]) / 2;
    if (Math.max(w, h) < min) [mx, my] = q[0];
    cam.p.doel = Math.max(cam.p.x, KANTEL * 0.8);
    cam.vlieg(mx, my, Math.min(cam.passend(Math.max(w, min) * ruim, Math.max(h, min) * ruim, W * 0.74, H * 0.72), Math.log2(Math.min(W, H) / (stuk ? 2 : 5))), undefined, cam.p.doel); this.wek();
  }
  /** Vliegt naar een kader van kaartpunten, bijvoorbeeld een werelddeel. */
  naarKader(v: number[]) {
    const { cam, vrij } = this, W = cam.W - vrij.l - vrij.r, H = cam.H - vrij.o - vrij.b; cam.b.doel = 0; cam.p.doel = KANTEL * 0.6;
    cam.vlieg((v[0] + v[2]) / 2, (v[1] + v[3]) / 2, cam.passend(v[2] - v[0], v[3] - v[1], W * 0.94, H * 0.92), 0, cam.p.doel); this.wek();
  }
  /** Lagen glazuur per tegel (0 tot 1). */
  zetGlans(l: number, v: number, direct = false) { const g = this.glans[l]; if (direct || rustig()) g.zet(v); else g.doel = v; this.levend.add(l); this.staatVuil = this.vuil = true; }
  /** Ontdekte wereld: alles zonder glazuur wordt klei. */
  zetKlei(aan: boolean) { this.klei.doel = aan ? 1 : 0; if (rustig()) this.klei.zet(this.klei.doel); this.staatVuil = this.vuil = true; this.wek(); }
  /** Daglaag: kleurt elke tegel naar zijn datum. Null zet de laag uit. Houdt de zee niet onnodig wakker. */
  zetDagen(d: (Dagstand | null)[] | null, open: Set<number> = new Set()) {
    this.dag.doel = d ? 1 : 0; if (rustig()) this.dag.zet(this.dag.doel); if (d) this.dagen = d; this.dagOpen = open; this.staatVuil = this.vuil = true; wek(this.frame);
  }
  /** Middernacht: deze tegels springen even op. */
  spring(ls: number[]) { if (rustig()) return; const nu = performance.now(); for (const l of ls) this.stoten.push({ t: nu + Math.random() * 300, land: l, v: this.H * 16 }); this.wek(); }
  /** Tegels die nu getekend worden: gesloten landen en stukken van open landen. */
  get tegelsNu(): readonly number[] { return this.zichtbaar; }
  /** Waar een kaartpunt op een tegel op het scherm staat, en hoeveel pixels een kaarteenheid daar is. */
  opScherm(l: number, x: number, y: number) { return this.cam.scherm(x, y, this.H + this.lift[l].x); }
  /** Omtrek van een tegel als SVG, voor het paneel. */
  omtrek(l: number): string {
    const n = this.niveaus[1] ?? this.niveaus[0]; if (!n) return ''; const [a, b, c, d] = tegels[l].v, m = Math.max(c - a, d - b) * 0.05; let p = '';
    for (let f = n.landVlak[2 * l]; f < n.landVlak[2 * l] + n.landVlak[2 * l + 1]; f++) for (let r = n.vlakken[2 * f]; r < n.vlakken[2 * f] + n.vlakken[2 * f + 1]; r++) { for (let i = n.ringen[r]; i < n.ringen[r + 1]; i++) p += (i === n.ringen[r] ? 'M' : 'L') + (n.punten[2 * i] - a).toFixed(3) + ' ' + (d - n.punten[2 * i + 1]).toFixed(3); p += 'Z'; }
    return `<svg viewBox="${-m} ${-m} ${c - a + 2 * m} ${d - b + 2 * m}" aria-hidden="true"><path fill-rule="evenodd" d="${p}"/></svg>`;
  }

  /* ------------------------------------------------ deelgebieden */
  /** Het land waar de keuze bij hoort. */
  private get thuis() { return this.gekozen < 0 ? -1 : ouder[this.gekozen] >= 0 ? ouder[this.gekozen] : this.gekozen; }
  /** Wijst een tik een los stuk aan, of nog het hele land? */
  private los(l: number) { return this.deling === l || this.thuis === l || (this.deling === 'auto' && Math.sqrt(landen[l].g) * this.cam.schaal > 1.1 * Math.min(this.cam.W, this.cam.H)); }
  private telZichtbaar() { this.zichtbaar = []; tegels.forEach((_, i) => { const o = ouder[i], aan = o < 0 ? !this.open.has(i) : this.open.has(o); if (aan) this.zichtbaar.push(i); this.weggelaten[i + 1] = this.weggelaten[i] + (aan ? 0 : 1); }); }
  /** Laat landen uiteenvallen of weer samenkomen, naar zoom en keuze. */
  private deel() {
    const m = Math.min(this.cam.W, this.cam.H), thuis = this.thuis, r = 40 / this.cam.schaal; let anders = false;
    const h = [[0, 0], [this.cam.W, 0], [0, this.cam.H], [this.cam.W, this.cam.H]].map(([x, y]) => this.cam.grond(x, y)), xs = h.map((p) => p[0]), ys = h.map((p) => p[1]), a = Math.min(...xs) - r, b = Math.min(...ys) - r, c = Math.max(...xs) + r, d = Math.max(...ys) + r;
    for (const [l, ds] of delenVan) {
      const o = this.open.get(l), px = Math.sqrt(landen[l].g) * this.cam.schaal, wil = this.deling === 'uit' ? false : this.deling === l || (this.deling === 'auto' && (thuis === l || this.dagOpen.has(l) || (px > m * (o ? 0.4 : 0.48) && landen[l].v[0] < c && landen[l].v[2] > a && landen[l].v[1] < d && landen[l].v[3] > b)));
      if (wil && !o) {
        const v = new Veer(0, 6, 1, 0.01); v.doel = 1; if (rustig()) v.zet(1); this.open.set(l, v); anders = true;
        const [x, y] = landen[l].q[0], nu = performance.now(), straal = Math.max(1, Math.sqrt(landen[l].g));
        for (const d of ds) { this.lift[d].x = this.lift[l].x; this.lift[d].v = this.lift[l].v; this.gloed[d].x = this.gloed[l].x; this.gloed[d].v = this.gloed[l].v; this.stuur(d); if (!rustig()) this.stoten.push({ t: nu + 40 + 260 * Math.hypot(tegels[d].q[0][0] - x, tegels[d].q[0][1] - y) / straal, land: d, v: this.H * 7 }); }
      } else if (o && o.doel !== +wil) { o.doel = +wil; if (rustig()) o.zet(+wil); }
      if (o && !wil && o.x < 0.02) { this.open.delete(l); anders = true; this.stuur(l); }
    }
    if (anders) { this.telZichtbaar(); this.staatVuil = this.schaduwVuil = this.vuil = true; }
  }
  zetDeling(d: 'auto' | 'uit' | number) { this.deling = d; this.deel(); this.wek(); }
  /** Namen verbergen tijdens een vraag, tonen na het antwoord. */
  zetGeheim(aan: boolean, buurt = false) { this.geheim = aan; if (this.buurt && !buurt) this.labels?.verplaats(new Map()); this.buurt = this.zoekPlek = buurt; this.vuil = true; this.wek(); }
  /** Ligt het vaste punt van een groot buurland buiten beeld, dan komt zijn naam midden op het deel dat je wel ziet. */
  private plaatsBuren() {
    const { cam, vrij } = this, S = 26, x0 = vrij.l + 46, y0 = vrij.o + 18, nx = Math.floor((cam.W - vrij.r - 46 - x0) / S) + 1, ny = Math.floor((cam.H - vrij.b - 18 - y0) / S) + 1, naar = new Map<number, [number, number]>(); if (nx < 2 || ny < 2) return;
    const raster = Array.from({ length: nx * ny }, (_, i) => this.landOp(x0 + (i % nx) * S, y0 + Math.floor(i / nx) * S)), best = new Map<number, [number, number]>();
    raster.forEach((l, i) => {
      if (l < 0 || l === this.gekozen) return; const [X, Y] = cam.scherm(...tegels[l].q[0], this.H); if (X > x0 && X < cam.W - vrij.r - 46 && Y > y0 && Y < cam.H - vrij.b - 18) return;
      const a = i % nx, b = Math.floor(i / nx); let d = Math.min(a + 1, nx - a, b + 1, ny - b) + 0.5; raster.forEach((q, j) => { if (q !== l) d = Math.min(d, Math.hypot(a - j % nx, (b - Math.floor(j / nx)) * 1.6)); });
      if (d > (best.get(l)?.[0] ?? 0)) best.set(l, [d, i]);
    });
    for (const [l, [, i]] of best) naar.set(l, cam.grond(x0 + (i % nx) * S, y0 + Math.floor(i / nx) * S, this.H));
    this.labels.verplaats(naar);
  }
  wereld(direct = false) {
    const { cam, vrij } = this, W = cam.W - vrij.l - vrij.r, H = cam.H - vrij.o - vrij.b; const kant = W < H * 0.8 ? 0.36 : KANTEL; cam.b.doel = 0; cam.p.doel = kant;
    const z = Math.max(cam.zMin, cam.passend(2 * RAND_X * 1.12, 2 * RAND_Y * 1.16, W, H)), y = -4;
    cam.vlieg(0, y, z, 0, kant); if (direct) { for (const v of [cam.x, cam.y, cam.z, cam.b, cam.p]) v.zet(v.doel); cam.reken(); } this.wek();
  }
  /** Startbeeld: op een staand scherm zakt de camera na het overzicht naar Europa en Afrika. */
  begin() { const { cam, vrij } = this; if (cam.W < cam.H * 0.8) { cam.vlieg(16, 14, Math.log2((cam.H - vrij.o - vrij.b) * 0.56 / (2 * RAND_Y * 0.83)), 0, KANTEL); this.wek(); } }
  /** Een tik stuurt een rimpeling door de tegels eromheen. */
  private golfVan(l: number) {
    if (rustig()) return; const nu = performance.now(), [x, y] = tegels[l].q[0], straal = Math.min(130, 520 / this.cam.schaal + Math.sqrt(tegels[l].g)), H = this.H;
    this.zichtbaar.forEach((i) => { const b = tegels[i]; if (i === l || ouder[i] === l) return; const d = Math.hypot(b.q[0][0] - x, b.q[0][1] - y); if (d < straal) this.stoten.push({ t: nu + 60 + 420 * d / straal, land: i, v: -H * 9 * (1 - d / straal) }); });
    this.wek();
  }
  /** Opening: de tegels komen in een golf uit zee omhoog. */
  opening() {
    if (rustig()) return; const nu = performance.now(), H = this.H, m = this.cam;
    landen.forEach((l, i) => { const v = this.lift[i]; v.x = v.doel = -H; v.v = 0; this.levend.add(i); this.stoten.push({ t: nu + 80 + 3.4 * Math.hypot(l.q[0][0] - m.x.x, l.q[0][1] - m.y.x), land: i, v: NaN }); }); this.wek();
  }

  /* ------------------------------------------------ aanwijzen */
  private inLand(l: number, x: number, y: number): boolean {
    const n = this.niveaus[1] ?? this.niveaus[0]; if (!n) return false; const d = n.landDoos, p = n.punten;
    if (x < d[4 * l] || y < d[4 * l + 1] || x > d[4 * l + 2] || y > d[4 * l + 3]) return false;
    for (let k = 0; k < n.landVlak[2 * l + 1]; k++) {
      const f = n.landVlak[2 * l] + k; if (x < n.dozen[4 * f] || y < n.dozen[4 * f + 1] || x > n.dozen[4 * f + 2] || y > n.dozen[4 * f + 3]) continue;
      let binnen = false;
      for (let r = n.vlakken[2 * f]; r < n.vlakken[2 * f] + n.vlakken[2 * f + 1]; r++) for (let a = n.ringen[r], e = n.ringen[r + 1], b = e - 1; a < e; b = a++) if (p[2 * a + 1] > y !== p[2 * b + 1] > y && x < (p[2 * b] - p[2 * a]) * (y - p[2 * a + 1]) / (p[2 * b + 1] - p[2 * a + 1]) + p[2 * a]) binnen = !binnen;
      if (binnen) return true;
    }
    return false;
  }
  /** Tegel op een kaartpunt, met de deelgebieden erbij; -1 is zee. */
  tegelBij(x: number, y: number): number {
    const l = landen.findIndex((_, i) => this.inLand(i, x, y)); return l < 0 ? l : delenVan.get(l)?.find((d) => this.inLand(d, x, y)) ?? l;
  }
  ligtIn(l: number, x: number, y: number) { return this.inLand(l, x, y); }
  private landOp(X: number, Y: number): number {
    const H = this.H, k = this.gekozen, uit = (t: number) => { const o = ouder[t]; return o < 0 || this.los(o) ? t : o; };
    if (k >= 0) for (const t of this.open.has(k) ? delenVan.get(k)! : [k]) { const g = this.cam.grond(X, Y, H + this.lift[t].x); if (this.inLand(t, g[0], g[1])) return uit(t); }
    const [x, y] = this.cam.grond(X, Y, H);
    for (let l = 0; l < landen.length; l++) if (this.inLand(l, x, y)) { if (this.open.has(l)) for (const d of delenVan.get(l)!) if (this.inLand(d, x, y)) return uit(d); return l; }
    return -1;
  }
  /** Land onder een schermpunt. Kleine landen hebben een raakvlak van 44 px rond hun markering. */
  raak(X: number, Y: number): number {
    let best = -1, bd = 23; for (const [l, x, y] of this.labels?.punten ?? []) { const d = Math.hypot(x - X, y - Y); if (d < bd) { bd = d; best = l; } }
    const l = this.landOp(X, Y); if (l >= 0 && (best < 0 || (bd > 13 && Math.sqrt(tegels[l].g) * this.cam.schaal < 60))) return l; if (best >= 0) return best;
    for (const r of [7, 14]) for (let a = 0; a < 6.28; a += 0.785) { const q = this.landOp(X + r * Math.cos(a), Y + r * Math.sin(a)); if (q >= 0) return q; }
    return -1;
  }

  /* ------------------------------------------------ lus */
  wek() { this.laatst = performance.now(); wek(this.frame); }
  private frame = (dt: number, nu: number): boolean => {
    if (this.weg || this.pauze || document.hidden) return false;
    const t0 = performance.now(), { cam } = this; this.bed.verwerk();
    const beweegt = cam.stap(dt); let tegelsBewegen = false; if (beweegt || this.vuil) this.deel();
    if (this.stoten.length) { this.stoten = this.stoten.filter((s) => { if (s.t > nu) return true; const v = this.lift[s.land]; if (Number.isNaN(s.v)) { v.doel = s.land === this.gekozen ? this.hef(s.land) : 0; v.v = this.H * 6; } else v.v += s.v; this.levend.add(s.land); return false; }); tegelsBewegen = true; }
    if (this.open.has(this.gekozen) && beweegt) { const d = this.hef(this.gekozen); for (const t of delenVan.get(this.gekozen)!) if (this.lift[t].doel !== d && t !== this.drukLand && t !== this.zweefLand) { this.lift[t].doel = d; this.levend.add(t); } }
    if (this.gekozen >= 0 && beweegt) { const v = this.lift[this.gekozen], d = this.stoten.some((s) => s.land === this.gekozen) ? v.doel : this.hef(this.gekozen) + (this.drukLand === this.gekozen ? -0.45 * this.H : 0); if (v.doel !== d) { v.doel = d; this.levend.add(this.gekozen); } }
    for (const l of this.levend) { const a = this.lift[l].stap(dt), b = this.gloed[l].stap(dt), c = this.glans[l].stap(dt); if (!a && !b && !c) this.levend.delete(l); this.staatVuil = true; tegelsBewegen = true; }
    let kleurt = this.klei.stap(dt); if (this.dag.stap(dt)) kleurt = true; for (const v of this.open.values()) if (v.stap(dt)) { kleurt = true; if (v.doel === 0 && v.x < 0.02) this.deel(); } if (kleurt) this.staatVuil = this.vuil = true;
    if (this.thema.stap(dt)) this.staatVuil = this.vuil = true;
    if (this.zweefPlek && !this.bed.actief) { this.zweef(this.raak(this.zweefPlek[0], this.zweefPlek[1])); if (!beweegt) this.zweefPlek = null; }
    if (this.buurt && this.labels && this.niveaus[0]) { if (cam.wijze !== 'stil') this.zoekPlek = true; else if (this.zoekPlek) { this.zoekPlek = false; this.plaatsBuren(); this.vuil = true; } }
    const lab = this.labels && this.niveaus[0] ? this.labels.stap(dt, cam, this.H, (l) => this.lift[l].x, this.gekozen, this.zweefLand, (l) => { const o = ouder[l]; return o >= 0 ? (this.open.get(o)?.x ?? 0) > 0.4 : !this.open.has(l) || !this.los(l); }, this.geheim, this.buurt) : false;
    const actief = beweegt || tegelsBewegen || lab || this.vuil || this.schaduwVuil || !this.thema.stil;
    if (beweegt) this.opFrame();
    // Rust: de zee ademt op halve snelheid door en valt na drie kwart minuut in slaap.
    const stil = rustig() || nu - this.laatst > 45000; this.golf.doel = rustig() ? 0 : 1;
    if (!stil) this.tijd += dt * Math.min(1, (45000 - (nu - this.laatst)) / 3000);
    if (!actief && stil) return false;
    this.overslaan = !actief && !this.overslaan; if (this.overslaan) return true;
    if (beweegt || tegelsBewegen) this.schaduwVuil = true;
    this.teken(); this.vuil = false;
    const cpu = performance.now() - t0; this.meting.frames++; this.meting.cpu += cpu;
    if (beweegt) { const m = this.meting.tijden; m.push(dt * 1000); if (m.length > 600) m.shift(); this.bewaak(dt); }
    return true;
  };
  /** Zakt de framerate langere tijd, dan tekenen we op een lagere resolutie. */
  private traag = 0;
  private bewaak(dt: number) {
    this.traag = Math.max(0, this.traag + (dt > 0.024 ? 1 : -0.6)); if (this.traag < 26 || Math.min(devicePixelRatio, 2) * this.kwaliteit <= 1) return;
    this.traag = 0; this.kwaliteit *= 0.8; this.maat();
  }

  private teken() {
    const { gl, cam, P, uit } = this, n = this.kiesNiveau(), H = this.H, w = this.el.width, h = this.el.height, D = this.thema.x, m = this.meting; m.tekenopdrachten = 0; m.driehoeken = 0;
    if (this.staatVuil) {
      const oud = this.kleur('oudeDag'), nieuw = this.kleur('nieuweDag'), klei = this.kleur('klei');
      for (const l of this.zichtbaar) {
        const o = ouder[l], t = 4 * BREED + 4 * l, k = landen[o < 0 ? l : o].k, a = LICHT.tinten[k], b = DONKER.tinten[k], z = 8 * BREED + 4 * l, dg = this.dagen[l], e = o < 0 ? this.glans[l].x : this.glans[o].x + (this.glans[l].x - this.glans[o].x) * this.klei.x;
        this.staat[4 * l] = this.lift[l].x; this.staat[4 * l + 1] = Math.min(1, Math.max(0, this.gloed[l].x)); this.staat[4 * l + 2] = e;
        // hoe dichter bij middernacht, hoe voller de kleur
        const vol = dg ? 1 - 0.5 * Math.min(1, dg.uren / 24) : 1, dk = dg ? (dg.al && !dg.deels ? nieuw : oud) : klei; for (let c = 0; c < 3; c++) this.staat[z + c] = dk[c] * vol + klei[c] * (1 - vol); this.staat[z + 3] = dg?.deels ? 1 : 0;
        for (let c = 0; c < 3; c++) this.staat[t + c] = a[c] + (b[c] - a[c]) * D; this.staat[t + 3] = o < 0 ? 1 : 1 + (TOON[tegels[l].k] - 1) * this.open.get(o)!.x;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.staatTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BREED, 3, gl.RGBA, gl.FLOAT, this.staat); this.staatVuil = false;
    }
    // het licht hangt linksboven de kijker en draait dus over de kaart mee
    const b = cam.b.x, lx = -0.52, ly = 0.42, L = [lx * Math.cos(b) - ly * Math.sin(b), lx * Math.sin(b) + ly * Math.cos(b), 0.74], val = [-L[0] / L[2] * 1.05, -L[1] / L[2] * 1.05];
    const oog = [-cam.kijk[0] * cam.d, -cam.kijk[1] * cam.d, -cam.kijk[2] * cam.d], T: [number, number] = [cam.x.x, cam.y.x];
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.staatTex); gl.activeTexture(gl.TEXTURE0);
    const reeks = n ? this.zichtbareReeksen(n) : [];
    const gebruik = (p: Prog) => { const u = p.u; gl.useProgram(p.p); if (u.uM) gl.uniformMatrix4fv(u.uM, false, cam.m); if (u.uT) gl.uniform2f(u.uT, T[0], T[1]); if (u.uH) gl.uniform1f(u.uH, H); if (u.uStaat) gl.uniform1i(u.uStaat, 1); if (u.uScherm) gl.uniform2f(u.uScherm, w, h); if (u.uOog) gl.uniform3f(u.uOog, oog[0], oog[1], oog[2]); if (u.uLicht) gl.uniform3f(u.uLicht, L[0], L[1], L[2]); if (u.uDonker) gl.uniform1f(u.uDonker, D); if (u.uSterk) gl.uniform1f(u.uSterk, 0.34 + 0.16 * D); return u; };
    const kl = (u: Prog['u'], k: string, naam: Naam) => gl.uniform3fv(u[k], this.kleur(naam));

    if (this.schaduwVuil) {
      const [A, B] = this.fb; this.schaduwVuil = false; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, A.w, A.h); gl.bindFramebuffer(gl.FRAMEBUFFER, A.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const u = gebruik(P.schaduw); gl.uniform2f(u.uVal, val[0], val[1]);
      if (n) {
        gl.bindVertexArray(n.vao); gl.colorMask(true, false, false, false); gl.uniform1f(u.uVlak, 0); for (const [s, c] of reeks) this.tri(s, c);
        gl.colorMask(false, true, false, false); gl.uniform1f(u.uVlak, H);
        const op = this.zichtbaar.filter((l) => this.lift[l].x > H * 0.1);
        if (op.length > 6) for (const [s, c] of reeks) this.tri(s, c); else for (const l of op) this.tri(n.stukken[2 * l], n.stukken[2 * l + 1]);
      }
      // schaduw van het bord op de tafel: dezelfde vorm, verschoven
      gl.colorMask(false, false, true, false); const v = gebruik(P.bord); uit.set(cam.m.subarray(0, 12)); const M = new Float32Array(cam.m); for (let i = 0; i < 4; i++) M[12 + i] += M[8 + i] * -DIK + (M[i] * val[0] + M[4 + i] * val[1]) * DIK * 1.3; gl.uniformMatrix4fv(v.uM, false, M); gl.uniform1f(v.uDik, 0); for (const k of ['uZee', 'uOndiep', 'uBordrand']) gl.uniform3f(v[k], 9, 9, 9); gl.uniform1f(v.uSterk, 0); gl.uniform1i(v.uSchaduw, 2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.lab?.tex ?? null); gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(this.bord.vao); gl.drawArrays(gl.TRIANGLES, 0, this.bord.zee + this.bord.rest); m.tekenopdrachten++; gl.colorMask(true, true, true, true);
      // vervagen
      const f = gebruik(P.vaag); gl.uniform1i(f.uBeeld, 0); gl.bindVertexArray(null);
      for (const [van, naar, x, y] of [[A, B, 1.05 / A.w, 0], [B, A, 0, 1.05 / A.h]] as const) { gl.bindFramebuffer(gl.FRAMEBUFFER, naar.f); gl.bindTexture(gl.TEXTURE_2D, van.t); gl.uniform2f(f.uStap, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); m.tekenopdrachten++; }
      gl.bindTexture(gl.TEXTURE_2D, A.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, this.fb[0].t);
    if (n) {
      const u = gebruik(P.land); gl.uniform1f(u.uPx, 1 / cam.F); gl.uniform1f(u.uRand, Math.min(1.9, 0.5 + cam.schaal * 0.4)); gl.uniform1i(u.uSchaduw, 0); kl(u, 'uAccent', 'accent'); kl(u, 'uMeer', 'meer'); kl(u, 'uKleiKleur', 'klei'); gl.uniform1f(u.uKlei, this.klei.x); kl(u, 'uNieuw', 'nieuweDag'); gl.uniform1f(u.uDag, this.dag.x); gl.uniform1f(u.uStreep, 2 ** Math.round(Math.log2(16 / cam.schaal)));
      gl.bindVertexArray(n.vao); for (const [s, c] of reeks) this.tri(s, c);
    }
    { const u = gebruik(P.bord); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(u.uSchaduw, 0); gl.uniform1f(u.uDik, DIK); gl.uniform1f(u.uTijd, this.tijd); gl.uniform1f(u.uGolf, rustig() ? 0 : 1); gl.uniform1f(u.uDiep, Math.min(1, Math.max(0, (cam.schaal - 1.1) / 1.4))); kl(u, 'uZee', 'zee'); kl(u, 'uOndiep', 'ondiep'); kl(u, 'uBordrand', 'rand'); kl(u, 'uLijn', 'lijn');
      gl.bindVertexArray(this.bord.vao); gl.drawArrays(gl.TRIANGLES, 0, this.bord.zee + this.bord.rest); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.LINES, this.bord.lijnBegin, this.bord.lijn); gl.disable(gl.BLEND); m.tekenopdrachten += 2; }
    { const u = gebruik(P.tafel); gl.uniform1i(u.uSchaduw, 0); kl(u, 'uTafel', 'tafel'); gl.uniform1f(u.uVerh, w / h); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); m.tekenopdrachten++; }
    if (this.lab && n && this.labels.zichtbaar) {
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = gebruik(P.label); gl.uniform2f(u.uScherm, cam.W, cam.H); gl.bindTexture(gl.TEXTURE_2D, this.lab.tex); gl.uniform1i(u.uAtlas, 0); kl(u, 'uInkt', 'inkt'); kl(u, 'uHalo', 'halo'); kl(u, 'uAccent', 'accent'); kl(u, 'uOpAccent', 'opAccent');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lab.vast); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.labels.vast); gl.bindBuffer(gl.ARRAY_BUFFER, this.lab.dyn); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.labels.dyn);
      gl.bindVertexArray(this.lab.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.labels.items.length); m.tekenopdrachten++;
    }
    gl.bindVertexArray(null);
  }
  private tri(s: number, c: number) { this.gl.drawElements(this.gl.TRIANGLES, c, this.gl.UNSIGNED_INT, s * 4); this.meting.tekenopdrachten++; this.meting.driehoeken += c / 3; }
  private kiesNiveau() {
    const s = this.cam.schaal; if (s > 3.5 && !this.laden[1]) this.laad(1).catch(() => { /* overzicht blijft bruikbaar */ });
    if (this.actiefNiveau ? s < 7 : s > 8) this.actiefNiveau = this.actiefNiveau ? 0 : 1;
    return this.niveaus[this.actiefNiveau] ?? this.niveaus[0];
  }
  /** Alleen landen in beeld, aaneengesloten stukken in één opdracht. */
  private zichtbareReeksen(n: Niveau): [number, number][] {
    const c = this.cam, h = [[0, 0], [c.W, 0], [0, c.H], [c.W, c.H]].map(([x, y]) => c.grond(x, y)), xs = h.map((p) => p[0]), ys = h.map((p) => p[1]), rand = 60 / c.schaal;
    const a = Math.min(...xs) - rand, b = Math.min(...ys) - rand, d = Math.max(...xs) + rand, e = Math.max(...ys) + rand, uit: [number, number][] = []; let vorig = 0;
    for (const l of this.zichtbaar) {
      const q = n.landDoos; if (q[4 * l] > d || q[4 * l + 2] < a || q[4 * l + 1] > e || q[4 * l + 3] < b) continue;
      const s = n.stukken[2 * l], k = n.stukken[2 * l + 1], v = uit.at(-1); // samenvoegen mag alleen als er geen weggelaten tegel tussen ligt
      if (v && s - (v[0] + v[1]) < 6000 && this.weggelaten[l] === this.weggelaten[vorig]) v[1] = s + k - v[0]; else uit.push([s, k]); vorig = l;
    }
    return uit;
  }
}
