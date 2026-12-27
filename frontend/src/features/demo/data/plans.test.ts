import { describe, expect, it } from 'vitest'
import {
  DEMO_MONTHLY_BUDGET,
  DEMO_MONTHLY_WATCH_MINUTES,
  getDemoMonths,
} from '@/features/demo/data/persona'
import { buildDemoPlans, DEMO_WISHES } from '@/features/demo/data/plans'

describe('데모 플랜 예시 데이터', () => {
  const plans = buildDemoPlans(new Date('2026-12-28T03:00:00Z'))

  it('화면에 보이는 세 플랜의 비용·절감액·작품 수가 배정과 맞는다', () => {
    expect(
      plans.map((p) => [p.planType, p.totalCost, p.savedAmount, p.scheduledCount, p.mustCompleted]),
    ).toEqual([
      ['RECOMMENDED', 58_300, 76_100, 9, 3],
      ['SAVER', 44_800, 89_600, 8, 3],
      ['SIMPLE', 48_400, 86_000, 7, 3],
    ])
  })

  it.each(plans)('$planType: 합계와 제약이 서로 맞는다', (plan) => {
    const assignments = plan.months.flatMap((month) => month.assignments)
    // 1. 비용: 상품 요금 합 = 달 비용, 달 비용 합 = 총비용, 달마다 예산 안
    for (const month of plan.months) {
      expect(month.products.reduce((sum, p) => sum + p.appliedPrice, 0)).toBe(month.cost)
      expect(month.cost).toBeLessThanOrEqual(DEMO_MONTHLY_BUDGET)
      // 2. 시청 시간 안이고, 그 달에 구독한 OTT에서만 본다
      const minutes = month.assignments.reduce((sum, a) => sum + a.watchMin, 0)
      expect(minutes).toBeLessThanOrEqual(DEMO_MONTHLY_WATCH_MINUTES)
      const subscribed = month.products.flatMap((p) => p.ottServiceIds)
      for (const a of month.assignments) expect(subscribed).toContain(a.ottServiceId)
    }
    expect(plan.months.reduce((sum, month) => sum + month.cost, 0)).toBe(plan.totalCost)
    // 3. 절감액 = 전체 구독 비용 − 총비용
    expect(plan.savedAmount).toBe(plan.allSubscribeCost - plan.totalCost)
    // 4. 찜한 작품은 배정됐거나 남았거나 둘 중 하나에 정확히 한 번 나온다
    const ids = [...assignments, ...plan.unscheduled].map((item) => item.planItemId)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(Object.keys(DEMO_WISHES).length)
    expect(plan.totalCount).toBe(ids.length)
  })

  it('달은 한국 시간 기준 이번 달부터 3개월이고 해를 넘긴다', () => {
    // UTC로는 11월 30일이지만 한국은 12월 1일이다
    expect(getDemoMonths(new Date('2026-11-30T15:30:00Z'))).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
    ])
  })
})
