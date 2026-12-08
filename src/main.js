import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { STRINGS } from "./strings.js";
import A_OUTLINE from "./a-outline.json";

gsap.registerPlugin(ScrollTrigger);

/* smooth, eased scrolling for wheel and trackpad (touch keeps the phone's own
   scrolling); ScrollTrigger reads the same scroll so every scene stays in sync */
const lenis = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ? null
  // wheel and touch never scroll through Lenis directly: "one gesture, one step"
  // below turns every gesture into a single scrollTo, which Lenis animates
  : new Lenis({ lerp: 0.09, anchors: true, virtualScroll: () => false });
if (lenis) {
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isNarrow = () => window.innerWidth <= 860;


/* ------------------------------------------------------------ language (VI / EN) */
const META = {
  en: { title: "Aura Flux — Custom software, applied AI and cloud platforms",
        desc: "Aura Flux designs, builds and runs custom software, AI features and cloud platforms for teams that have outgrown off-the-shelf tools.",
        required: (label) => `Fill in “${label}” to send your message.`,
        email: "Enter an email address like name@company.com.",
        opening: "Your email app is opening with the message filled in. Press send there to reach us.",
        subject: "New project enquiry" },
  vi: { title: "Aura Flux — Phần mềm riêng, AI ứng dụng và nền tảng đám mây",
        desc: "Aura Flux thiết kế, xây dựng và vận hành phần mềm riêng, tính năng AI và nền tảng đám mây cho doanh nghiệp.",
        required: (label) => `Điền “${label}” để gửi tin nhắn.`,
        email: "Nhập địa chỉ email dạng ten@congty.com.",
        opening: "Ứng dụng email đang mở với nội dung đã điền sẵn. Bấm gửi ở đó để liên hệ với chúng tôi.",
        subject: "Yêu cầu dự án mới" },
};
const params = new URLSearchParams(location.search);
let lang = params.get("lang") || localStorage.getItem("auraflux-lang") || ((navigator.language || "").toLowerCase().startsWith("vi") ? "vi" : "en");
if (!STRINGS[lang]) lang = "en";

function applyLang(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const text = STRINGS[lang][el.dataset.i18n];
    if (text) el.textContent = text;
  });
  document.querySelectorAll("[data-i18n-alt]").forEach((el) => { el.alt = STRINGS[lang][el.dataset.i18nAlt] || ""; });
  document.querySelectorAll("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", STRINGS[lang][el.dataset.i18nLabel] || ""));
  document.title = META[lang].title;
  document.querySelector('meta[name="description"]').setAttribute("content", META[lang].desc);
  document.querySelectorAll(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  localStorage.setItem("auraflux-lang", lang);
  document.dispatchEvent(new Event("langchange"));
  ScrollTrigger.refresh();
}
document.querySelectorAll(".lang button").forEach((b) => b.addEventListener("click", () => applyLang(b.dataset.lang)));
applyLang(lang);

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 11);

const key = new THREE.DirectionalLight(0xffffff, 0.55);
scene.add(new THREE.AmbientLight(0xffffff, 0.12));
key.position.set(3, 5, 6);
scene.add(key);

/* -------------------------------------------------------------- the "A" mark
   The outline is traced from the logo file itself (src/a-outline.json), so the
   rounded apex, the short left leg and the long right leg match it exactly. */
const mark = new THREE.Group();
scene.add(mark);
const spin = new THREE.Group(); // user-driven rotation lives here
mark.add(spin);

const A_SCALE = 0.86;
/* The traced outline is a polygon: its rounded corners (apex, feet, the inner
   notch) are only a few points each, which reads as facets. Every corner gets a
   curve instead: each one starts halfway along a short edge (so a cluster of
   points turns into one continuous arc, like the logo) or a fixed distance
   along a long edge (so long straight sides only lose their hard tip). */
function roundedShape(points, radius) {
  const n = points.length;
  const shape = new THREE.Shape();
  const cut = (a, b) => {
    const len = a.distanceTo(b);
    return a.clone().lerp(b, Math.min(radius, len / 2) / len);
  };
  points.forEach((v, i) => {
    const prev = points[(i - 1 + n) % n], next = points[(i + 1) % n];
    const a = cut(v, prev), b = cut(v, next);
    if (i === 0) shape.moveTo(a.x, a.y); else shape.lineTo(a.x, a.y);
    shape.quadraticCurveTo(v.x, v.y, b.x, b.y);
  });
  shape.closePath();
  return shape;
}
const shape = roundedShape(A_OUTLINE.outline.map(([x, y]) => new THREE.Vector2(x * A_SCALE, y * A_SCALE)), 0.2);

// soft shading across the curved walls, hard edges kept where faces really turn
const aGeo = toCreasedNormals(new THREE.ExtrudeGeometry(shape, {
  depth: 0.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 10, curveSegments: 14,
}), Math.PI / 5);
aGeo.center();

/* Colour as in the logo: the left leg and the top are solid deep navy; the
   right leg carries a lighter sheen that starts where it meets the left leg
   and deepens toward its outer edge. */
{
  // sampled from the logo file (public/logo.webp)
  const deep = new THREE.Color("#001f5a");
  const sheen = new THREE.Color("#334e79");
  const rightDeep = new THREE.Color("#0e3165");
  const pos = aGeo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  // the seam between the legs runs from the apex down to the inner notch
  const seamX = (y) => (-0.09 + (y - 1.58) * 0.172) * A_SCALE;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const d = x - seamX(y / A_SCALE * 1); // distance into the right leg
    const inRight = THREE.MathUtils.smoothstep(d, -0.02, 0.06);
    const along = THREE.MathUtils.clamp(d / 1.0, 0, 1);
    c.copy(sheen).lerp(rightDeep, along);
    c.lerp(deep, 1 - inRight);
    col.set([c.r, c.g, c.b], i * 3);
  }
  aGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
}
/* The front and back faces show the logo's colours exactly: no light and no
   tone mapping touch them. The rounded bevel and the side walls stay lit, so
   the mark still reads as a solid object when it turns. */
const aFaceMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const aSideMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true, metalness: 0.05, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.06,
});
const aMesh = new THREE.Mesh(aGeo, [aFaceMat, aSideMat]);
spin.add(aMesh);

/* ------------------------------------------------------------ the orbit ring */
const N = reduceMotion ? 1800 : 3400;
const base = new Float32Array(N * 4); // angle, radial jitter, vertical jitter, speed variance
for (let i = 0; i < N; i++) {
  base[i * 4] = (i / N) * Math.PI * 2 + Math.random() * 0.02;
  base[i * 4 + 1] = (Math.random() * 2 - 1) * Math.pow(Math.random(), 0.6);
  base[i * 4 + 2] = Math.random() * 2 - 1;
  base[i * 4 + 3] = 0.85 + Math.random() * 0.3;
}
const positions = new Float32Array(N * 3);
const push = new Float32Array(N * 2); // smoothed cursor displacement (local xz)
const ringGeo = new THREE.BufferGeometry();
ringGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.45, "rgba(255,255,255,.85)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const ringMat = new THREE.PointsMaterial({
  size: 0.1, map: dotTexture(), transparent: true, depthWrite: false, color: new THREE.Color("#8a8f99"), sizeAttenuation: true,
});
const ring = new THREE.Points(ringGeo, ringMat);
// tilt first, then lean (ZXY): the ring's long axis stays in the screen plane, so
// it crosses the letter's plane only at its two tips, well clear of the A, and
// passes in front of the A at the bottom and behind it at the top — never through it
ring.rotation.order = "ZXY";
ring.rotation.set(0.35, 0, 0.42); // tilted like the swoosh in the logo: low on the left, rising to the right
ring.position.set(0, -0.3, 0); // hugs the lower half of the letter, as the swoosh does in the logo
ring.frustumCulled = false; // points start parked off-screen, so the first bounds would cull the ring forever
spin.add(ring);

/* ---------------------------------------------------------- shape presets
   Each service and each project stage gives the orbit its own character.
   Every preset keeps the orbit (thickness included) clear of the A's 0.52-deep
   body, so no particle ever sits inside or on the letter. */
const RING = {
  idle:     { rx: 2.2, rz: 1.46, th: 0.07, split: 0,    speed: 0.22, color: "#8a8f99" },
  product:  { rx: 2.2, rz: 1.46, th: 0.04, split: 0,    speed: 0.55, color: "#3b63f5" },
  ai:       { rx: 2.25,rz: 1.53, th: 0.04, split: 0.2,  speed: 0.45, color: "#3b63f5" },
  cloud:    { rx: 2.6, rz: 1.97, th: 0.28, split: 0,    speed: 0.16, color: "#7f8fb8" },
  modern:   { rx: 2.2, rz: 1.46, th: 0.02, split: 0,    speed: 0.9,  color: "#0e1f5b" },
  step0:    { rx: 2.55,rz: 1.88, th: 0.2,  split: 0,    speed: 0.12, color: "#9aa0aa" },
  step1:    { rx: 2.4, rz: 1.7,  th: 0.13, split: 0,    speed: 0.22, color: "#7f8fb8" },
  step2:    { rx: 2.2, rz: 1.46, th: 0.08, split: 0,    speed: 0.4,  color: "#3b63f5" },
  step3:    { rx: 2.2, rz: 1.46, th: 0.025,split: 0,    speed: 0.7,  color: "#3b63f5" },
  dark:     { rx: 2.25,rz: 1.5,  th: 0.06, split: 0,    speed: 0.3,  color: "#9fb4ff" },
};
const ringNow = { ...RING.idle, colorObj: new THREE.Color(RING.idle.color) };
let ringTarget = RING.idle;
let sectionRing = RING.idle;
function setRing(name) { ringTarget = RING[name] || sectionRing; }

/* Where the mark sits for each section, measured from the real layout in CSS
   pixels: the free zone beside the content, its centre and how much room it
   has. Converting to world units every frame keeps the mark framed the same
   way on a phone, a laptop and a 4K screen. */
const MAX_CONTENT = 1440;
const MARK_W = 4.4, MARK_H = 3.1; // world-space size of the A plus its ring at scale 1

function layout() {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const pad = Math.min(72, Math.max(20, vw * 0.05));
  const left = Math.max(pad, (vw - MAX_CONTENT) / 2);
  const width = vw - left * 2;
  return { vw, vh, left, width };
}

// each returns { cx, cy, w, h } in CSS pixels: the box the mark should fill.
// On phones the mark belongs to the hero only; below it, text needs the whole width.
const contactForm = document.getElementById("contact-form");
const contactMark = document.querySelector(".lockup-mark");
const heroSec = document.getElementById("top");
// Off stage, the mark keeps its hero size and slides out past the right edge,
// so it never lingers on screen as a tiny shrinking logo.
const HIDDEN = (vw, vh) => ({ cx: vw * 1.75, cy: heroSec.getBoundingClientRect().top + vh * 0.27, w: vw * 0.86, h: vh * 0.34, pin: true });
const PLACE = {
  top: ({ vw, vh, left, width }, narrow) => narrow
    // phones: the mark sits in the hero's own space above the headline and
    // scrolls away with it, so the text never slides up underneath it
    ? { cx: vw / 2, cy: heroSec.getBoundingClientRect().top + vh * 0.27, w: vw * 0.86, h: vh * 0.34, pin: true }
    : { cx: left + width * 0.73, cy: vh * 0.5, w: width * 0.5, h: vh * 0.62 },
  services: ({ vw, vh, left, width }, narrow) => {
    if (narrow) return HIDDEN(vw, vh);
    const start = left + Math.min(760, vw * 0.58) + 48;
    return { cx: (start + left + width) / 2, cy: vh * 0.52, w: left + width - start, h: vh * 0.5 };
  },
  approach: ({ vw, vh, left, width }, narrow) => {
    if (narrow) return HIDDEN(vw, vh);
    const start = left + 700;
    return { cx: (start + left + width) / 2, cy: vh * 0.5, w: left + width - start, h: vh * 0.58 };
  },
  // Work and contact: the mark becomes a large backdrop behind the content,
  // off-centre to the right and bleeding past the edge; the glass cards and
  // form blur it, so it reads as depth rather than as a second subject.
  work: ({ vw, vh, left, width }, narrow) => narrow
    ? { cx: vw * 0.62, cy: vh * 0.58, w: vw * 1.2, h: vh * 0.62, max: 2.2 }
    : { cx: left + width * 0.9, cy: vh * 0.56, w: width * 0.7, h: vh * 0.9, max: 2.2 },
  gallery: (L, narrow) => PLACE.work(L, narrow),
  // contact: on desktop the mark forms the logo lockup with the AURA FLUX name;
  // without room for it, it stands right of the form, tucked in at the edge.
  contact: ({ vw, vh }, narrow) => {
    if (narrow) return { cx: vw * 0.55, cy: vh * 0.64, w: vw * 1.2, h: vh * 0.55, max: 2.2 };
    // desktop: the mark lands in the lockup box under the headline, with the
    // AURA FLUX name beside it, the way the logo is built
    const form = contactForm.getBoundingClientRect();
    const m = contactMark.getBoundingClientRect();
    if (m.width > 60 && m.height > 40) {
      return { cx: m.left + m.width / 2, cy: m.top + m.height / 2, w: m.width, h: m.height, max: 2 };
    }
    const start = form.right + 48;
    const free = vw - start;
    return free >= 340
      ? { cx: start + free / 2, cy: vh * 0.5, w: free - 48, h: vh * 0.66, max: 1.5 }
      : { cx: start + free / 2 + 40, cy: vh * 0.5, w: Math.max(free, 200) + 120, h: vh * 0.6, max: 1.3 };
  },
};
const introOn = document.documentElement.classList.contains("intro-on");
let introRunning = introOn;
let sectionPlace = PLACE.top;
let place = PLACE.top;
const markNow = { x: 0, y: 0, s: 0.0001, init: false };
const markVel = { x: 0, y: 0, s: 0 };
const markGoal = { x: 0, y: 0, s: 1 };

function computeGoal() {
  const L = layout();
  const box = place(L, L.vw <= 860);
  const unitsPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z) / L.vh;
  markGoal.x = (box.cx - L.vw / 2) * unitsPerPx;
  markGoal.y = -(box.cy - L.vh / 2) * unitsPerPx;
  markGoal.pin = !!box.pin;
  markGoal.s = Math.min((box.w * unitsPerPx) / MARK_W, (box.h * unitsPerPx) / MARK_H, box.max ?? 1.25);
  if (!markNow.init) { Object.assign(markNow, markGoal); markNow.init = true; }
}

/* ------------------------------------------------------------- interaction */
const pointer = new THREE.Vector2(9, 9);
let pointerActive = false;
let dragging = false, lastX = 0, velY = 0, tilt = 0;

let startX = 0, startY = 0, touchDrag = false, touchDecided = false;
window.addEventListener("pointermove", (e) => {
  // hover effects (ring bend, lean toward the cursor) are for a mouse only: a
  // finger has no hover, and its last spot would otherwise stay "pressed" forever
  if (e.pointerType === "mouse") {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    pointerActive = true;
  }
  if (!dragging) return;
  if (touchDrag && !touchDecided) {
    // on touch, a mostly vertical swipe is a scroll, not a turn of the mark
    const dx = Math.abs(e.clientX - startX), dy = Math.abs(e.clientY - startY);
    if (dx < 8 && dy < 8) return;
    touchDecided = true;
    if (dy > dx) { endDrag(); return; }
  }
  velY = (e.clientX - lastX) * 0.006;
  spin.rotation.y += velY;
  lastX = e.clientX;
});
document.addEventListener("pointerleave", () => { pointerActive = false; });
canvas.addEventListener("pointerdown", (e) => {
  dragging = true; lastX = startX = e.clientX; startY = e.clientY; velY = 0;
  touchDrag = e.pointerType !== "mouse"; touchDecided = false;
  canvas.classList.add("dragging");
  canvas.setPointerCapture(e.pointerId);
});
const endDrag = () => { dragging = false; canvas.classList.remove("dragging"); };
canvas.addEventListener("pointerup", endDrag);
// the browser took the gesture over (a scroll): no leftover spin from it
canvas.addEventListener("pointercancel", () => { endDrag(); velY = 0; });

/* services: hover/focus previews a shape, click opens the description */
const serviceButtons = [...document.querySelectorAll(".service")];
let openService = null;
serviceButtons.forEach((btn) => {
  const state = btn.dataset.state;
  btn.addEventListener("pointerenter", () => setRing(state));
  btn.addEventListener("focus", () => setRing(state));
  btn.addEventListener("pointerleave", () => setRing(openService ? openService.dataset.state : null));
  btn.addEventListener("blur", () => setRing(openService ? openService.dataset.state : null));
  btn.addEventListener("click", () => {
    const willOpen = btn.getAttribute("aria-expanded") !== "true";
    serviceButtons.forEach((b) => b.setAttribute("aria-expanded", "false"));
    btn.setAttribute("aria-expanded", String(willOpen));
    openService = willOpen ? btn : null;
    setRing(willOpen ? state : null);
  });
});

/* sections move the mark and set the resting shape of the ring */
const sectionRingName = { top: "idle", services: "idle", approach: "step0", work: "idle", gallery: "idle", contact: "dark" };
document.querySelectorAll("main > section").forEach((sec) => {
  ScrollTrigger.create({
    trigger: sec,
    // a section owns the mark while it crosses the middle of the screen
    start: "top center",
    end: "bottom center",
    onToggle: (self) => {
      if (!self.isActive) return;
      sectionPlace = PLACE[sec.id] || PLACE.top;
      if (!introRunning) place = sectionPlace;
      sectionRing = RING[sectionRingName[sec.id]] || RING.idle;
      if (sec.id !== "services") { openService = null; serviceButtons.forEach((b) => b.setAttribute("aria-expanded", "false")); }
      ringTarget = sectionRing;
    },
  });
});

/* approach: each stage tightens the orbit, from scattered to exact.
   When the whole section fits on the screen (desktop), the stages are stepped
   by the scroll gestures (see "one gesture, one step"): stage 1 lights on
   arrival, each further gesture lights the next one. When it does not fit
   (phones), a stage lights as it crosses the lower part of the screen. */
const steps = [...document.querySelectorAll(".step")];
const stepsList = document.querySelector(".steps");
const approachSec = document.getElementById("approach");
const approachFits = () => !!lenis && approachSec.offsetHeight <= window.innerHeight + 2;
let stage = 0;

/* One frosted card glides between the stages instead of each stage fading
   its own: it is measured against the layout the stages will end in, and the
   opening and closing descriptions tween between exact pixel heights, so the
   card, the descriptions and every title below all move in one motion. */
const stepCard = document.createElement("span");
stepCard.className = "steps-card";
stepCard.setAttribute("aria-hidden", "true");
stepCard.setAttribute("role", "presentation");
stepsList.prepend(stepCard);
const stepTexts = steps.map((s) => s.querySelector("p"));
const collapses = () => window.matchMedia("(min-width: 861px)").matches;
let stepTween = null;

function layoutSteps(animate) {
  const fold = collapses();
  // where everything ends up: apply the end state at once and measure it
  const from = stepTexts.map((p) => p.getBoundingClientRect().height);
  stepTexts.forEach((p, j) => {
    const open = !fold || j === stage;
    gsap.set(p, { height: open ? "auto" : 0, opacity: open ? 1 : 0, marginTop: open ? 8 : 0 });
  });
  const to = stepTexts.map((p) => p.getBoundingClientRect().height);
  const li = steps[stage];
  const card = { y: li.offsetTop, h: li.offsetHeight };
  stepTween?.kill();
  if (!animate || reduceMotion) {
    gsap.set(stepCard, { y: card.y, height: card.h, opacity: 1 });
    return;
  }
  // then play it from where it was
  stepTexts.forEach((p, j) => gsap.set(p, { height: from[j] }));
  const ease = "power3.inOut", duration = 0.7;
  stepTween = gsap.timeline()
    .to(stepCard, { y: card.y, height: card.h, opacity: 1, duration, ease }, 0);
  stepTexts.forEach((p, j) => {
    const open = !fold || j === stage;
    stepTween.to(p, {
      height: to[j], opacity: open ? 1 : 0, marginTop: open ? 8 : 0,
      duration, ease, clearProps: open ? "height" : "",
    }, open ? 0.05 : 0);
  });
}

function setStage(i, ring = true, animate = true) {
  const next = Math.max(0, Math.min(steps.length - 1, i));
  const changed = next !== stage;
  stage = next;
  steps.forEach((s, j) => {
    s.classList.toggle("is-active", j === stage);
    s.classList.toggle("is-done", j < stage);
  });
  if (changed || !animate) layoutSteps(animate);
  if (!ring) return;
  sectionRing = RING[`step${stage}`];
  ringTarget = sectionRing;
}
// text length (language) and width change the heights: measure again
window.addEventListener("resize", () => layoutSteps(false));
document.addEventListener("langchange", () => layoutSteps(false));
setStage(0, false, false); // lights stage 1 only; the ring keeps the hero's shape
// arriving from above starts at stage 1, coming back from below at the last one
ScrollTrigger.create({
  trigger: approachSec,
  start: "top center",
  end: "bottom center",
  onToggle: (self) => { if (self.isActive && approachFits()) setStage(self.direction > 0 ? 0 : steps.length - 1); },
});
steps.forEach((step, i) => {
  ScrollTrigger.create({
    trigger: step,
    start: "top 62%",
    end: "bottom 62%",
    onToggle: (self) => { if (self.isActive && !approachFits()) setStage(i); },
  });
});

let wordWaiting = false, revealWord = () => {};
/* contact: once the mark has landed, the AURA FLUX name runs out from behind
   it, left to right, settling from a soft blur; it plays on every arrival */
{
  const word = document.querySelector(".lockup-word");
  if (word) {
    const hidden = { clipPath: "inset(0 100% 0 0)", x: -36, opacity: 0, filter: "blur(10px)" };
    gsap.set(word, reduceMotion ? { clipPath: "inset(0 0% 0 0)" } : hidden);
    let tween = null;
    ScrollTrigger.create({
      trigger: "#contact",
      start: "top center",
      onToggle: (self) => {
        if (reduceMotion) return;
        tween?.kill();
        wordWaiting = self.isActive;
        if (!self.isActive) tween = gsap.to(word, { ...hidden, duration: 0.3, ease: "power2.in" });
      },
    });
    // the name runs out only once the mark has come to rest in its spot, so it
    // never slides across a mark that is still moving or growing
    revealWord = () => {
      tween?.kill();
      tween = gsap.to(word, { clipPath: "inset(0 0% 0 0)", x: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "expo.out" });
    };
  }
}

/* ------------------------------------------------------------------- intro
   1. The orbit from the logo draws itself across the middle of the screen,
      a small light running at its tip.
   2. The full logo (mark + AURA FLUX) wipes in inside that orbit.
   3. The orbit lets go and the logo flies up and lands exactly on the header
      logo; then the 3D mark grows out at its hero spot and the page follows. */
let ringReveal = reduceMotion ? 1 : 0;
let markAppear = introOn ? 0 : 1;

function finishIntro() {
  introRunning = false;
  lenis?.start();
  place = sectionPlace;
  markAppear = 1;
  ringReveal = 1;
  document.documentElement.classList.remove("intro-on");
  document.querySelector(".intro")?.remove();
  gsap.set([".site-header > *", ".hero-copy > *", ".hint"], { clearProps: "opacity,transform" });
  ScrollTrigger.refresh();
}

function buildOrbit(parent, cx, cy, rx, ry, tilt) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "intro-orbit");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <defs>
      <linearGradient id="orbit-stroke" gradientUnits="userSpaceOnUse" x1="${cx - rx}" y1="0" x2="${cx + rx}" y2="0">
        <stop offset="0" stop-color="#0e1f5b" stop-opacity=".15"/>
        <stop offset=".55" stop-color="#3b63f5" stop-opacity=".75"/>
        <stop offset="1" stop-color="#0e1f5b" stop-opacity=".35"/>
      </linearGradient>
      <radialGradient id="orbit-spark"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#8fa8ff"/><stop offset="1" stop-color="#3b63f5" stop-opacity="0"/></radialGradient>
    </defs>
    <g transform="rotate(${tilt} ${cx} ${cy})">
      <path d="M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy}"
        fill="none" stroke="url(#orbit-stroke)" stroke-width="2" stroke-linecap="round"/>
      <circle r="14" fill="url(#orbit-spark)"/>
    </g>`;
  parent.prepend(svg);
  return { svg, path: svg.querySelector("path"), spark: svg.querySelector("circle") };
}

if (introOn) {
  lenis?.stop();
  const intro = document.querySelector(".intro");
  const logo = document.querySelector(".intro-logo");
  const skipBtn = document.querySelector(".intro-skip");
  const brandImg = document.querySelector(".brand img");

  const L = layout();
  const narrow = L.vw <= 860;
  // the whole logo, large and centred
  const logoW = Math.min(L.vw * (narrow ? 0.78 : 0.42), 700);
  const logoH = logoW * (310 / 1670);
  const startLeft = (L.vw - logoW) / 2;
  const startTop = (L.vh - logoH) / 2;
  Object.assign(logo.style, { width: `${logoW}px`, left: `${startLeft}px`, top: `${startTop}px` });

  // the orbit: same lean as the swoosh in the logo, wide enough to hold the whole name
  const orbit = buildOrbit(intro, L.vw / 2, L.vh / 2, Math.min(logoW * 0.66, L.vw * 0.47), logoW * 0.2, -9);
  const len = orbit.path.getTotalLength();
  const draw = { p: 0 };
  const moveSpark = () => {
    const pt = orbit.path.getPointAtLength(len * draw.p);
    orbit.spark.setAttribute("cx", pt.x);
    orbit.spark.setAttribute("cy", pt.y);
  };
  gsap.set(orbit.path, { strokeDasharray: len, strokeDashoffset: len });
  moveSpark();

  const J = 2.2; // the moment the logo leaves the orbit and flies to the header
  const appear = { v: 0 };
  const reveal = { v: 0 };
  const tl = gsap.timeline({ onComplete: finishIntro });
  // 1. the orbit draws itself, a light running at its tip
  tl.fromTo(orbit.spark, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.15)
    .to(draw, { p: 1, duration: 1.4, ease: "power2.inOut", onUpdate: () => {
      moveSpark();
      orbit.path.style.strokeDashoffset = len * (1 - draw.p);
    } }, 0.15)
    .to(orbit.spark, { opacity: 0, duration: 0.35 }, 1.4)
    // 2. the logo wipes in inside the orbit, mark first, then the name
    .fromTo(logo, { opacity: 0, clipPath: "inset(0 100% 0 0)", filter: "blur(6px)" },
      { opacity: 1, clipPath: "inset(0 0% 0 0)", filter: "blur(0px)", duration: 1.1, ease: "power3.out" }, 0.6)
    // 3. the orbit lets go, and the logo flies into the header, landing pixel for pixel
    .to(orbit.svg, { opacity: 0, scale: 0.9, transformOrigin: "50% 50%", duration: 0.5, ease: "power2.in" }, J)
    .to(logo, {
      x: () => brandImg.getBoundingClientRect().left - startLeft,
      y: () => brandImg.getBoundingClientRect().top - startTop,
      scale: () => brandImg.getBoundingClientRect().width / logoW,
      transformOrigin: "0 0", duration: 1.1, ease: "power3.inOut",
    }, J)
    .set(".brand", { opacity: 1 }, J + 1.1)
    .set(logo, { opacity: 0 }, J + 1.12)
    .to(skipBtn, { opacity: 0, duration: 0.3 }, J)
    .to(".site-header nav", { opacity: 1, duration: 0.6, ease: "power2.out" }, J + 0.9)
    .fromTo(".site-header nav > *", { y: -8 }, { y: 0, duration: 0.6, ease: "power2.out", stagger: 0.06 }, J + 0.9)
    // 4. the 3D mark grows out at its hero spot and its orbit draws itself
    .to(appear, { v: 1, duration: 1.4, ease: "power3.out", onUpdate: () => { markAppear = appear.v; } }, J + 0.8)
    .from(spin.rotation, { y: -1.6, duration: 2.0, ease: "power3.out" }, J + 0.8)
    .to(reveal, { v: 1, duration: 1.8, ease: "power3.out", onUpdate: () => { ringReveal = reveal.v; } }, J + 0.9)
    .fromTo(".hero-copy > *", { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.1 }, J + 1.0)
    .to(".hint", { opacity: 0.8, duration: 0.6 }, J + 1.9);

  if (import.meta.env.DEV) window.__introTl = tl;
  const skip = () => { if (tl.progress() < 1) tl.progress(1); };
  skipBtn.addEventListener("click", skip);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skip(); }, { once: true });
  window.addEventListener("wheel", skip, { once: true, passive: true });
  window.addEventListener("touchmove", skip, { once: true, passive: true });
} else if (!reduceMotion) {
  gsap.to({ v: 0 }, { v: 1, duration: 2.2, ease: "power3.out", delay: 0.15, onUpdate() { ringReveal = this.targets()[0].v; } });
}

/* each section's content rises in softly the first time it scrolls into view */
if (!reduceMotion) {
  const revealTargets = gsap.utils.toArray([
    ".services .section-head > *", ".service-list > li",
    ".approach .section-head > *", ".step > *",
    ".work .section-head > *", ".case", ".gallery-title", ".gallery-grid > li",
    ".contact-inner > div > *", ".contact-form",
  ].join(","));
  gsap.set(revealTargets, { opacity: 0, y: 32 });
  ScrollTrigger.batch(revealTargets, {
    start: "top 90%",
    once: true,
    onEnter: (batch) => gsap.to(batch, {
      opacity: 1, y: 0, duration: 1, ease: "power3.out", stagger: 0.08, overwrite: true,
      clearProps: "opacity,transform",
    }),
  });
}

const header = document.querySelector(".site-header");

/* mobile menu: one button opens the sheet; any link, Esc or growing past the
   breakpoint closes it */
const menuBtn = document.querySelector(".menu-toggle");
const setMenu = (open) => {
  header.classList.toggle("menu-open", open);
  document.documentElement.classList.toggle("menu-locked", open);
  if (open) lenis?.stop(); else lenis?.start();
  menuBtn.setAttribute("aria-expanded", String(open));
};
menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("menu-open")));
document.querySelectorAll(".nav-links a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && header.classList.contains("menu-open")) { setMenu(false); menuBtn.focus(); }
});
matchMedia("(min-width: 861px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });
/* ------------------------------------------------------ one gesture, one step
   A wheel notch, a trackpad swipe, a finger swipe or an arrow/Page key moves
   the page to the next section. A section taller than the screen is paged
   through a screen at a time first, so nothing in it is skipped. Reduced
   motion keeps the browser's own scrolling (no Lenis, no snapping). */
if (lenis) {
  const sections = [...document.querySelectorAll("main > section")];
  const GAP = 0.85; // how far one page moves inside a tall section, in screens
  let busy = false;

  const tops = () => sections.map((s) => {
    const top = s.getBoundingClientRect().top + window.scrollY;
    return { top, bottom: top + s.offsetHeight };
  });

  function stepTarget(dir) {
    const vh = window.innerHeight, y = window.scrollY;
    const max = document.documentElement.scrollHeight - vh;
    const list = tops();
    const SLACK = vh * 0.15; // leftovers smaller than this are not worth a step
    let i = 0;
    list.forEach((s, j) => { if (s.top <= y + 2) i = j; });
    const cur = list[i];
    if (dir > 0) {
      // more of this section below the screen: page through it first
      if (cur.bottom > y + vh + SLACK && y < max - 2) return Math.min(y + vh * GAP, cur.bottom - vh, max);
      return list[i + 1] ? Math.min(list[i + 1].top, max) : max;
    }
    if (y > cur.top + SLACK) return Math.max(y - vh * GAP, cur.top);
    if (y > cur.top + 2) return cur.top;
    const prev = list[i - 1];
    // land on the last screen of the section above, as if scrolling back into it
    if (!prev) return 0;
    const last = prev.bottom - vh;
    return last - prev.top < SLACK ? prev.top : last;
  }

  function step(dir, to) {
    // resting on the approach section: the gesture moves its stage first
    if (to === undefined && approachFits() && Math.abs(window.scrollY - (approachSec.getBoundingClientRect().top + window.scrollY)) < 4) {
      const next = stage + dir;
      if (next >= 0 && next < steps.length) {
        setStage(next);
        busy = true;
        setTimeout(() => { busy = false; quietNeeded = true; }, 650);
        return;
      }
    }
    const target = Math.round(to ?? stepTarget(dir));
    if (Math.abs(target - window.scrollY) < 2) return;
    busy = true;
    lenis.scrollTo(target, {
      duration: 1.25,
      easing: (t) => -(Math.cos(Math.PI * t) - 1) / 2, // ease-in-out sine: soft start and stop
      lock: true,
      onComplete: () => { busy = false; quietNeeded = true; },
    });
  }

  // blocked while the intro plays, the menu or the lightbox is open
  const blocked = () => introRunning || lenis.isStopped;

  /* wheel and trackpad. A trackpad keeps sending events for a second after the
     fingers lift (inertia); those must not turn into a second step. A new
     swipe shows up as a pause, or as a delta that jumps back up. */
  let acc = 0, lastAt = 0, lastAbs = 0, quietNeeded = false;
  window.addEventListener("wheel", (e) => {
    if (e.ctrlKey) return;
    if (blocked()) {
      // the page is locked (intro, lightbox): the scrollbar stays visible, so
      // the wheel has to be stopped here rather than by hiding overflow
      if (!e.target.closest?.("dialog")) e.preventDefault();
      return;
    }
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (Math.abs(e.deltaX) > Math.abs(dy)) return; // sideways: the gallery strip
    e.preventDefault();
    e.stopPropagation(); // Lenis must not scroll it on its own
    const now = performance.now(), abs = Math.abs(dy);
    const freshGesture = now - lastAt > 180 || (abs > 20 && abs > lastAbs * 1.6);
    lastAt = now; lastAbs = abs;
    if (busy) return;
    if (quietNeeded) {
      if (!freshGesture) return;
      quietNeeded = false; acc = 0;
    }
    if (freshGesture) acc = 0;
    acc += dy;
    if (Math.abs(acc) < 24) return;
    const dir = Math.sign(acc);
    acc = 0;
    step(dir);
  }, { capture: true, passive: false });

  /* touch: a mostly vertical swipe of 40px or more is one step; a sideways
     swipe is left alone (gallery strip, turning the 3D mark) */
  let tx = 0, ty = 0, axis = null;
  window.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || blocked()) { axis = "none"; return; }
    tx = e.touches[0].clientX; ty = e.touches[0].clientY; axis = null;
    e.stopPropagation();
  }, { capture: true, passive: true });
  window.addEventListener("touchmove", (e) => {
    if (axis === "none" || blocked()) return;
    const dx = e.touches[0].clientX - tx, dy = e.touches[0].clientY - ty;
    if (!axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axis = Math.abs(dy) > Math.abs(dx) ? "y" : "x";
    }
    if (axis !== "y") return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }, { capture: true, passive: false });
  window.addEventListener("touchend", (e) => {
    if (axis !== "y" || blocked()) { axis = null; return; }
    const dy = e.changedTouches[0].clientY - ty;
    axis = null;
    e.stopPropagation();
    if (busy || Math.abs(dy) < 40) return;
    step(dy < 0 ? 1 : -1);
  }, { capture: true, passive: true });

  // keys: the same steps; typing in the form and pressing buttons stay normal
  window.addEventListener("keydown", (e) => {
    if (blocked()) {
      if (introRunning && ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"].includes(e.key)) e.preventDefault();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest?.("input, textarea, select, button, [contenteditable], dialog")) return;
    const map = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, " ": e.shiftKey ? -1 : 1 };
    let dir = map[e.key], to;
    if (e.key === "Home") { dir = -1; to = 0; }
    if (e.key === "End") { dir = 1; to = document.documentElement.scrollHeight - window.innerHeight; }
    if (!dir) return;
    e.preventDefault();
    if (!busy) step(dir, to);
  });
}

const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 24);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* -------------------------------------------------------------- the gallery
   A tap opens the image full screen; arrows, keys and a swipe move through all
   six; Esc, the close button or a tap on the backdrop closes it. */
{
  const items = [...document.querySelectorAll(".gallery-item")];
  const box = document.querySelector(".lightbox");
  const img = box.querySelector(".lightbox-img");
  const cap = box.querySelector(".lightbox-caption");
  const count = box.querySelector(".lightbox-count");
  let index = 0, opener = null;
  const show = (i) => {
    index = (i + items.length) % items.length;
    const src = items[index].querySelector("img");
    img.src = src.src;
    img.alt = src.alt;
    cap.innerHTML = "";
    const [sector, text] = items[index].querySelectorAll(".gallery-caption > span");
    const s = document.createElement("span"); s.className = "gallery-sector"; s.textContent = sector.textContent;
    cap.append(s, document.createTextNode(text.textContent));
    count.textContent = `${index + 1} / ${items.length}`;
  };
  items.forEach((btn, i) => btn.addEventListener("click", () => {
    opener = btn;
    show(i);
    box.showModal();
    document.documentElement.classList.add("menu-locked");
    lenis?.stop();
  }));
  box.addEventListener("close", () => {
    document.documentElement.classList.remove("menu-locked");
    lenis?.start();
    opener?.focus({ preventScroll: true });
  });
  box.querySelector(".lightbox-close").addEventListener("click", () => box.close());
  box.querySelector(".lightbox-prev").addEventListener("click", () => show(index - 1));
  box.querySelector(".lightbox-next").addEventListener("click", () => show(index + 1));
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });
  // tilt toward the cursor (mouse and trackpad only; touch keeps the resting depth)
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !reduceMotion) {
    items.forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
        btn.classList.add("is-tilting");
        btn.style.setProperty("--ry", `${(u - 0.5) * 16}deg`);
        btn.style.setProperty("--rx", `${(0.5 - v) * 12}deg`);
        btn.style.setProperty("--gx", `${u * 100}%`);
        btn.style.setProperty("--gy", `${v * 100}%`);
      });
      btn.addEventListener("pointerleave", () => {
        btn.classList.remove("is-tilting");
        btn.style.setProperty("--rx", "0deg");
        btn.style.setProperty("--ry", "0deg");
      });
    });
  }
  let sx = 0, sy = 0;
  box.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  box.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
  });
}

/* ----------------------------------------------------------------- the form */
const form = document.getElementById("contact-form");
const status = form.querySelector(".form-status");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const fields = [...form.elements].filter((el) => el.name);
  let firstBad = null;
  fields.forEach((el) => {
    const bad = !el.checkValidity();
    el.setAttribute("aria-invalid", String(bad));
    if (bad && !firstBad) firstBad = el;
  });
  if (firstBad) {
    const label = firstBad.closest("label").querySelector("[data-i18n]").textContent.trim();
    status.textContent = firstBad.type === "email" && firstBad.value ? META[lang].email : META[lang].required(label);
    firstBad.focus();
    return;
  }
  const data = new FormData(form);
  const body = `${data.get("message")}\n\n— ${data.get("name")} (${data.get("email")})`;
  window.location.href = `mailto:hello@auraflux.com?subject=${encodeURIComponent(META[lang].subject)}&body=${encodeURIComponent(body)}`;
  status.textContent = META[lang].opening;
});

/* ------------------------------------------------------------- render loop */
const raycaster = new THREE.Raycaster();
const inv = new THREE.Matrix4();
const localRay = new THREE.Ray();
const hit = new THREE.Vector3();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const targetColor = new THREE.Color();
const clock = new THREE.Clock();
let phase = 0;

function lerp(a, b, t) { return a + (b - a) * t; }

/* the navy of the contact section rises from below as one soft edge attached
   to the section's top (painted behind the 3D layer, so the mark stays visible);
   the header switches to its dark style as the navy sheet reaches it */
const tint = document.querySelector(".page-tint");
const contactSec = document.getElementById("contact");
let lastEdge = NaN;
function updateTint() {
  const edge = Math.round(contactSec.getBoundingClientRect().top);
  if (edge === lastEdge) return;
  lastEdge = edge;
  tint.style.setProperty("--edge", `${edge}px`);
  document.body.classList.toggle("is-dark", edge < 80);
}

function frame() {
  updateTint();
  const dt = Math.min(clock.getDelta(), 0.05);
  const k = 1 - Math.pow(0.04, dt); // frame-rate independent easing

  // ring parameters ease toward their target shape
  for (const p of ["rx", "rz", "th", "split", "speed"]) ringNow[p] = lerp(ringNow[p], ringTarget[p], k * 0.9);
  targetColor.set(ringTarget.color);
  ringNow.colorObj.lerp(targetColor, k);
  ringMat.color.copy(ringNow.colorObj);
  phase += dt * ringNow.speed * (reduceMotion ? 0.25 : 1);

  // the mark glides to its place for the current section
  computeGoal();
  if (introRunning || reduceMotion) {
    markNow.x = lerp(markNow.x, markGoal.x, k * 0.7);
    markNow.y = lerp(markNow.y, markGoal.y, k * 0.7);
    markNow.s = lerp(markNow.s, markGoal.s, k * 0.7);
    markVel.x = markVel.y = markVel.s = 0;
  } else {
    // a critically damped spring: the mark sets off gently, travels, and
    // settles without overshoot (about 1.6 s from one spot to the next)
    const w = 3.4;
    for (const p of ["x", "y", "s"]) {
      markVel[p] += ((markGoal[p] - markNow[p]) * w * w - 2 * w * markVel[p]) * dt;
      markNow[p] += markVel[p] * dt;
    }
    // pinned (phone hero): follow the scroll exactly, no glide lag
    if (markGoal.pin) { markNow.y = markGoal.y; markVel.y = 0; }
  }
  if (wordWaiting && Math.hypot(markNow.x - markGoal.x, markNow.y - markGoal.y) < 0.12 && Math.abs(markNow.s - markGoal.s) < 0.03) {
    wordWaiting = false;
    revealWord();
  }
  mark.position.set(markNow.x, markNow.y, 0);
  mark.scale.setScalar(Math.max(markNow.s * markAppear, 0.0001));

  // drag inertia, then a slow drift back toward the logo's three-quarter view
  if (!dragging) {
    velY *= 0.94;
    spin.rotation.y += velY + (reduceMotion ? 0 : dt * 0.05);
    const rest = -0.12 + Math.round((spin.rotation.y + 0.12) / (Math.PI * 2)) * Math.PI * 2;
    if (Math.abs(velY) < 0.002) spin.rotation.y = lerp(spin.rotation.y, rest, k * 0.05);
  }
  tilt = lerp(tilt, pointerActive ? pointer.y * 0.18 : 0, k * 0.5);
  spin.rotation.x = -tilt;
  mark.rotation.z = pointerActive && !reduceMotion ? lerp(mark.rotation.z, -pointer.x * 0.06, k * 0.4) : mark.rotation.z;

  // cursor position on the ring's own plane, for the bend
  let hx = 1e6, hz = 1e6;
  if (pointerActive && !dragging) {
    raycaster.setFromCamera(pointer, camera);
    ring.updateWorldMatrix(true, false);
    inv.copy(ring.matrixWorld).invert();
    localRay.copy(raycaster.ray).applyMatrix4(inv);
    if (localRay.intersectPlane(plane, hit)) { hx = hit.x; hz = hit.z; }
  }

  const visible = Math.floor(N * ringReveal);
  for (let i = 0; i < N; i++) {
    const a = base[i * 4] + phase * base[i * 4 + 3];
    const r = base[i * 4 + 1] * ringNow.th;
    let x = (ringNow.rx + r) * Math.cos(a);
    let z = (ringNow.rz + r) * Math.sin(a);
    const y = base[i * 4 + 2] * ringNow.th * 0.55 + (i % 2 ? ringNow.split : -ringNow.split);

    // points near the cursor lean away from it
    const dx = x - hx, dz = z - hz;
    const d = Math.sqrt(dx * dx + dz * dz);
    let px = 0, pz = 0;
    if (d < 0.9) { const f = (1 - d / 0.9) * 0.55; px = (dx / (d || 1)) * f; pz = (dz / (d || 1)) * f; }
    push[i * 2] = lerp(push[i * 2], px, 0.18);
    push[i * 2 + 1] = lerp(push[i * 2 + 1], pz, 0.18);
    x += push[i * 2]; z += push[i * 2 + 1];

    const o = i * 3;
    if (i < visible) { positions[o] = x; positions[o + 1] = y; positions[o + 2] = z; }
    else { positions[o] = 0; positions[o + 1] = 1e4; positions[o + 2] = 0; } // not drawn in yet: parked out of view
  }
  ringGeo.attributes.position.needsUpdate = true;
  ringMat.opacity = Math.min(1, ringReveal * 1.4);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

if (import.meta.env.DEV) window.__auraFlux = { mark, ring, ringNow, get reveal() { return ringReveal; }, get place() { return place; } };
