import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recognize } from '../src/hands.ts'

// Synthetic normalized landmarks with the wrist below the fingers.
function pose(extended, x = 0.5) {
  const points = Array.from({ length: 21 }, () => ({ x, y: 0.55 }))
  points[0].y = 0.75
  points[4].x -= 0.19
  for (const [i, tip] of [8, 12, 16, 20].entries()) {
    const px = x + (i - 1.5) * 0.06
    points[tip - 3] = { x: px, y: 0.55 }
    points[tip - 2] = { x: px, y: 0.44 }
    points[tip] = { x: px, y: extended > i ? 0.29 : 0.56 }
  }
  return points
}

test('recognizes gestures and mirrors the palm around screen center', () => {
  assert.equal(recognize([], 1), null)
  assert.equal(recognize([pose(0)], 1).gesture, 'Fist')
  assert.equal(recognize([pose(2)], 1).gesture, 'Peace Sign')
  const palm = pose(4, 0.25)
  const result = recognize([palm], 1)
  assert.equal(result.gesture, 'Open Palm')
  assert.equal(result.x, 0.75)
  const portal = recognize([palm, pose(4, 0.75)], 1)
  assert.equal(portal.gesture, 'Two-Hand Spread')
  assert.equal(portal.x, 0.5)
})
test('pinching aims at fingertip contact without confusing curled fingers for a pinch', () => {
  const hand = pose(4)
  hand[4] = { x: hand[8].x + 0.02, y: hand[8].y }
  const result = recognize([hand], 4 / 3)
  assert.equal(result.gesture, 'Pinch')
  assert.ok(Math.abs(result.x - 0.58) < 0.001)
  const fist = pose(0)
  fist[4] = fist[8]
  assert.equal(recognize([fist], 4 / 3).gesture, 'Fist')
})
