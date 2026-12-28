import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { PointerIcon } from 'lucide-react'
import { DemoCallout } from '@/features/demo/components/DemoCallout'
import {
  findFocusTarget,
  getScrollDelta,
  placeCallout,
  toFocusBox,
  type Box,
} from '@/features/demo/focus'
import { getPointCount, getScene, type DemoPosition } from '@/features/demo/scenes'
import { cn } from '@/lib/utils'

const VIEW_MARGIN = 16 // 강조한 부분과 머리글·이동 막대 사이에 남기는 여백(px)
const TAP_HINT_SPACE = 40 // "여기를 눌러요" 표시가 위에 들어갈 높이(px)
const TAP_HINT_WIDTH = 130 // "여기를 눌러요" 표시의 폭(px, 여유 포함)

// 화면에서 잰 결과. step은 어느 장면에서 쟀는지로, 장면이 바뀐 직후 앞 장면의 자리에 강조가 남지 않게 한다
interface StageLayout {
  step: number
  focus: Box | null // 강조할 자리. 대상을 못 찾으면 null
  callout: { top: number; left: number }
  stageWidth: number
}

interface DemoStageProps {
  position: DemoPosition // 지금 장면과 지점
  isCalloutFloating: boolean // 말풍선을 강조한 부분 옆에 띄울지(넓은 화면). false면 틀이 이동 버튼 위에 그린다
  headerRef: RefObject<HTMLElement | null> // 화면 위에 붙은 머리글. 가려지는 만큼 빼고 스크롤한다
  footerRef: RefObject<HTMLElement | null> // 화면 아래에 붙은 말풍선·이동 버튼
  children: ReactNode // 장면 그림
}

/**
 * 장면 상자. 장면 그림을 보이고, 지금 설명하는 부분만 밝게 남긴다.
 *
 * 어둡게 덮는 방법: 강조한 자리에 상자 하나를 놓고 그 바깥으로 아주 큰 그림자를 드리운다. 막을 네 조각으로 나눠 맞추지 않아도 되고,
 * 상자가 움직이면 막도 함께 움직인다. 장면 상자가 넘친 그림자를 잘라(overflow-hidden) 머리글·목차·이동 버튼은 어두워지지 않는다.
 * overflow-hidden은 실제 화면의 "아래 고정 막대"(찜 목록·요금 확인의 모바일 버튼)가 데모 이동 버튼과 겹치지 않게 하는 역할도 한다.
 */
export function DemoStage({
  position: { step, point },
  isCalloutFloating,
  headerRef,
  footerRef,
  children,
}: DemoStageProps) {
  const points = getScene(step).points
  const currentPoint = points[point - 1]
  const boxRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const calloutRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<StageLayout | null>(null)
  const shownStepRef = useRef<number | null>(null) // 마지막으로 스크롤을 맞춘 장면

  // ----- 강조할 자리를 재고, 화면 밖이면 보이게 스크롤한다 -----
  useEffect(() => {
    const box = boxRef.current
    const scene = sceneRef.current
    if (!box || !scene || !currentPoint) return
    let hasScrolled = false

    function update() {
      // 1. 대상을 찾아 자리를 잰다
      const stage = box!.getBoundingClientRect()
      const target = findFocusTarget(scene!, currentPoint)
      const focus = target && toFocusBox(target.getBoundingClientRect(), stage)
      const callout = calloutRef.current
      const calloutSize = { width: callout?.offsetWidth ?? 0, height: callout?.offsetHeight ?? 0 }
      // 2. 말풍선 자리를 정한다. 대상을 못 찾으면 장면 오른쪽 위에 설명만 둔다
      const calloutPlace = focus
        ? placeCallout(focus, calloutSize, stage)
        : { top: VIEW_MARGIN, left: stage.width - calloutSize.width - VIEW_MARGIN }
      setLayout({ step, focus, callout: calloutPlace, stageWidth: stage.width })

      // 3. 지점마다 한 번만 스크롤한다. 창 크기를 바꿀 때마다 움직이면 읽던 자리를 잃는다
      if (!focus || hasScrolled) return
      hasScrolled = true
      const isNewScene = shownStepRef.current !== step
      shownStepRef.current = step
      const view = {
        top: (headerRef.current?.getBoundingClientRect().bottom ?? 0) + VIEW_MARGIN,
        bottom:
          (footerRef.current?.getBoundingClientRect().top ?? window.innerHeight) - VIEW_MARGIN,
      }
      const hintSpace = currentPoint.isTap ? TAP_HINT_SPACE : 0
      const hintBelow = currentPoint.isHintBelow ? hintSpace : 0
      const hintAbove = hintSpace - hintBelow
      // 강조한 부분과 말풍선을 함께 보이고, 둘이 한 화면에 안 들어가면 강조한 부분을 먼저 맞춘다
      const focusRange = {
        top: stage.top + focus.top - hintAbove,
        bottom: stage.top + focus.top + focus.height + hintBelow,
      }
      const fullRange = callout
        ? {
            top: Math.min(focusRange.top, stage.top + calloutPlace.top),
            bottom: Math.max(focusRange.bottom, stage.top + calloutPlace.top + calloutSize.height),
          }
        : focusRange
      const fits = fullRange.bottom - fullRange.top <= view.bottom - view.top
      const delta = getScrollDelta(fits ? fullRange : focusRange, view)
      if (delta === 0) return
      // 장면이 바뀔 때와 동작 줄이기 설정에서는 미끄러지지 않고 바로 옮긴다
      const isReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      window.scrollBy({ top: delta, behavior: isNewScene || isReduced ? 'auto' : 'smooth' })
    }

    // ResizeObserver는 지켜보기 시작할 때도 한 번 알려 주므로 첫 계산도 여기서 한다(화면을 칠하기 전이라 깜빡이지 않는다)
    const observer = new ResizeObserver(update)
    observer.observe(scene)
    if (calloutRef.current) observer.observe(calloutRef.current)
    return () => observer.disconnect()
  }, [step, currentPoint, isCalloutFloating, headerRef, footerRef])

  const shown = layout?.step === step ? layout : null
  const focus = shown?.focus
  // "여기를 눌러요"는 보통 강조한 부분 위에 둔다. 장면 맨 위라 자리가 없으면 아래에 둔다
  const isHintBelow = currentPoint?.isHintBelow || (focus != null && focus.top < TAP_HINT_SPACE)
  // 왼쪽 끝에 맞추고, 장면 밖으로 잘릴 때만 오른쪽 끝에 맞춘다
  const isHintRight = focus != null && focus.left + TAP_HINT_WIDTH > (shown?.stageWidth ?? 0)

  return (
    <div className="relative -mx-4 sm:mx-0">
      {/* 모바일은 좌우 끝까지 채워 실제 화면과 같은 폭(343px)으로 보인다 */}
      <div
        ref={boxRef}
        className="relative overflow-hidden border-y bg-background px-4 py-6 sm:rounded-xl sm:border sm:px-6"
      >
        {/* key: 장면마다 새로 그려 앞 장면의 내부 상태가 남지 않게 한다. isolate: 장면 안의 z-index가 어두운 막 위로 올라오지 않게 한다 */}
        <div
          key={step}
          ref={sceneRef}
          inert
          data-testid="demo-scene"
          className="isolate [&_h1]:hidden"
        >
          {children}
        </div>

        {focus && (
          <div
            // 장면이 바뀌면 새로 만들어, 앞 장면 자리에서 미끄러져 오지 않게 한다
            key={`focus-${step}`}
            aria-hidden="true"
            data-testid="demo-focus"
            style={{
              top: focus.top,
              left: focus.left,
              width: focus.width,
              height: focus.height,
            }}
            className="pointer-events-none absolute rounded-lg shadow-[0_0_0_9999px_var(--demo-dim)] outline-2 outline-primary motion-safe:transition-[top,left,width,height] motion-safe:duration-250"
          >
            {currentPoint?.isTap && (
              <span
                className={cn(
                  'absolute inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-sm font-bold whitespace-nowrap text-primary-foreground',
                  isHintBelow ? 'top-full mt-2' : 'bottom-full mb-2',
                  isHintRight ? 'right-0' : 'left-0',
                )}
              >
                <PointerIcon className="size-4" />
                여기를 눌러요
              </span>
            )}
          </div>
        )}
      </div>

      {isCalloutFloating && currentPoint && (
        <DemoCallout
          ref={calloutRef}
          point={currentPoint}
          pointNumber={point}
          pointCount={getPointCount(step)}
          isFloating
          // 아직 재지 않았으면 투명하게 둔다. visibility로 숨기면 낭독기가 읽지 못한다
          style={shown ? shown.callout : { top: 0, left: 0, opacity: 0 }}
        />
      )}
    </div>
  )
}
