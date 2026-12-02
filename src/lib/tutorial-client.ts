import { completionPercent, parseProgress, serializeProgress, storageKey, toggleStep, type Progress } from './progress';

const SWIPE_THRESHOLD_PX = 60;

function readProgress(key: string): Progress {
  try {
    return parseProgress(localStorage.getItem(key));
  } catch {
    return parseProgress(null);
  }
}

function writeProgress(key: string, state: Progress): void {
  try {
    localStorage.setItem(key, serializeProgress(state));
  } catch {
    // Storage unavailable: progress lives only for this visit.
  }
}

export function initTutorial(root: HTMLElement): void {
  const key = storageKey(root.dataset.tutorialId ?? '');
  const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  const total = steps.length;
  let state = readProgress(key);
  let current = 0;

  const stage = document.getElementById('workshop-stage') as HTMLElement;
  const stageBody = stage.querySelector<HTMLElement>('[data-stage-body]') as HTMLElement;
  const stageCounter = stage.querySelector<HTMLElement>('[data-stage-counter]') as HTMLElement;
  const stageDone = stage.querySelector<HTMLButtonElement>('[data-stage-done]') as HTMLButtonElement;
  const stagePrev = stage.querySelector<HTMLButtonElement>('[data-stage-prev]') as HTMLButtonElement;
  const stageNext = stage.querySelector<HTMLButtonElement>('[data-stage-next]') as HTMLButtonElement;
  const stageBar = stage.querySelector<HTMLElement>('[data-stage-bar]') as HTMLElement;

  function render() {
    const percent = completionPercent(state, total);
    document.querySelectorAll<HTMLElement>('[data-progress-percent]').forEach((el) => (el.textContent = `${percent} %`));
    document.querySelectorAll<HTMLElement>('[data-progress-count]').forEach((el) => (el.textContent = `${state.done.filter((s) => s <= total).length}/${total}`));
    document.querySelectorAll<HTMLElement>('[data-progress-bar]').forEach((el) => (el.style.width = `${percent}%`));
    document.querySelectorAll<SVGCircleElement>('[data-progress-ring]').forEach((el) => el.style.setProperty('--p', String(percent)));
    document.querySelectorAll<HTMLElement>('[data-complete]').forEach((el) => (el.hidden = percent < 100));

    for (const step of steps) {
      const n = Number(step.dataset.step);
      const done = state.done.includes(n);
      step.classList.toggle('is-done', done);
      const toggle = step.querySelector<HTMLButtonElement>('[data-toggle-step]');
      toggle?.setAttribute('aria-pressed', String(done));
      toggle?.querySelector('.step-num')?.classList.toggle('hidden', done);
      toggle?.querySelector('.step-check')?.classList.toggle('hidden', !done);
      document.querySelectorAll<HTMLElement>(`[data-toc-step="${n}"]`).forEach((el) => el.classList.toggle('is-done', done));
    }
    renderStage();
  }

  function toggle(n: number) {
    state = toggleStep(state, n);
    writeProgress(key, state);
    render();
  }

  function renderStage() {
    if (!document.body.classList.contains('workshop')) return;
    const step = steps[current];
    const n = Number(step.dataset.step);
    const clone = step.querySelector('.step-body')?.cloneNode(true) as HTMLElement;
    stageBody.replaceChildren(clone);
    stageBody.scrollTop = 0;
    stageCounter.textContent = `Étape ${n} / ${total}`;
    stageBar.style.width = `${((current + 1) / total) * 100}%`;
    const done = state.done.includes(n);
    stageDone.setAttribute('aria-pressed', String(done));
    stageDone.querySelector('span')!.textContent = done ? 'Terminée ✓' : 'Marquer comme faite';
    stagePrev.disabled = current === 0;
    stageNext.disabled = current === total - 1;
  }

  function go(index: number) {
    current = Math.max(0, Math.min(total - 1, index));
    renderStage();
  }

  function openWorkshop() {
    const firstUndone = steps.findIndex((s) => !state.done.includes(Number(s.dataset.step)));
    current = firstUndone === -1 ? 0 : firstUndone;
    document.body.classList.add('workshop');
    stage.setAttribute('aria-hidden', 'false');
    renderStage();
    stageNext.focus();
  }

  function closeWorkshop() {
    document.body.classList.remove('workshop');
    stage.setAttribute('aria-hidden', 'true');
    steps[current]?.scrollIntoView({ block: 'start' });
  }

  root.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-toggle-step]');
    if (button) toggle(Number(button.dataset.toggleStep));
  });
  document.querySelectorAll('[data-open-workshop]').forEach((el) => el.addEventListener('click', openWorkshop));
  document.querySelectorAll('[data-reset-progress]').forEach((el) =>
    el.addEventListener('click', () => {
      state = parseProgress(null);
      writeProgress(key, state);
      render();
    }),
  );
  stage.querySelector('[data-stage-close]')?.addEventListener('click', closeWorkshop);
  stagePrev.addEventListener('click', () => go(current - 1));
  stageNext.addEventListener('click', () => go(current + 1));
  stageDone.addEventListener('click', () => {
    const n = Number(steps[current].dataset.step);
    const wasDone = state.done.includes(n);
    toggle(n);
    if (!wasDone && current < total - 1) go(current + 1);
  });

  document.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('workshop')) return;
    if (e.key === 'Escape') closeWorkshop();
    if (e.key === 'ArrowRight') go(current + 1);
    if (e.key === 'ArrowLeft') go(current - 1);
  });

  let touchX: number | null = null;
  stage.addEventListener('touchstart', (e) => (touchX = e.touches[0].clientX), { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const delta = e.changedTouches[0].clientX - touchX;
    if (Math.abs(delta) > SWIPE_THRESHOLD_PX) go(current + (delta < 0 ? 1 : -1));
    touchX = null;
  });

  render();
}
