// Always use these instead of setTimeout and setInterval. The types Node adds
// say a timer is an object with methods like `unref`, but on a phone it is a
// number, so calling one would crash. These never hand the timer out.

/** Runs `run` once after `ms`. Returns a function that cancels it. */
export function schedule(run: () => void, ms: number): () => void {
  const timer = setTimeout(run, ms)
  return () => clearTimeout(timer)
}

/** Runs `run` every `ms`. Returns a function that stops it. */
export function repeat(run: () => void, ms: number): () => void {
  const timer = setInterval(run, ms)
  return () => clearInterval(timer)
}
