import type { CSSProperties, Ref } from 'react'
import type { DemoPoint } from '@/features/demo/focus'
import { cn } from '@/lib/utils'

interface DemoCalloutProps {
  point: DemoPoint // 지금 설명하는 지점
  pointNumber: number // 이 장면에서 몇 번째 지점인지(1부터)
  pointCount: number // 이 장면의 지점 수
  isFloating: boolean // true: 강조한 부분 옆에 띄운다(넓은 화면) / false: 이동 버튼 바로 위에 붙인다
  style?: CSSProperties // 띄울 때의 자리
  ref?: Ref<HTMLDivElement>
}

/**
 * 지금 밝게 보이는 부분을 설명하는 말풍선이다.
 * role="status": 지점이 바뀌어도 포커스는 "다음" 버튼에 그대로 있으므로, 낭독기가 바뀐 설명을 스스로 읽게 한다.
 * aria-atomic: 바뀐 낱말만 읽지 않고 순서·제목·설명을 통째로 읽게 한다.
 */
export function DemoCallout({
  point,
  pointNumber,
  pointCount,
  isFloating,
  style,
  ref,
}: DemoCalloutProps) {
  return (
    <div
      ref={ref}
      role="status"
      aria-atomic="true"
      style={style}
      className={cn(
        isFloating
          ? 'absolute z-10 w-80 rounded-xl border border-primary bg-card p-4 shadow-xl'
          : 'mx-auto max-w-6xl px-4 pb-2.5',
      )}
    >
      <p className="flex items-baseline gap-2">
        <span className="shrink-0 text-sm font-semibold text-primary tabular-nums">
          <span aria-hidden="true">
            {pointNumber}/{pointCount}
          </span>
          <span className="sr-only">
            {pointCount}곳 중 {pointNumber}번째.
          </span>
        </span>
        <strong className="font-bold break-keep">{point.title}</strong>
      </p>
      <p className="mt-1 text-sm break-keep text-muted-foreground">{point.description}</p>
    </div>
  )
}
