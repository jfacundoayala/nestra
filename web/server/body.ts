/** The longest question the page can send takes less than 900 bytes. */
const MOST = 2_000
/** More than a slow phone needs to send that. */
const PATIENCE = 10_000

/**
 * The text of a request, or the status for whoever sends too much or never finishes.
 * It keeps nothing more from there, so nobody fills the memory of the server or keeps it waiting.
 */
export async function readBody(request: Request, most = MOST, ms = PATIENCE): Promise<string | 408 | 413> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  let clock: Parameters<typeof clearTimeout>[0]
  const late = new Promise<undefined>((done) => { clock = setTimeout(done, ms) })
  try {
    for (;;) {
      const next = await Promise.race([reader.read(), late])
      if (!next) return 408
      if (next.done) return Buffer.concat(parts).toString()
      size += next.value.length
      if (size > most) return 413
      parts.push(next.value)
    }
  } finally {
    clearTimeout(clock)
    reader.releaseLock()
  }
}
