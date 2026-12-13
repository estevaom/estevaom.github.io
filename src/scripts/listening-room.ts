import { setupRadar } from "./groove-radar";
const audio = document.querySelector<HTMLAudioElement>("#track")!;
const wave = document.querySelector<HTMLCanvasElement>("#wave")!;
const ctx = wave.getContext("2d")!;
const play = document.querySelector<HTMLButtonElement>("#play")!;
const loop = document.querySelector<HTMLButtonElement>("#loop")!;
const position = document.querySelector("#pos")!;
const error = document.querySelector("#err")!;
const chapters = Array.from(document.querySelectorAll<HTMLButtonElement>(".cue"));
const showChapter = setupRadar(chapters);
const starts = chapters.map((button) => Number(button.dataset.start));
const duration = Number(wave.dataset.duration);
const peaks: number[] = JSON.parse(wave.dataset.peaks!);
let current = 0;
let repeat = false;
let frame = 0;

function draw() {
  const time = audio.currentTime;
  const index = starts.reduce((last, start, i) => (time >= start - 0.0001 ? i : last), 0);
  if (index !== current || !chapters[current].hasAttribute("aria-current")) {
    chapters[current].removeAttribute("aria-current");
    current = index;
    showChapter(current);
    chapters[current].setAttribute("aria-current", "true");
  }
  const stamp = Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");
  if (position.textContent !== stamp) {
    position.textContent = stamp;
    wave.setAttribute("aria-valuenow", String(Math.floor(time)));
    wave.setAttribute("aria-valuetext", stamp);
  }
  const width = wave.clientWidth,
    height = wave.clientHeight;
  const ratio = Math.min(2, devicePixelRatio);
  if (wave.width !== Math.round(width * ratio) || wave.height !== Math.round(height * ratio)) {
    wave.width = Math.round(width * ratio);
    wave.height = Math.round(height * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const cursor = (width * time) / duration;
  for (let x = 0; x < width; x += 3) {
    const value = peaks[Math.floor((x / width) * peaks.length)] / 255;
    const h = 3 + (height - 10) * value;
    ctx.fillStyle = x <= cursor ? "#92e3fb" : "#496578";
    ctx.fillRect(x, (height - h) / 2, 2, h);
  }
  ctx.fillStyle = "#f9ab84";
  for (const start of starts) ctx.fillRect((start / duration) * width, 0, 2, 5);
  ctx.fillStyle = "#ffbd98";
  ctx.fillRect(Math.floor(cursor), 0, 2, height);
}

function seek(seconds: number) {
  audio.currentTime = Math.max(0, Math.min(duration - 0.01, seconds));
  draw();
}

async function start() {
  error.textContent = "";
  try {
    await audio.play();
  } catch (e) {
    if (!(e instanceof DOMException && e.name === "AbortError")) {
      error.textContent = "Playback failed. Try again or use Save MP3.";
    }
  }
}
function go(index: number) {
  seek(starts[index % starts.length]);
  start();
}
function toggle() {
  if (audio.paused) start();
  else audio.pause();
}
function tick() {
  if (repeat && audio.currentTime >= starts[current + 1]) seek(starts[current]);
  draw();
  if (!audio.paused) frame = requestAnimationFrame(tick);
}
function transport() {
  play.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
  play
    .querySelector("path")!
    .setAttribute("d", audio.paused ? "M5 2v16l13-8z" : "M4 2h4v16H4zM12 2h4v16h-4z");
  cancelAnimationFrame(frame);
  tick();
}

play.onclick = toggle;
document.querySelector<HTMLButtonElement>("#next")!.onclick = () => go(current + 1);
document.querySelector<HTMLButtonElement>("#prev")!.onclick = () =>
  go(audio.currentTime - starts[current] > 3 ? current : Math.max(0, current - 1));
chapters.forEach((button, i) => {
  button.onclick = () => seek(starts[i]);
});
loop.onclick = () => {
  repeat = !repeat;
  loop.setAttribute("aria-pressed", String(repeat));
  loop.classList.toggle("on", repeat);
};
wave.onclick = (event) => seek((duration * event.offsetX) / wave.clientWidth);
wave.onkeydown = (event) => {
  const keys: Record<string, number> = {
    Home: 0,
    End: duration - 0.4,
    ArrowLeft: audio.currentTime - 5,
    ArrowRight: audio.currentTime + 5,
  };
  if (Object.hasOwn(keys, event.key)) {
    event.preventDefault();
    seek(keys[event.key]);
  }
};
document.addEventListener("keydown", (event) => {
  if (
    event.code !== "Space" ||
    event.repeat ||
    (event.target instanceof Element && event.target.closest("button,input,a"))
  )
    return;
  event.preventDefault();
  toggle();
});
audio.onplay = audio.onpause = transport;
audio.onended = () => {
  if (repeat) go(current);
  else draw();
};
audio.onseeked = draw;
window.addEventListener("resize", draw);

const copy = document.querySelector<HTMLButtonElement>("#copy")!;
const link = document.querySelector<HTMLInputElement>("#share-url")!;
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(link.value);
    const label = copy.querySelector("span")!;
    label.textContent = "Copied!";
    setTimeout(() => (label.textContent = "Copy link"), 2000);
  } catch {
    link.hidden = false;
    link.select();
  }
};
copy.hidden = false;
audio.controls = false;
document.querySelector<HTMLElement>("#player")!.hidden = false;
draw();

function jumpToChapter() {
  const timestamp = /^#t=(\d+(?:\.\d+)?)$/.exec(location.hash);
  if (timestamp) return seek(Number(timestamp[1]));
  const i = chapters.findIndex(
    (button) =>
      button.querySelector(".cue-name")!.textContent!.toLowerCase().replaceAll(" ", "-") ===
      location.hash.slice(1),
  );
  if (i >= 0) seek(starts[i]);
}
if (audio.readyState >= 1) jumpToChapter();
else audio.addEventListener("loadedmetadata", jumpToChapter, { once: true });
window.addEventListener("hashchange", jumpToChapter);
