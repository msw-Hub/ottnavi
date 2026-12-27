import { useEffect, useRef } from 'react'
import { CheckIcon } from 'lucide-react'
import { Link } from 'react-router'
import { DEMO_PARTS, getScenePath, getScenesOfPart } from '@/features/demo/scenes'
import { cn } from '@/lib/utils'

interface DemoSceneListProps {
  step: number // 지금 장면 번호
  visitedSteps: ReadonlySet<number> // 이번 방문에서 이미 본 장면들
  onSelect?: (step: number) => void // 장면을 골랐을 때. 이동은 링크가 하고, 목차 창을 닫는 데만 쓴다
}

/**
 * 부별로 묶은 장면 17개의 목차다. 넓은 화면의 왼쪽 목차와 좁은 화면의 목차 창이 함께 쓴다.
 *
 * 상태는 색이 아니라 모양과 글자로 구분한다.
 * - 지금 장면: 왼쪽 굵은 막대 + 굵은 글자 + "지금"(낭독기에는 aria-current="step")
 * - 본 장면: 번호 자리에 체크 표시 + 낭독기용 "본 장면"
 * - 안 본 장면: 번호만
 */
export function DemoSceneList({ step, visitedSteps, onSelect }: DemoSceneListProps) {
  const currentRef = useRef<HTMLAnchorElement>(null)

  // 화면 높이가 낮아 목차가 스크롤될 때 지금 장면이 목차 밖에 숨지 않게 한다. nearest라 이미 보이면 움직이지 않는다
  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [step])

  return (
    <div className="grid gap-3">
      {DEMO_PARTS.map((part) => (
        <section key={part.id} aria-label={part.label}>
          <h3 className="px-3 pb-1 text-sm font-semibold text-muted-foreground">{part.label}</h3>
          <ol>
            {getScenesOfPart(part.id).map((scene) => {
              const isCurrent = scene.step === step
              const isVisited = visitedSteps.has(scene.step) && !isCurrent
              return (
                <li key={scene.step}>
                  <Link
                    ref={isCurrent ? currentRef : undefined}
                    to={getScenePath(scene.step)}
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => onSelect?.(scene.step)}
                    // 터치 화면(목차 창)은 44px, 넓은 화면은 17개가 한눈에 들어오게 36px로 줄인다
                    className={cn(
                      'flex min-h-11 items-center gap-2 rounded-md border-l-4 border-transparent px-2 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-inset xl:min-h-9',
                      isCurrent && 'border-primary bg-muted font-bold',
                    )}
                  >
                    <span className="inline-flex w-6 shrink-0 justify-center text-muted-foreground tabular-nums">
                      {isVisited ? (
                        <CheckIcon aria-hidden="true" className="size-4 text-primary" />
                      ) : (
                        scene.step
                      )}
                    </span>
                    <span className="min-w-0 flex-1">{scene.title}</span>
                    {isVisited && <span className="sr-only">(본 장면)</span>}
                    {isCurrent && (
                      <span aria-hidden="true" className="text-primary">
                        지금
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
