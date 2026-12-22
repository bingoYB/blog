import { InkLayer, type Dab } from './ink';
import { judge, readSquares } from './lines';
import { calm, inkColor, LOOK, read, write } from './store';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function start(sheet: HTMLElement) {
  const free = sheet.querySelector<HTMLElement>('[data-free]')!;
  const called = [...sheet.querySelectorAll<HTMLElement>('.cell-called')];
  const cells = [...sheet.querySelectorAll<HTMLElement>('.cell')];
  // Same width at which the stylesheet reduces the squares to their numbers.
  const small = matchMedia('(max-width: 960px)');
  const layer = new InkLayer(sheet);
  let state = read();
  layer.shape(state.mark);

  const middle = (el: Element): [number, number] => {
    const box = el.getBoundingClientRect();
    return layer.locate(box.left + box.width / 2, box.top + box.height / 2);
  };
  /** Sized to the square, but never so wide that it covers the title next to the number. */
  const tipSize = () => {
    const { width, height } = cells[0]!.getBoundingClientRect();
    return Math.min(height * 0.46, small.matches ? Infinity : width * 0.18);
  };

  /** Bingo's own dab on the free square, and every square this reader has marked. */
  const freeDab = () => {
    const [x, y] = middle(free.querySelector('.num')!);
    const r0 = tipSize() * (small.matches ? 1.2 : 1.32);
    return { x: x - r0 * 0.06, y: y + r0 * 0.05, r0, rgb: inkColor('rose'), seed: 4.2, rot: 1 };
  };
  const place = (withFree = true) => {
    layer.clear();
    if (withFree) layer.add(freeDab());
    for (const cell of called) {
      const dab = state.dabs[cell.dataset.key!];
      if (!dab) continue;
      const [x, y] = middle(cell.querySelector('.num')!);
      const h = cell.getBoundingClientRect().height;
      layer.add({ x: x + dab.dx * h, y: y + dab.dy * h, r0: tipSize(), k: dab.k, rgb: inkColor(dab.ink), seed: dab.seed, rot: dab.rot, own: Boolean(state.mark) });
      cell.classList.add('is-read');
    }
  };

  /* A machine prints the sheet, then a hand marks the free square. Once per visit. */
  const seen = sessionStorage.getItem('printed');
  sessionStorage.setItem('printed', '1');
  if (seen || calm()) {
    place();
    layer.onresize = place;
  } else {
    sheet.classList.add('printing');
    await document.fonts.ready;
    await wait(720);
    sheet.classList.remove('printing');
    place(false);
    const dab = layer.press(freeDab());
    await wait(260);
    layer.lift(dab);
    layer.onresize = place;
  }

  /* The dauber follows a mouse; fingers do not need a preview. */
  sheet.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || calm()) return;
    const over = (e.target as Element).closest('.cell, .col-head');
    const [x, y] = layer.locate(e.clientX, e.clientY);
    layer.tip(over ? { x, y, r0: tipSize(), rgb: inkColor(), own: Boolean(state.mark) } : null);
  });
  sheet.addEventListener('pointerleave', () => layer.tip(null));

  /* Pressing a square leaves ink. It only stays if the post gets read to the end. */
  let held: { dab: Dab; blank: boolean } | undefined;
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    const cell = (e.target as Element).closest<HTMLElement>('.cell');
    if (!cell) return;
    const [x, y] = layer.locate(e.clientX, e.clientY);
    held = { dab: layer.press({ x, y, r0: tipSize(), rgb: inkColor(), own: Boolean(state.mark) }), blank: !cell.querySelector('a') };
  });
  const lift = () => {
    if (!held) return;
    const { dab } = held;
    layer.lift(dab);
    setTimeout(() => layer.fade(dab), 1600);
    held = undefined;
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  // A dab dragged off its square should not turn into the browser's link drag.
  sheet.addEventListener('dragstart', (e) => e.preventDefault());

  /* On phones the squares only show numbers, so the first tap names the post. */
  const bar = document.querySelector<HTMLAnchorElement>('[data-callbar]')!;
  let chosen: HTMLElement | undefined;
  const choose = (cell?: HTMLElement) => {
    chosen?.classList.remove('is-chosen');
    chosen = cell;
    bar.hidden = !cell;
    if (!cell) return;
    cell.classList.add('is-chosen');
    bar.href = cell.querySelector('a')!.href;
    bar.querySelector('b')!.textContent = cell.dataset.code ?? 'FREE';
    bar.querySelector('span')!.textContent = cell.querySelector('.cell-title')!.textContent;
  };
  sheet.addEventListener('click', (e) => {
    const cell = (e.target as Element).closest<HTMLElement>('.cell-called, .cell-free');
    if (!small.matches || !cell || cell === chosen) return;
    e.preventDefault();
    choose(cell);
    const [x, y] = middle(cell);
    const dab = layer.press({ x, y, r0: tipSize(), rgb: inkColor(), own: Boolean(state.mark) });
    setTimeout(() => layer.lift(dab), 160);
    setTimeout(() => layer.fade(dab), 1500);
  });
  new IntersectionObserver(([entry]) => !entry!.isIntersecting && choose()).observe(sheet);

  /* Arrow keys walk the card like a grid. */
  sheet.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    const from = (e.target as Element).closest<HTMLElement>('.cell');
    if (!step || !from) return;
    let row = Number(from.dataset.row);
    let col = Number(from.dataset.col);
    for (let i = 0; i < 4; i++) {
      row = (row + step[0]! + 5) % 5;
      col = (col + step[1]! + 5) % 5;
      const link = sheet.querySelector<HTMLElement>(`.cell[data-row="${row}"][data-col="${col}"] a`);
      if (!link) continue;
      e.preventDefault();
      return link.focus();
    }
  });

  /* Call one: the light hops over the card, slows down and stops on a post. */
  const button = sheet.querySelector<HTMLButtonElement>('[data-draw]')!;
  button.addEventListener('click', async () => {
    const unread = called.filter((cell) => !state.dabs[cell.dataset.key!]);
    const pool = unread.length ? unread : called;
    const winner = pool[Math.floor(Math.random() * pool.length)];
    if (!winner) return;
    const link = winner.querySelector('a')!;
    if (calm()) return link.click();
    button.disabled = true;
    const hops = 15;
    for (let i = 0; i <= hops; i++) {
      const cell = i === hops ? winner : cells[Math.floor(Math.random() * cells.length)]!;
      cell.classList.add('is-hot');
      await wait(i === hops ? 260 : 45 + (i / hops) ** 3 * 230);
      if (i < hops) cell.classList.remove('is-hot');
    }
    winner.classList.remove('is-hot');
    if (small.matches) {
      button.disabled = false;
      return choose(winner);
    }
    const [x, y] = middle(winner.querySelector('.num')!);
    const dab = layer.press({ x, y, r0: tipSize(), rgb: inkColor(), own: Boolean(state.mark) });
    await wait(330);
    layer.lift(dab);
    setTimeout(() => {
      layer.fade(dab);
      button.disabled = false;
    }, 1600);
    link.click();
  });

  /* Five in a line. */
  const celebrate = async () => {
    const { complete } = judge(readSquares(sheet), (key) => Boolean(state.dabs[key]));
    const fresh = complete.filter((line) => !state.lines.includes(line));
    if (!fresh.length) return;
    state = write({ lines: complete });
    await wait(500);
    const shout = document.querySelector<HTMLElement>('[data-shout]')!;
    shout.textContent = shout.dataset.text!;
    shout.classList.add('is-loud');
    if (!calm()) {
      for (const letter of sheet.querySelectorAll('.col-head b')) {
        const [x, y] = middle(letter);
        const dab = layer.press({ x, y, r0: letter.getBoundingClientRect().height * 0.42, rgb: inkColor(), own: Boolean(state.mark) });
        await wait(170);
        layer.lift(dab);
      }
    }
    setTimeout(() => shout.classList.remove('is-loud'), 6000);
  };
  celebrate();

  /* Coming back with the browser's back button restores the page as it was left. */
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    state = read();
    choose();
    layer.shape(state.mark);
    place();
    celebrate();
  });
  document.documentElement.addEventListener(LOOK, () => layer.tip(null));
}
