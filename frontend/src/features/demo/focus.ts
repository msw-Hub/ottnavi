/*
 * 데모 장면에서 "지금 설명하는 부분"을 찾고 말풍선 자리를 정하는 계산이다. 화면을 그리는 일은 DemoStage가 한다.
 */

/** 장면 안에서 차례로 밝게 보여 줄 부분 하나와 그 설명. */
export interface DemoPoint {
  // 밝게 보여 줄 요소를 장면 안에서 찾는 CSS 선택자. 장면이 감싸서 붙인 data-demo-focus를 우선 쓰고,
  // 카드 안의 버튼처럼 감쌀 수 없는 것은 접근 가능한 이름(aria-label 등)으로 찾는다. 모양용 클래스는 쓰지 않는다
  selector: string
  closest?: string // 찾은 요소를 감싸는 요소까지 넓힐 때(예: 숨은 라디오 → 그 카드)
  title: string // 말풍선 제목
  description: string // 말풍선 설명(1~2문장)
  isTap?: boolean // 사용자가 누를 자리인지. true면 "여기를 눌러요"를 붙인다
  isHintBelow?: boolean // "여기를 눌러요"를 아래에 붙일 때. 위에 두면 지금 설명하는 작품의 제목을 가리는 곳에서 쓴다
}

/**
 * 지점이 가리키는 요소를 장면 안에서 찾는다. 못 찾으면 null이고, 화면은 강조 없이 설명만 보인다.
 * 여러 개면 화면에 보이는 첫 요소를 고른다. 관리자 목록은 표(넓은 화면)와 카드(좁은 화면)를 둘 다 그리고 CSS로 하나를 숨기기 때문이다.
 */
export function findFocusTarget(scene: Element, point: DemoPoint): Element | null {
  const matches = [...scene.querySelectorAll(point.selector)]
  // 숨긴 요소는 차지하는 자리가 없다. 자리를 계산하지 않는 테스트 환경에서는 첫 요소를 쓴다
  const found = matches.find((element) => element.getClientRects().length > 0) ?? matches[0]
  if (!found) return null
  return point.closest ? found.closest(point.closest) : found
}

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

const FOCUS_PADDING = 6 // 강조 테두리를 요소에서 띄우는 거리(px)
const CALLOUT_GAP = 14 // 강조 테두리와 말풍선 사이(px)

/** 요소의 자리를 장면 상자 기준 좌표로 바꾸고, 테두리를 띄울 만큼 넓힌다. */
export function toFocusBox(target: DOMRect, stage: DOMRect): Box {
  return {
    top: target.top - stage.top - FOCUS_PADDING,
    left: target.left - stage.left - FOCUS_PADDING,
    width: target.width + FOCUS_PADDING * 2,
    height: target.height + FOCUS_PADDING * 2,
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

/**
 * 넓은 화면에서 말풍선을 놓을 자리(장면 상자 기준). 강조한 부분을 가리지 않는 쪽을 오른쪽 → 왼쪽 → 아래 → 위 순서로 찾는다.
 * 네 쪽 모두 모자라면 아래에 둔다. 장면 상자를 조금 벗어나도 강조한 부분은 가리지 않는다.
 */
export function placeCallout(
  focus: Box,
  callout: { width: number; height: number },
  stage: { width: number; height: number },
): { top: number; left: number } {
  const besideTop = clamp(focus.top, 0, stage.height - callout.height)
  const besideLeft = clamp(focus.left, 0, stage.width - callout.width)

  // 1. 오른쪽
  const right = focus.left + focus.width + CALLOUT_GAP
  if (right + callout.width <= stage.width) return { top: besideTop, left: right }
  // 2. 왼쪽
  const left = focus.left - CALLOUT_GAP - callout.width
  if (left >= 0) return { top: besideTop, left }
  // 3. 아래
  const below = focus.top + focus.height + CALLOUT_GAP
  if (below + callout.height <= stage.height) return { top: below, left: besideLeft }
  // 4. 위. 자리가 없으면 다시 아래
  const above = focus.top - CALLOUT_GAP - callout.height
  return { top: above >= 0 ? above : below, left: besideLeft }
}

/**
 * 보여 줄 범위(top~bottom)가 화면의 빈 자리(viewTop~viewBottom)에 들어오려면 얼마나 스크롤해야 하는지 돌려준다.
 * 이미 다 보이면 0이다. 범위가 빈 자리보다 길면 윗부분부터 보이게 맞춘다.
 */
export function getScrollDelta(
  range: { top: number; bottom: number },
  view: { top: number; bottom: number },
): number {
  const isTooTall = range.bottom - range.top > view.bottom - view.top
  if (isTooTall || range.top < view.top) return range.top - view.top
  if (range.bottom > view.bottom) return range.bottom - view.bottom
  return 0
}
