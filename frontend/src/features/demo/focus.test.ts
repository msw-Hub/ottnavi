import { describe, expect, it } from 'vitest'
import { getScrollDelta, placeCallout } from '@/features/demo/focus'

const STAGE = { width: 1000, height: 800 }
const CALLOUT = { width: 320, height: 120 }

describe('말풍선 자리', () => {
  it.each([
    ['오른쪽', { top: 100, left: 50, width: 300, height: 100 }, { top: 100, left: 364 }],
    ['왼쪽', { top: 100, left: 600, width: 350, height: 100 }, { top: 100, left: 266 }],
    ['아래', { top: 100, left: 20, width: 960, height: 200 }, { top: 314, left: 20 }],
    ['위', { top: 600, left: 20, width: 960, height: 180 }, { top: 466, left: 20 }],
    // 어디에도 자리가 없으면 아래. 장면을 벗어나도 강조한 부분은 가리지 않는다
    ['넘침', { top: 10, left: 20, width: 960, height: 780 }, { top: 804, left: 20 }],
  ])('%s에 둔다', (_name, focus, expected) => {
    expect(placeCallout(focus, CALLOUT, STAGE)).toEqual(expected)
  })
})

describe('스크롤할 거리', () => {
  const view = { top: 100, bottom: 700 }
  it.each([
    ['다 보이면 그대로', { top: 150, bottom: 600 }, 0],
    ['위에 가려지면 위로', { top: 40, bottom: 300 }, -60],
    ['아래에 가려지면 아래로', { top: 500, bottom: 900 }, 200],
    ['화면보다 길면 윗부분부터', { top: 300, bottom: 1500 }, 200],
  ])('%s', (_name, range, expected) => {
    expect(getScrollDelta(range, view)).toBe(expected)
  })
})
