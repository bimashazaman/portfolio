// What kind of screen this is, decided once, so every scene makes the same
// call. A phone draws fewer pixels with a lighter glow, and any scene that
// still runs slow steps its own quality down while it runs.

const mq = (q) => window.matchMedia(q).matches;

export const touch = mq('(hover: none) and (pointer: coarse)');
export const lite = touch || Math.min(window.innerWidth, window.innerHeight) < 700;
document.documentElement.classList.toggle('lite', lite);

// Add ?stats to the address to see how the page is running on the device in
// your hand: frames a second, and what each scene measured and chose.
const stats = new URLSearchParams(window.location.search).has('stats');
const lines = {};
export function report(name, text) { if (stats) lines[name] = text; }
if (stats) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:999;margin:0;padding:8px 10px;border-radius:8px;'
    + 'background:rgba(0,0,0,.82);color:#9f9;font:11px/1.45 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre';
  let n = 0, t0 = performance.now(), worst = 0, last = t0;
  const frame = (t) => {
    n++; worst = Math.max(worst, t - last); last = t;
    if (t - t0 >= 500) {
      if (!box.isConnected && document.body) document.body.appendChild(box);
      box.textContent = [`${Math.round((n * 1000) / (t - t0))} fps, worst frame ${Math.round(worst)} ms, ${lite ? 'phone' : 'desktop'} profile`]
        .concat(Object.entries(lines).map(([k, v]) => `${k}: ${v}`)).join('\n');
      n = 0; t0 = t; worst = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Call tick() once for each frame a scene draws, with that frame's time in
// milliseconds. When a run of frames averages slower than the next entry in
// `slow`, onStep gets the next level: 1, then 2. It never steps back up, so
// the picture cannot flicker between two qualities.
//
// The first step is cheap to take, so it goes at 24 ms, a little under 42
// frames a second. The second one costs the scene its glow, so it waits for
// 42 ms. A phone in low power mode draws at a steady 30 frames a second, which
// is 33 ms: that takes the first step and stops there.
//
// A laptop has to be slow twice in a row before anything changes, because one
// busy second while the page loads is not a slow machine.
export function governor(name, onStep, { slow = [24, 42], frames = 50 } = {}) {
  let level = 0, n = 0, sum = 0, settle = 90, strikes = 0;
  const need = lite ? 1 : 2;
  return {
    tick(ms) {
      if (level >= slow.length || document.hidden) return;
      if (settle > 0) { settle--; return; }          // shaders compile, fonts land
      sum += ms; n++;
      if (n < frames) return;
      const avg = sum / n; n = 0; sum = 0;
      report(name, `${avg.toFixed(1)} ms a frame, quality step ${level}`);
      strikes = avg > slow[level] ? strikes + 1 : 0;
      if (strikes < need) return;
      strikes = 0; level++; settle = 45;
      report(name, `${avg.toFixed(1)} ms a frame, stepped down to ${level}`);
      onStep(level);
    },
    // a scene that was off screen starts counting again from scratch
    rest() { n = 0; sum = 0; strikes = 0; if (settle < 20) settle = 20; },
  };
}
