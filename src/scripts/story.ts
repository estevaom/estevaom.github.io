const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const audio = byId<HTMLAudioElement>("audio");
const slider = byId<HTMLInputElement>("seek");
const canvas = byId<HTMLCanvasElement>("wave");
const ctx = canvas.getContext("2d")!;
const peaks: number[] = JSON.parse(canvas.dataset.peaks!);
const duration = Number(slider.max);
const cues = Array.from(
  document.querySelectorAll<HTMLButtonElement>("#chapters button"),
);
const starts = cues.map((button) => Number(button.dataset.start));
const play = byId("play");
const loop = byId("loop");
const stamp = (t: number) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
let current = -1;
let repeat = false;
let dragging = false;
let frame = 0;

function draw(t: number) {
  const i = Math.max(
    0,
    starts.findLastIndex((start) => start <= t + 0.00001),
  );
  if (i !== current) {
    cues[current]?.removeAttribute("aria-current");
    current = i;
    const cue = cues[i];
    cue.setAttribute("aria-current", "true");
    byId("name").textContent =
      String(i + 1).padStart(2, "0") + "  /  " + cue.dataset.title;
    byId("line").textContent = cue.dataset.note!;
  }
  slider.value = String(t);
  slider.setAttribute("aria-valuetext", stamp(t));
  byId("pos").textContent = stamp(t);
  const w = canvas.clientWidth * 2,
    h = canvas.clientHeight * 2;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x += 6) {
    const v = (peaks[Math.floor((x / w) * peaks.length)] * (h - 15)) / 255;
    ctx.fillStyle = x <= (w * t) / duration ? "#ffbd81" : "#90696a";
    ctx.fillRect(x, (h - v) / 2, 4, Math.max(v, 4));
  }
  ctx.fillStyle = "#ffe3b1";
  for (const start of starts) ctx.fillRect((start * w) / duration, 0, 3, 9);
  ctx.fillRect((t * w) / duration, 0, 3, h);
}
function seek(t: number) {
  audio.currentTime = t;
  draw(t);
}
function start() {
  byId("state").textContent = "";
  audio.play().catch((e) => {
    if (e.name !== "AbortError") byId("state").textContent = "Try the MP3";
  });
}
function toggle() {
  if (audio.paused) start();
  else audio.pause();
}
function tick() {
  if (dragging || audio.seeking) return;
  if (
    repeat &&
    current + 1 < cues.length &&
    audio.currentTime >= starts[current + 1] - 0.006
  )
    seek(starts[current]);
  else draw(audio.currentTime);
}
function refresh() {
  tick();
  if (!audio.paused) frame = requestAnimationFrame(refresh);
}
cues.forEach((button, i) => {
  button.onclick = () => {
    seek(starts[i]);
    start();
  };
});
audio.onplay = () => {
  play.textContent = "Ⅱ";
  play.setAttribute("aria-label", "Pause");
  cancelAnimationFrame(frame);
  refresh();
};
audio.onpause = () => {
  play.textContent = "▶";
  play.setAttribute("aria-label", "Play");
  cancelAnimationFrame(frame);
};
audio.onended = () => {
  if (repeat) {
    seek(starts[current]);
    start();
  } else draw(duration);
};
audio.ontimeupdate = audio.onseeked = tick;
play.onclick = toggle;
loop.onclick = () => {
  repeat = !repeat;
  loop.setAttribute("aria-pressed", String(repeat));
};
slider.oninput = () => {
  dragging = true;
  draw(+slider.value);
};
slider.onchange = () => {
  dragging = false;
  seek(+slider.value);
};
slider.onpointercancel = () => {
  dragging = false;
  draw(audio.currentTime);
};
document.onkeydown = (e) => {
  if (
    e.code === "Space" &&
    !e.repeat &&
    !(e.target instanceof Element && e.target.closest("button,input,summary,a"))
  ) {
    e.preventDefault();
    toggle();
  }
};
const share = byId("share");
share.hidden = !navigator.clipboard;
share.onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    share.textContent = "Copied!";
    setTimeout(() => (share.textContent = "Copy link"), 2000);
  } catch {
    window.prompt("Copy link", location.href);
  }
};
window.onresize = () => draw(audio.currentTime);
byId("transport").hidden = false;
audio.controls = false;
draw(0);
export {};
