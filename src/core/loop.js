/**
 * rAF loop with a fixed physics timestep so simulation stays stable and
 * the aim hint can replay the exact same steps as the live shell.
 */
export function createLoop({ update, render, config }) {
  let raf = 0;
  let last = 0;
  let acc = 0;
  let running = false;
  const fixed = config.loop.fixedDt;
  const maxDt = config.loop.maxFrameDt;

  function frame(now) {
    if (!running) return;
    const raw = last ? (now - last) / 1000 : fixed;
    last = now;
    const dt = Math.min(maxDt, Math.max(0, raw));
    acc += dt;
    while (acc >= fixed) {
      update(fixed);
      acc -= fixed;
    }
    try {
      render(acc / fixed);
    } catch (err) {
      console.error(err);
    }
    raf = requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      acc = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
