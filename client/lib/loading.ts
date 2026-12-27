/** What the loading screen waits for. 3D parts report their start here and hold their entrance until it lifts. */
const waiting = new Set<object>();
let covered = true;
let lifted: (() => void)[] = [];

export const loading = {
  /** Keeps the loading screen up until `work` settles, whether it works or fails. */
  track<T>(work: Promise<T>): Promise<T> {
    const token = {}, done = () => { waiting.delete(token); };
    waiting.add(token);
    work.then(done, done);
    return work;
  },
  busy: () => waiting.size > 0,
  covered: () => covered,
  cover: () => { covered = true; },
  lift: () => { covered = false; const run = lifted; lifted = []; run.forEach((go) => go()); },
  /** Resolves once the page can be seen. */
  gone: () => (covered ? new Promise<void>((resolve) => { lifted.push(resolve); }) : Promise.resolve()),
};
