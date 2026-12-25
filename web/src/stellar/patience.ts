/** No question lasts longer than this, with its 15 seconds of waiting for the answer and the pause before the next one. */
const LONGEST = 20_000

/**
 * Whether there is still time to ask again, for whoever asks until something happens.
 * A phone that is put away stops the page and not the clock. A silence longer than a
 * question can last is taken as that, and it counts as a few seconds so that it always ends.
 */
export function patience(ms: number): () => boolean {
  let left = ms
  let before = Date.now()
  return () => {
    const passed = Date.now() - before
    before += passed
    left -= passed > LONGEST ? 5_000 : passed
    return left > 0
  }
}
