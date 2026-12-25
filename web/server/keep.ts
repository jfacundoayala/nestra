/**
 * Makes each thing once and keeps up to `most` of them. Two that ask at the same time wait for
 * the same one, so it is not paid twice. One that fails is not kept.
 */
export function keep<T>(most: number) {
  const made = new Map<string, Promise<T>>()
  return {
    get: (key: string) => made.get(key),
    make(key: string, work: () => Promise<T>): Promise<T> {
      if (made.size >= most) made.clear()
      const mine = work()
      made.set(key, mine)
      mine.catch(() => made.delete(key))
      return mine
    },
  }
}
