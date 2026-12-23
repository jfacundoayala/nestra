import { expect, test } from 'vitest'
import { propose } from './ideas'

test('I1: every idea fits in the material, whatever its size', () => {
  for (let w = 40; w <= 1300; w += 70)
    for (let h = 40; h <= 900; h += 70)
      for (const { pieces, placed } of propose({ w, h }, false)) {
        expect(placed).toHaveLength(pieces.reduce((sum, p) => sum + p.count, 0))
        // Checked here on its own, without the code that places the parts.
        placed.forEach((a, i) => {
          expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h).toBe(true)
          for (const b of placed.slice(i + 1))
            expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
        })
      }
})

test('there are always three ideas, and none needs cuts when asked for none', () => {
  for (const size of [{ w: 60, h: 40 }, { w: 300, h: 200 }, { w: 1200, h: 800 }]) {
    expect(propose(size, false)).toHaveLength(3)
    expect(propose(size, true).map((p) => p.pieces)).toEqual([[], [], []])
  }
})

test('a bigger material gets a bigger version', () => {
  expect(propose({ w: 460, h: 330 }, false)[0]!.pieces[0]!.w).toBe(420)
  expect(propose({ w: 320, h: 240 }, false)[0]!.pieces[0]!.w).toBe(297)
})
