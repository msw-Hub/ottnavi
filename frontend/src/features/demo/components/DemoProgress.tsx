import {
  DEMO_PARTS,
  getPart,
  getScene,
  getScenesOfPart,
  FIRST_STEP,
  LAST_STEP,
} from '@/features/demo/scenes'
import { cn } from '@/lib/utils'

interface DemoProgressProps {
  step: number // 지금 장면 번호
}

/**
 * 데모 진행도다. 지금 속한 부의 이름, 17칸 막대, "8 / 17"을 함께 보인다.
 *
 * 색만으로 알리지 않는다: 지나온 칸은 꽉 채우고 남은 칸은 테두리만 그려 흑백에서도 구분되고, 숫자와 부 이름이 글자로 붙는다.
 * 부 사이는 칸 사이보다 넓게 띄워, 사용자 이야기와 관리자 이야기가 각각 얼마나 되는지 보인다.
 * 낭독기에는 막대 전체를 progressbar 하나로 알린다(칸 17개를 하나씩 읽히지 않는다).
 */
export function DemoProgress({ step }: DemoProgressProps) {
  const partLabel = getPart(getScene(step).partId).label
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="shrink-0 font-semibold">{partLabel}</span>
      <div
        role="progressbar"
        aria-label="데모 진행도"
        aria-valuemin={FIRST_STEP}
        aria-valuemax={LAST_STEP}
        aria-valuenow={step}
        aria-valuetext={`${partLabel}, 장면 ${LAST_STEP}개 중 ${step}번째`}
        className="flex min-w-0 flex-1 gap-2"
      >
        {DEMO_PARTS.map((part) => {
          const scenes = getScenesOfPart(part.id)
          return (
            // 부마다 장면 수만큼 폭을 나눠 갖게 해, 17칸의 폭이 모두 비슷하게 보인다
            <div key={part.id} className="flex min-w-0 gap-0.5" style={{ flexGrow: scenes.length }}>
              {scenes.map((scene) => (
                <span
                  key={scene.step}
                  className={cn(
                    'h-2 min-w-1 flex-1 rounded-xs border motion-safe:transition-colors',
                    scene.step <= step ? 'border-primary bg-primary' : 'border-input',
                  )}
                />
              ))}
            </div>
          )
        })}
      </div>
      <span className="shrink-0 font-semibold tabular-nums">
        {step} / {LAST_STEP}
      </span>
    </div>
  )
}
