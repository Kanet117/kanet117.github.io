import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && !location.search.includes('motion');
const isMobile = innerWidth < 720;

/* ───────── Escena de fondo: nube de partículas que cambia de forma por sección ───────── */
const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x05060a, 1);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05060a, 0.035);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
camera.position.set(0, 0, 11);

const N = isMobile ? 6000 : 12000;
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

function shape(fn) { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const p = fn(i, i / N); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; } return a; }
const golden = Math.PI * (3 - Math.sqrt(5));
const SHAPES = {
  hero: shape((i, t) => { // cerebro/esfera con ruido
    const y = 1 - t * 2, r = Math.sqrt(1 - y * y), th = golden * i, R = 3.2 + Math.sin(th * 3) * .18 + Math.sin(y * 9) * .15;
    return [Math.cos(th) * r * R, y * R, Math.sin(th) * r * R]; }),
  historia: shape((i, t) => { // doble hélice
    const s = i % 2 ? Math.PI : 0, a = t * Math.PI * 10, y = (t - .5) * 10;
    if (i % 7 === 0) { const k = Math.random(); return [Math.cos(a) * 2 * (2 * k - 1), y, Math.sin(a) * 2 * (2 * k - 1)]; }
    return [Math.cos(a + s) * 2 + rnd(.08), y, Math.sin(a + s) * 2 + rnd(.08)]; }),
  camino: shape((i, t) => { // nudo toroidal
    const u = t * Math.PI * 2 * 3, p = 2, q = 3, r = 2.2 + Math.cos(q * u / 3) * .9;
    return [r * Math.cos(p * u / 3) + rnd(.12), r * Math.sin(p * u / 3) + rnd(.12), Math.sin(q * u / 3) * 1.2 + rnd(.12)]; }),
  vendo: shape((i, t) => { // laptop abierta
    if (t < .5) { const x = rnd(3.4), z = rnd(2.2); return [x, -1.4, z + .6]; }
    const x = rnd(3.4), h = Math.random() * 4.2; return [x, -1.4 + h * Math.cos(.25), -1.6 - h * Math.sin(.25)]; }),
  ideas: shape((i, t) => { // domo / búnker
    if (t < .25) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 4.5; return [Math.cos(a) * r, -1.8, Math.sin(a) * r]; }
    const th = golden * i, y = Math.random(), r = Math.sqrt(1 - y * y) * 3.4; return [Math.cos(th) * r, -1.8 + y * 3.4, Math.sin(th) * r]; }),
  stack: shape((i, t) => { // galaxia espiral
    const arm = i % 4, r = Math.pow(Math.random(), .6) * 5, a = r * 1.1 + arm * Math.PI / 2;
    return [Math.cos(a) * r + rnd(.25), rnd(.25) * (1 - r / 6), Math.sin(a) * r + rnd(.25)]; }),
  contacto: shape((i, t) => { // corazón 3D
    const a = Math.random() * Math.PI * 2, b = rnd(1);
    const x = 16 * Math.pow(Math.sin(a), 3), y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    const k = .17 * Math.sqrt(1 - b * b * .7); return [x * k, y * k + .4, b * 1.4]; }),
};

const geo = new THREE.BufferGeometry();
const pos = SHAPES.hero.slice();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const col = new Float32Array(N * 3), seed = new Float32Array(N);
const pal = [new THREE.Color('#7c5cff'), new THREE.Color('#00e5c3'), new THREE.Color('#ff5c8a'), new THREE.Color('#ffc94d')];
for (let i = 0; i < N; i++) {
  const t = i / N, c = pal[Math.floor(t * 3)].clone().lerp(pal[Math.floor(t * 3) + 1], (t * 3) % 1);
  col.set([c.r, c.g, c.b], i * 3); seed[i] = Math.random();
}
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  uniforms: { uTime: { value: 0 }, uSize: { value: (isMobile ? 70 : 95) * Math.min(devicePixelRatio, 2) }, uMouse: { value: new THREE.Vector3(99, 99, 0) } },
  vertexShader: `uniform float uTime; uniform float uSize; uniform vec3 uMouse; attribute float seed; varying vec3 vC; varying float vA;
    void main(){ vec3 p = position;
      p += 0.06*vec3(sin(uTime*1.3+seed*40.), cos(uTime*1.1+seed*30.), sin(uTime*.9+seed*20.));
      vec4 mv = modelViewMatrix*vec4(p,1.);
      vec4 w = modelMatrix*vec4(p,1.); float d = distance(w.xy, uMouse.xy);
      float push = smoothstep(1.6, 0., d); mv.xy += normalize(w.xy-uMouse.xy+1e-4)*push*.9;
      gl_Position = projectionMatrix*mv; gl_PointSize = uSize*(0.35+seed*.65)/(-mv.z) * (1.+push*1.5);
      vC = color*(1.+push*1.2); vA = .55+.45*sin(uTime*2.+seed*60.); }`,
  fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard;
      float a = smoothstep(.5,0.,d); gl_FragColor = vec4(vC, a*a*vA); }`,
});
const cloud = new THREE.Points(geo, mat);
const group = new THREE.Group(); group.add(cloud); scene.add(group);

// estrellas lejanas
{
  const g = new THREE.BufferGeometry(), M = 2500, a = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) a.set([rnd(60), rnd(40), -10 - Math.random() * 60], i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .08, color: 0x8b93a7, transparent: true, opacity: .6 })));
}

let target = SHAPES.hero, current = 'hero';
const sections = [...document.querySelectorAll('section')];
const shapeFor = { hero: 'hero', numeros: 'hero', historia: 'historia', camino: 'camino', vendo: 'vendo', ideas: 'ideas', stack: 'stack', contacto: 'contacto' };
const offsetX = { hero: 3.2, numeros: 0, historia: 3.6, camino: 3.4, vendo: 0, ideas: 0, stack: 0, contacto: 0 };
const cloudOpacity = { numeros: .45, vendo: .35, ideas: .35, stack: .55 };
let ox = isMobile ? 0 : offsetX.hero, oxT = ox, alpha = 1, alphaT = 1;
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; const id = e.target.id, s = shapeFor[id] || 'hero';
  if (s !== current) { current = s; target = SHAPES[s]; burst(); }
  oxT = isMobile ? 0 : (offsetX[id] ?? 0); alphaT = cloudOpacity[id] ?? 1;
}), { threshold: .45 });
sections.forEach(s => io.observe(s));

const mouse = new THREE.Vector2(), mouseW = new THREE.Vector3(99, 99, 0);
addEventListener('pointermove', e => {
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  const v = new THREE.Vector3(mouse.x, mouse.y, .5).unproject(camera).sub(camera.position).normalize();
  mouseW.copy(camera.position).add(v.multiplyScalar(-camera.position.z / v.z));
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  pr.setSize(w, h, false); pcam.aspect = w / h; pcam.updateProjectionMatrix();
}

/* ───────── Capa delantera: objetos realistas que "salen" de la pantalla ───────── */
const popC = document.getElementById('pop');
const pr = new THREE.WebGLRenderer({ canvas: popC, antialias: true, alpha: true });
pr.setPixelRatio(Math.min(devicePixelRatio, 2));
pr.toneMapping = THREE.ACESFilmicToneMapping;
const pscene = new THREE.Scene();
pscene.environment = new THREE.PMREMGenerator(pr).fromScene(new RoomEnvironment(), .04).texture;
const pcam = new THREE.PerspectiveCamera(50, 1, .05, 100); pcam.position.z = 8;
const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(3, 4, 5); pscene.add(key);

const geos = [new THREE.IcosahedronGeometry(.5, 0), new THREE.TorusKnotGeometry(.35, .12, 160, 24), new THREE.OctahedronGeometry(.5, 0),
  new THREE.TorusGeometry(.4, .14, 32, 64), new THREE.DodecahedronGeometry(.45, 0), new THREE.CapsuleGeometry(.22, .5, 8, 24)];
const mats = [
  new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, thickness: .8, ior: 1.5, iridescence: 1, iridescenceIOR: 1.3 }),
  new THREE.MeshPhysicalMaterial({ color: 0x7c5cff, metalness: 1, roughness: .15, clearcoat: 1 }),
  new THREE.MeshPhysicalMaterial({ color: 0x00e5c3, metalness: .9, roughness: .2, clearcoat: 1 }),
  new THREE.MeshPhysicalMaterial({ color: 0xff5c8a, metalness: .6, roughness: .25, clearcoat: 1, sheen: 1 }),
  new THREE.MeshPhysicalMaterial({ color: 0xffc94d, metalness: 1, roughness: .1 }),
];
const flyers = [];
function spawn(x = rnd(3), y = rnd(2)) {
  if (reduce || flyers.length > 26) return;
  const m = new THREE.Mesh(geos[Math.floor(Math.random() * geos.length)], mats[Math.floor(Math.random() * mats.length)]);
  m.position.set(x, y, -18 - Math.random() * 6);
  m.userData = { v: new THREE.Vector3(x * .08 + rnd(.4), y * .08 + rnd(.3), 9 + Math.random() * 5), r: new THREE.Vector3(rnd(2), rnd(2), rnd(2)) };
  m.scale.setScalar(.7 + Math.random() * .9);
  pscene.add(m); flyers.push(m);
}
function burst(n = 5) { for (let i = 0; i < n; i++) setTimeout(() => spawn(), i * 140); }
addEventListener('click', e => {
  if (e.target.closest('a,.ev,.card')) return;
  const v = new THREE.Vector3(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, .5).unproject(pcam).sub(pcam.position).normalize();
  const p = pcam.position.clone().add(v.multiplyScalar(26));
  for (let i = 0; i < 4; i++) setTimeout(() => spawn(p.x * .7 + rnd(.4), p.y * .7 + rnd(.4)), i * 90);
});

/* ───────── Bucle ───────── */
const clock = new THREE.Clock(); let scrollY0 = 0;
resize(); addEventListener('resize', resize);
function tick() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  mat.uniforms.uTime.value = t;
  mat.uniforms.uMouse.value.lerp(mouseW, .15);
  const k = reduce ? 1 : 1 - Math.pow(.02, dt);
  for (let i = 0; i < N * 3; i++) pos[i] += (target[i] - pos[i]) * k * (.6 + seed[(i / 3) | 0] * .8);
  geo.attributes.position.needsUpdate = true;
  ox += (oxT - ox) * k; alpha += (alphaT - alpha) * k;
  mat.opacity = alpha; mat.uniforms.uSize.value = (isMobile ? 70 : 95) * Math.min(devicePixelRatio, 2) * (.4 + alpha * .6);
  group.position.x = ox;
  group.rotation.y += dt * .12 + (scrollY - scrollY0) * .0008; scrollY0 = scrollY;
  group.rotation.x += (mouse.y * .25 - group.rotation.x) * .05;
  group.rotation.z += (-mouse.x * .1 - group.rotation.z) * .05;
  camera.position.x += (mouse.x * .6 - camera.position.x) * .04; camera.position.y += (mouse.y * .4 - camera.position.y) * .04;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);

  for (let i = flyers.length - 1; i >= 0; i--) {
    const m = flyers[i], u = m.userData;
    m.position.addScaledVector(u.v, dt); m.rotation.x += u.r.x * dt; m.rotation.y += u.r.y * dt; m.rotation.z += u.r.z * dt;
    if (m.position.z > pcam.position.z + 1) { pscene.remove(m); flyers.splice(i, 1); }
  }
  if (!reduce && Math.random() < dt * .25) spawn();
  pr.render(pscene, pcam);
  requestAnimationFrame(tick);
}
tick();
setTimeout(() => burst(7), 900);

/* ───────── Interfaz ───────── */
// palabra que rota
const words = ['agentes de IA', 'productos', 'negocios', 'chatbots', 'videos con IA', 'equipos'];
const rot = document.getElementById('rot'); let wi = 0;
(async function loop() {
  for (;;) {
    const w = words[wi++ % words.length];
    for (let i = rot.textContent.length; i >= 0; i--) { rot.textContent = rot.textContent.slice(0, i); await sleep(35); }
    for (let i = 1; i <= w.length; i++) { rot.textContent = w.slice(0, i); await sleep(70); }
    await sleep(1700);
  }
})();
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// aparecer al entrar
const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: .15 });
document.querySelectorAll('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 90 + 'ms'; rv.observe(el); });

// contadores
const cnt = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; cnt.unobserve(e.target);
  const el = e.target, n = +el.dataset.n, dec = +(el.dataset.dec || 0), pre = el.dataset.pre || '', suf = el.dataset.suf || '', t0 = performance.now();
  (function f(now) { const p = Math.min((now - t0) / 1600, 1), v = n * (1 - Math.pow(1 - p, 3));
    el.textContent = pre + v.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; if (p < 1) requestAnimationFrame(f); })(t0);
}), { threshold: .6 });
document.querySelectorAll('[data-n]').forEach(el => cnt.observe(el));

// historia: se ilumina el párrafo central
const ps = [...document.querySelectorAll('.story p')];
addEventListener('scroll', () => { const c = innerHeight * .5;
  ps.forEach(p => { const r = p.getBoundingClientRect(); p.classList.toggle('on', r.top < c + 60 && r.bottom > c - 160); }); }, { passive: true });

// línea de tiempo (CV)
const EV = [
  ['2021 – 2025', 'Prepa P-TECH (IBM + UdeG)', 'Escuela', 'Tecnólogo Profesional en Informática en la Escuela Politécnica «Ing. Jorge Matute Remus». Promedio 93.93. Beca al Desempeño Sobresaliente en 2024.'],
  ['mar – oct 2024', 'Investigación en la UdeG', 'Ciencia', 'Con la Dra. Rocío Liliana Zepeda Vidrio: autoestima y género en tres prepas. Depuré una base de más de 1,200 personas y la analicé con T-Student, ANOVA y Chi-cuadrada.'],
  ['mar 2025', 'AstroHackathon · 2.º lugar nacional', 'Premio', '48 horas para construir «MiVotoSeguro». Aporté ideación y frontend.'],
  ['may – ago 2025', 'IBM · Desarrollador de IA', 'IBM', 'Agente de IA en Slack conectado por SSH al almacenamiento DS8K: ejecuta pruebas y avisa el resultado. RAG con la documentación. Lo presenté en inglés a directivos. Evaluación final 5/5 unánime.'],
  ['may 2025 – ago 2026', 'Chaptter · Cofundador y CTO', 'Startup', 'Arquitectura multiagente de chatbots de WhatsApp para PyMEs (RAG con Supabase/pgvector y Gemini) y dashboard en React. También negocio, marketing y ventas. US$25k en créditos de Google for Startups y Startup Garden de Talent Land 2026.'],
  ['2025 – 2026', 'TSU en Tecnologías de la Información', 'Escuela', 'CUCEA, UdeG. Promedio 96.64. Beca al Desempeño Sobresaliente otra vez en 2026.'],
  ['oct 2025 – ago 2026', 'OkBot y SooMuch (vía Epsilon)', 'Producción', 'Escribí la plataforma completa de chatbots OkBot y la arquitectura de pagos con Stripe Connect de SooMuch. Los dos en producción.'],
  ['nov 2025 – jun 2026', 'Portal del Coloquio, CUCEA-UdeG', 'Web', 'Portal oficial ccas.cucea.udg.mx: interfaz entregada en una semana sobre Drupal 10, con una wiki para que el personal lo mantenga.'],
  ['ene – mar 2026', 'Mentor en el Tec y consultor de IA', 'Comunidad', 'Ponente de «¿Cómo funciona la IA?» en un hackathon en el Tec de Monterrey Gdl. Consultor de RAG y capacitación para Reinventa.'],
  ['abr 2026 – hoy', 'Comité del IV Foro Internacional de Derecho y Tecnología', 'Academia', '1 de 11 integrantes en el CUCEA. Homologación de libros de la serie «Innovación Jurídica en la era digital».'],
  ['jun – oct 2026', 'Instructor de IA y automatización', 'Docencia', 'Tres grupos en Top Learning, uno de 75 personas. Antes diseñé la currícula y di un taller de IA en mi prepa.'],
  ['oct 2026 – hoy', 'OpenFix y la empresa de agentes', 'Ahora', 'Fundé OpenFix. Construyo un sistema de agentes que produce shorts animados, mide resultados y opera con candados y presupuesto.'],
];
const tl = document.getElementById('tl');
EV.forEach(([w, t, tag, d]) => {
  const el = document.createElement('div'); el.className = 'ev reveal';
  el.innerHTML = `<div class="box"><div class="when">${w}</div><div class="what">${t}<span class="tag">${tag}</span></div><div class="more">${d}</div></div>`;
  el.onclick = () => { el.classList.toggle('open'); if (el.classList.contains('open')) spawn(rnd(2), rnd(1.5)); };
  tl.appendChild(el); rv.observe(el);
});

// tarjetas con inclinación 3D
document.querySelectorAll('.card').forEach(c => {
  const g = c.querySelector('.glow');
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(10px)`;
    g.style.left = e.clientX - r.left - 130 + 'px'; g.style.top = e.clientY - r.top - 130 + 'px'; });
  c.addEventListener('pointerleave', () => c.style.transform = '');
});

// terminal
const term = document.getElementById('term');
const LINES = [
  ['pr', '$ ', 'empresa estado'],
  ['ok', '✓ ', 'video ........ 3 agentes · listo'],
  ['ok', '✓ ', 'ventas ....... borradores esperando mi «sí»'],
  ['ok', '✓ ', 'redes ........ midiendo a las 24 h, 72 h y 7 días'],
  ['y', '◐ ', 'presupuesto .. dentro del tope del día'],
  ['pr', '$ ', 'kanet aprobar --solo-lo-importante'],
  ['ok', '→ ', 'el humano decide; los agentes ejecutan.'],
];
const ti = new IntersectionObserver(async es => { if (!es[0].isIntersecting) return; ti.disconnect();
  for (const [c, p, s] of LINES) { const span = document.createElement('span'); span.className = c; span.textContent = p; term.appendChild(span);
    for (const ch of s) { term.append(ch); await sleep(22); } term.append('\n'); await sleep(260); } }, { threshold: .5 });
ti.observe(term);
