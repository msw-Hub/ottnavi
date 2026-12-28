import { describe, expect, it } from 'vitest'
import { findFocusTarget, getScrollDelta, placeCallout } from '@/features/demo/focus'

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

describe('강조할 요소', () => {
  const point = { selector: 'button', title: '', description: '' }

  it('숨긴 표와 보이는 카드에 같은 버튼이 있으면 보이는 쪽을 고른다', () => {
    const scene = document.createElement('div')
    scene.innerHTML =
      '<table><tbody><tr><td><button>표</button></td></tr></tbody></table><li><button>카드</button></li>'
    const [, cardButton] = scene.querySelectorAll('button')
    // 테스트 환경은 자리를 계산하지 않아 모두 0개다. 카드 쪽만 자리가 있는 것처럼 만든다
    cardButton.getClientRects = () => [{}] as unknown as DOMRectList
    expect(findFocusTarget(scene, point)).toBe(cardButton)
    expect(findFocusTarget(scene, { ...point, closest: 'li' })).toBe(cardButton.parentElement)
  })

  it('없으면 null이다', () => {
    expect(findFocusTarget(document.createElement('div'), point)).toBeNull()
  })
})
