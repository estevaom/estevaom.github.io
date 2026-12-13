type Bar = [number, string, number, number[], number];
type Waltz = { beats: number[], tempo: number[] };

export function setupClock() {
  const clock = document.querySelector<HTMLElement>(".clock");
  if (!clock) return () => {};
  const score: Bar[] | Waltz = JSON.parse(clock.dataset.clock!);
  clock.hidden = false;
  let previous = "";
  return (time: number) => {
    let label: string, groups: number[], active: number;
    if (Array.isArray(score)) {
      const [start, signature, bpm, lengths, bar] = score.findLast(b => time >= b[0]) ?? score[0];
      let step = (time - start) * bpm / 15;
      active = 0;
      while (active < lengths.length - 1 && step >= lengths[active]) step -= lengths[active++];
      label = signature + " · " + bpm + " BPM · Bar " + bar;
      groups = lengths.map(n => n * Number(signature.split("/")[1]) / 16);
      if (time >= 712 || (time >= 595 && time < 600)) {
        label = time >= 712 ? "Coda" : "Rest";
        groups = [];
      }
    } else {
      const beat = score.beats.findLastIndex(t => time >= t);
      const end = beat >= score.beats.length - 1;
      label = end ? "Coda" : Math.round(score.tempo[Math.max(0, Math.floor(beat / 3))]) + " BPM";
      groups = end ? [] : [1, 2, 3];
      active = beat % 3;
    }
    const key = label + "/" + active;
    if (key === previous) return;
    previous = key;
    clock.replaceChildren(label, ...groups.map((n, i) => {
      const cell = document.createElement("i");
      cell.textContent = String(n);
      cell.classList.toggle("lit", i === active);
      return cell;
    }));
  };
}
