// Runs `task` for every item, with at most `limit` tasks in flight at a time,
// and resolves once all of them have finished. `task` must not throw: one that
// does stops its share of the items and rejects the whole run.
export const forEachLimited = async <T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
) => {
  let next = 0;

  const worker = async () => {
    while (next < items.length) await task(items[next++]);
  };

  await Promise.all(Array.from({ length: limit }, worker));
};
