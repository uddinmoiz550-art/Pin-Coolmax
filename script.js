/* ===== EDIT THESE TO ADJUST POSITIONS (both images are 1600 x 1199) ===== */
const CONFIG = {
  // Scene A (beds 1-3): entrance -> walk in front of beds 1, 2, 3 -> leave round the end of the booth
  routeA: "M328 635 L1095 975 C1200 1020 1340 1065 1500 1120",
  // Scene B (beds 4-6): arrive at the end of the booth -> Bed 4
  routeB: "M120 975 C220 965 290 905 342 880 S392 830 405 803",
  dest: { x: 405, y: 803 },   // tip of the Bed 4 pin
  zoom: 2.1,                  // zoom on arrival
  walkMsA: 3600,
  walkMsB: 2400
};
/* Tip: add ?debug=1 to the page link, then click the picture to see x,y coordinates. */

const $ = id => document.getElementById(id);
const stage = $("stage"), inner = $("inner"), status = $("status");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let token = 0, zoomed = false;
const wait = ms => new Promise(r => setTimeout(r, reduce ? 10 : ms));
const say = t => status.textContent = t;

function mk(id, d) {                       // set up one route
  const route = $("route" + id), base = $("base" + id), flow = $("flow" + id);
  [route, base, flow].forEach(p => p.setAttribute("d", d));
  const len = route.getTotalLength();
  const first = route.getPointAtLength(0);
  $("start" + id).setAttribute("transform", `translate(${first.x},${first.y})`);
  return { route, base, flow, len, walker: $("walker" + id), start: $("start" + id) };
}
const A = mk("A", CONFIG.routeA), B = mk("B", CONFIG.routeB);
$("dest").setAttribute("transform", `translate(${CONFIG.dest.x},${CONFIG.dest.y})`);

const FX = CONFIG.dest.x + 20, FY = CONFIG.dest.y - 20;
function fit() {                           // keep dots, labels and pin readable on small screens
  const k = stage.clientWidth / 1600;
  inner.style.setProperty("--f", Math.min(2, Math.max(1, 0.58 / k)).toFixed(3));
}
function setView(scale, animate = true) {
  const w = stage.clientWidth, h = stage.clientHeight, k = w / 1600;
  inner.style.transition = animate ? "" : "none";
  inner.style.transform = scale === 1 ? "translate(0,0) scale(1)"
    : `translate(${w / 2 - FX * k * scale}px,${h / 2 - FY * k * scale}px) scale(${scale})`;
}

function prep(r) {
  r.route.style.transition = "none";
  r.route.style.strokeDasharray = r.len; r.route.style.strokeDashoffset = r.len;
  r.base.style.opacity = 0; r.flow.classList.remove("run");
  r.walker.style.opacity = 0; r.start.style.opacity = 0;
}
function reset() {
  prep(A); prep(B);
  $("sceneA").style.opacity = 1; $("sceneB").style.opacity = 0;
  $("dim").style.opacity = 0; $("glowE").style.opacity = 0;
  $("dest").style.opacity = 0; $("dest").classList.remove("show");
  setView(1, false); zoomed = false; $("zoomBtn").textContent = "⤢ Full view";
}

function walk(r, ms, alive) {              // draw the route while the dot walks
  r.start.style.opacity = 1; r.base.style.opacity = .85; r.walker.style.opacity = 1;
  const t0 = performance.now(), dur = reduce ? 1 : ms;
  return new Promise(res => (function step(now) {
    if (!alive()) return res();
    const p = Math.min((now - t0) / dur, 1);
    const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const pt = r.route.getPointAtLength(r.len * e);
    r.route.style.strokeDashoffset = r.len * (1 - e);
    r.walker.setAttribute("transform", `translate(${pt.x},${pt.y})`);
    p < 1 ? requestAnimationFrame(step) : res();
  })(t0));
}

async function play() {
  const me = ++token, alive = () => me === token;
  reset(); await wait(80);

  say("Start at the entrance — walk past Beds 1, 2 & 3");
  await wait(700); if (!alive()) return;
  await walk(A, CONFIG.walkMsA, alive); if (!alive()) return;
  A.flow.classList.add("run"); A.walker.style.opacity = 0;

  say("Go around the end of the booth");
  await wait(900); if (!alive()) return;
  $("sceneB").style.opacity = 1; $("sceneA").style.opacity = 0;
  await wait(1000); if (!alive()) return;

  $("dim").style.opacity = .38;
  say("Bed 4 is the first bed on this side");
  await walk(B, CONFIG.walkMsB, alive); if (!alive()) return;
  B.flow.classList.add("run"); B.walker.style.opacity = 0;

  say("Bed 4 — COOLMAX");
  $("glowE").style.opacity = 1; $("dest").style.opacity = 1; $("dest").classList.add("show");
  await wait(500); if (!alive()) return;
  setView(CONFIG.zoom); zoomed = true;
}

$("replay").onclick = play;
$("zoomBtn").onclick = () => {
  if (zoomed) { setView(1); zoomed = false; $("zoomBtn").textContent = "⤡ Zoom to Bed 4"; }
  else { setView(CONFIG.zoom); zoomed = true; $("zoomBtn").textContent = "⤢ Full view"; }
};
addEventListener("resize", () => { fit(); zoomed && setView(CONFIG.zoom, false); });
addEventListener("orientationchange", () => setTimeout(() => { fit(); zoomed && setView(CONFIG.zoom, false); }, 300));
fit();

if (new URLSearchParams(location.search).has("debug")) {
  stage.addEventListener("click", e => {
    const r = inner.getBoundingClientRect();
    say(`x: ${Math.round((e.clientX - r.left) / (r.width / 1600))}  y: ${Math.round((e.clientY - r.top) / (r.height / 1199))}`);
  });
}

// Start once the two booth pictures are ready (never wait for the logo; give up waiting after 15 s)
const maps = [...document.querySelectorAll(".scene img")];
const ready = img => img.complete ? Promise.resolve() : new Promise(r => { img.addEventListener("load", r); img.addEventListener("error", r); });
Promise.race([Promise.all(maps.map(ready)), new Promise(r => setTimeout(r, 15000))]).then(() => {
  $("loading").classList.add("hide");
  play();
});
