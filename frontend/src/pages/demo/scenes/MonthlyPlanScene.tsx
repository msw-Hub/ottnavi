import { useState } from 'react'
import { SaveIcon } from 'lucide-react'
import { DataAsOf } from '@/components/common/DataAsOf'
import { PageSection } from '@/components/common/PageSection'
import { Button } from '@/components/ui/button'
import { DEMO_SERVICE_NAMES } from '@/features/demo/data/persona'
import { buildDemoPlans } from '@/features/demo/data/plans'
import { PlanMonthCard } from '@/features/plan/components/PlanMonthCard'
import { UnscheduledList } from '@/features/plan/components/UnscheduledList'
import { PLAN_TYPE_LABELS } from '@/features/plan/planDisplay'

/**
 * 9번 장면: 달별 구독 계획. 8번에서 고른 추천형의 달별 카드·남은 작품·저장 버튼이다.
 * 달 카드와 남은 작품은 실제 부품이고, 저장 버튼은 플랜 화면이 따로 내보내지 않아 같은 모양으로 그렸다.
 */
export function MonthlyPlanScene() {
  const [plan] = useState(() => buildDemoPlans()[0])
  const withYear = new Set(plan.months.map((month) => month.month.slice(0, 4))).size > 1
  const [firstMonth, ...nextMonths] = plan.months

  return (
    <div className="grid gap-section">
      <PageSection headingId="demo-months-heading" title="달별 구독과 볼 작품">
        <div className="grid gap-4 lg:grid-cols-3">
          {/* 안쪽 grid: 카드가 칸 높이를 채워 세 카드의 아래쪽이 맞는다 */}
          <div data-demo-focus="first-month" className="grid">
            <PlanMonthCard
              month={firstMonth}
              serviceNames={DEMO_SERVICE_NAMES}
              withYear={withYear}
            />
          </div>
          <div data-demo-focus="next-months" className="grid gap-4 lg:col-span-2 lg:grid-cols-2">
            {nextMonths.map((month) => (
              <PlanMonthCard
                key={month.month}
                month={month}
                serviceNames={DEMO_SERVICE_NAMES}
                withYear={withYear}
              />
            ))}
          </div>
        </div>
      </PageSection>
      <UnscheduledList items={plan.unscheduled} />
      <div className="grid gap-4 md:justify-items-end">
        <Button
          type="button"
          size="lg"
          data-demo-focus="save-plan"
          className="h-12 w-full text-base md:w-auto md:px-6"
        >
          <SaveIcon aria-hidden="true" />
          {PLAN_TYPE_LABELS[plan.planType]} 플랜으로 저장하기
        </Button>
        <div className="justify-self-start">
          <DataAsOf value={plan.dataAsOf} />
        </div>
      </div>
    </div>
  )
}
