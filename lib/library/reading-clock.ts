export function createReadingClock(initialTime: number) {
  let last = initialTime;
  let lastPage: number | null = null;
  let lastActive = false;
  let paused = false;

  function reset(now: number) {
    last = now;
    lastPage = null;
    lastActive = false;
  }

  return {
    reset,
    pause(now: number) {
      paused = true;
      reset(now);
    },
    resume(now: number) {
      paused = false;
      reset(now);
    },
    sample(now: number, page: number | null, active: boolean) {
      const visible = active && !paused && page !== null;
      const delta = now - last;
      const elapsed =
        visible &&
        lastActive &&
        page === lastPage &&
        delta >= 0 &&
        delta <= 2500
          ? Math.floor(delta)
          : 0;
      last = now;
      lastPage = page;
      lastActive = visible;
      return elapsed;
    },
  };
}
