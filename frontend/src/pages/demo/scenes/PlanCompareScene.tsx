import { useState } from 'react'
import { DataAsOf } from '@/components/common/DataAsOf'
import { DEMO_SERVICE_NAMES } from '@/features/demo/data/persona'
import { buildDemoPlans } from '@/features/demo/data/plans'
import { PlanSummary } from '@/features/plan/components/PlanSummary'
import { PlanTypeSelector } from '@/features/plan/components/PlanTypeSelector'
import { mergeIdenticalDrafts } from '@/features/plan/mergeDrafts'
import { PLAN_TYPE_LABELS } from '@/features/plan/planDisplay'

/**
 * 8번 장면: 플랜 3종 비교. 실제 플랜 결과 화면(SCR-10)의 유형 카드와 요약을 예시 데이터로 그린다.
 * 추천형을 고른 상태로 고정한다(장면은 눌리지 않는다). 달별 카드와 남은 작품은 9번 장면에서 보여 준다.
 */
export function PlanCompareScene() {
  // 처음 한 번만 만든다. 다시 그릴 때마다 만들면 자정을 넘길 때 기준일이 중간에 바뀔 수 있다
  const [groups] = useState(() => mergeIdenticalDrafts(buildDemoPlans()))
  const { draft, planTypes } = groups[0]
  // 3개월 안에 해가 바뀌면 달 이름에 연도를 붙인다(PlanDetail과 같은 규칙)
  const withYear = new Set(draft.months.map((month) => month.month.slice(0, 4))).size > 1

  return (
    <div className="grid gap-section">
      <PlanTypeSelector
        groups={groups}
        selectedType={planTypes[0]}
        onSelect={() => {}}
        isBusy={false}
      />
      <div data-demo-focus="plan-summary">
        <PlanSummary
          draft={draft}
          typeNames={PLAN_TYPE_LABELS[planTypes[0]]}
          serviceNames={DEMO_SERVICE_NAMES}
          withYear={withYear}
        />
      </div>
      <DataAsOf value={draft.dataAsOf} />
    </div>
  )
}
