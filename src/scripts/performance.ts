type Fragment = [number, string];

export function setupPerformance(
  audio: HTMLAudioElement,
  share: HTMLInputElement,
  toggle: () => void,
  seek: (time: number) => void,
  start: () => void,
) {
  const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const record = byId("record");
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".song-views a"));
  const film = byId<HTMLVideoElement>("film");
  const filmPlay = byId("film-play");
  const expand = byId("expand-film");
  const sung = byId("sung");
  const next = byId<HTMLButtonElement>("next-line");
  const list = document.querySelector<HTMLElement>(".verse-list")!;
  const lines = Array.from(list.querySelectorAll("button"), (button) => {
    const words: Fragment[] = JSON.parse(button.dataset.words!);
    const time = words[0][0];
    button.onclick = () => { seek(time); start(); };
    return { button, words, time, end: Number(button.dataset.end) };
  });

  for (const key of ["english", "roman"]) {
    const button = byId(key);
    button.onclick = () => {
      const hide = button.getAttribute("aria-pressed") === "true";
      byId(key === "english" ? "meaning" : "reading").hidden = hide;
      button.setAttribute("aria-pressed", String(!hide));
    };
  }

  let active = -1;
  let fragment = -1;
  let resting = false;
  next.onclick = () => lines[active + 1]?.button.click();

  function lyrics(time: number) {
    const index = lines.findLastIndex(line => line.time <= time);
    const following = lines[index + 1];
    const gap = index >= 0 && time >= lines[index].end;
    const preview = index < 0 || (gap && following && time >= following.time - 0.65);
    const selected = preview ? index + 1 : index;
    const rest = !preview && gap && (!following || following.time - lines[index].end > 1.85);
    const line = lines[selected];
    if (selected !== active || rest !== resting) {
      lines[active]?.button.removeAttribute("aria-current");
      active = selected;
      resting = rest;
      fragment = -1;
      sung.replaceChildren();
      sung.lang = !rest && line.button.dataset.roman ? "ja" : "en";
      sung.classList.toggle("rest", rest);
      if (rest) {
        sung.textContent = following ? "Instrumental" : "Outro";
      } else {
        for (const [, text] of line.words) {
          const span = document.createElement("span");
          span.textContent = text;
          sung.append(span);
        }
        line.button.setAttribute("aria-current", "true");
      }
      const button = rest && following ? following.button : line.button;
      list.scrollTop = button.offsetTop - (list.clientHeight - button.offsetHeight) / 2;
      byId("reading").textContent = rest ? "" : line.button.dataset.roman ?? "";
      byId("meaning").textContent = rest ? "" : line.button.dataset.english ?? "";
      const upcoming = lines[active + 1];
      next.disabled = !upcoming;
      const label = next.querySelector("span")!;
      label.textContent = upcoming?.button.querySelector("span")?.textContent ?? "";
      label.lang = upcoming?.button.dataset.roman ? "ja" : "en";
    }
    if (rest) return;
    const word = time >= line.end ? line.words.length : line.words.findLastIndex(([t]) => time >= t);
    if (word === fragment) return;
    fragment = word;
    Array.from(sung.children).forEach((span, i) => {
      span.className = i < word ? "past" : i === word ? "singing" : "";
    });
  }

  // The MP3 remains the only sound source. Load the muted picture on first use.
  film.muted = true;
  filmPlay.onclick = toggle;
  film.onerror = () => { byId("film-error").hidden = false; };
  const stage = film.parentElement!;
  if (document.fullscreenEnabled) {
    expand.hidden = false;
    expand.onclick = () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen();
    document.addEventListener("fullscreenchange", () => {
      expand.title = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
      expand.setAttribute("aria-label", expand.title);
    });
  }

  function syncPicture(time: number, force = false) {
    if (record.dataset.mode !== "video" || film.readyState < 1) return;
    if (force || (!film.seeking && Math.abs(film.currentTime - time) > 0.12)) {
      film.currentTime = time;
    }
  }
  function playback() {
    const playing = record.dataset.mode === "video" && !audio.paused && !audio.ended;
    filmPlay.setAttribute("aria-label", playing ? "Pause video" : "Play video");
    if (!playing) {
      film.pause();
      syncPicture(audio.currentTime);
      return;
    }
    syncPicture(audio.currentTime);
    film.play().catch(error => {
      if (error.name !== "AbortError") byId("film-error").hidden = false;
    });
  }
  film.onloadedmetadata = () => syncPicture(audio.currentTime, true);
  audio.addEventListener("seeking", () => syncPicture(audio.currentTime, true));
  audio.addEventListener("waiting", () => film.pause());
  audio.addEventListener("playing", playback);
  film.onended = () => {
    if (!audio.paused && audio.loop) playback();
  };

  function draw(time: number) {
    if (record.dataset.mode === "radar") return;
    lyrics(time);
    syncPicture(time);
  }
  function selectMode() {
    const selected = links.find(a => a.pathname === location.pathname) ?? links[0];
    for (const a of links) {
      if (a === selected) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    const mode = selected.dataset.mode!;
    record.dataset.mode = mode;
    share.value = selected.href;
    share.hidden = true;
    document.title = [byId("title").textContent, mode === "radar" ? "" : selected.textContent, "Listening Room"]
      .filter(Boolean).join(" · ");
    if (mode === "video" && !film.hasAttribute("src")) {
      film.src = film.dataset.src!;
      film.load();
    }
    playback();
    draw(audio.currentTime);
  }
  for (const a of links) {
    a.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      if (location.pathname === a.pathname) return;
      history.pushState(null, "", a.href);
      selectMode();
    };
  }
  window.addEventListener("popstate", selectMode);
  selectMode();
  return { draw, playback };
}
