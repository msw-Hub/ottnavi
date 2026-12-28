import type {
  MediaType,
  PlanDraft,
  PlanType,
  UnscheduledReason,
  WishlistPriority,
} from '@/api/generated/model'
import {
  DEMO_MONTHLY_BUDGET,
  DEMO_MONTHLY_WATCH_MINUTES,
  DEMO_SERVICES,
  getDemoDataAsOf,
  getDemoMonths,
  type DemoServiceKey,
} from '@/features/demo/data/persona'

/*
 * 데모의 찜 11개와 플랜 3종이다. 8번(플랜 비교)과 9번(달별 계획) 장면이 함께 쓴다.
 *
 * 배정은 지어낸 것이 아니라 PRD 5.4 규칙(예산·시청 시간·시즌 순서·유형별 우선 기준)으로 가능한 구독 조합을 모두 견줘
 * 고른 결과다. 찜·요금·예산을 하나라도 바꾸면 아래 배정도 다시 계산해야 한다.
 * 합계(총비용·절감액·작품 수·점수)는 손으로 적지 않고 배정에서 계산해, 화면 숫자끼리 어긋나지 않게 한다.
 */

export interface DemoWish {
  tmdbId: number
  mediaType: MediaType
  title: string
  seasonNumber: number | null // 영화는 null
  priority: WishlistPriority
  minutes: number // 다 보는 데 걸리는 시간(분)
  services: DemoServiceKey[] // 볼 수 있는 OTT(제공 "있음"). 비어 있으면 확인된 정보가 없는 작품(모름)이다
}

const tv = (tmdbId: number, title: string, seasonNumber: number) =>
  ({ mediaType: 'tv', tmdbId, title, seasonNumber }) as const
const movie = (tmdbId: number, title: string) =>
  ({ mediaType: 'movie', tmdbId, title, seasonNumber: null }) as const

export const DEMO_WISHES = {
  squidS2: {
    ...tv(93405, '오징어 게임', 2),
    priority: 'MUST',
    minutes: 425,
    services: ['NETFLIX'],
  },
  squidS3: {
    ...tv(93405, '오징어 게임', 3),
    priority: 'MUST',
    minutes: 340,
    services: ['NETFLIX'],
  },
  hospitalS1: {
    ...tv(96102, '슬기로운 의사생활', 1),
    priority: 'MUST',
    minutes: 1080,
    services: ['NETFLIX', 'TVING'],
  },
  hunt: { ...movie(727340, '헌트'), priority: 'WANT', minutes: 125, services: ['NETFLIX'] },
  parasite: {
    ...movie(496243, '기생충'),
    priority: 'WANT',
    minutes: 132,
    services: ['TVING', 'WATCHA'],
  },
  exhuma: { ...movie(838209, '파묘'), priority: 'WANT', minutes: 134, services: ['TVING'] },
  casinoS1: { ...tv(112486, '카지노', 1), priority: 'WANT', minutes: 400, services: ['DISNEY'] },
  gloryS2: { ...tv(136283, '더 글로리', 2), priority: 'WANT', minutes: 450, services: ['NETFLIX'] },
  burning: { ...movie(491584, '버닝'), priority: 'MAYBE', minutes: 148, services: ['WATCHA'] },
  casinoS2: { ...tv(112486, '카지노', 2), priority: 'MAYBE', minutes: 400, services: ['DISNEY'] },
  anna: { ...tv(196268, '안나', 1), priority: 'MAYBE', minutes: 300, services: [] },
} satisfies Record<string, DemoWish>

export type WishKey = keyof typeof DEMO_WISHES
export const WISH_KEYS = Object.keys(DEMO_WISHES) as WishKey[]

// 한 플랜의 설계: 달마다 구독할 OTT와 볼 작품, 그리고 남은 작품과 이유
interface DemoPlanSpec {
  planType: PlanType
  months: { services: DemoServiceKey[]; watches: [WishKey, DemoServiceKey][] }[]
  unscheduled: [WishKey, UnscheduledReason][]
}

const PLAN_SPECS: DemoPlanSpec[] = [
  {
    planType: 'RECOMMENDED',
    months: [
      {
        services: ['NETFLIX', 'TVING'],
        watches: [
          ['squidS2', 'NETFLIX'],
          ['squidS3', 'NETFLIX'],
          ['hunt', 'NETFLIX'],
          ['parasite', 'TVING'],
          ['exhuma', 'TVING'],
        ],
      },
      { services: ['NETFLIX'], watches: [['hospitalS1', 'NETFLIX']] },
      {
        services: ['DISNEY', 'WATCHA'],
        watches: [
          ['casinoS1', 'DISNEY'],
          ['casinoS2', 'DISNEY'],
          ['burning', 'WATCHA'],
        ],
      },
    ],
    unscheduled: [
      ['gloryS2', 'TIME'],
      ['anna', 'UNKNOWN'],
    ],
  },
  {
    planType: 'SAVER',
    months: [
      {
        services: ['NETFLIX', 'WATCHA'],
        watches: [
          ['squidS2', 'NETFLIX'],
          ['squidS3', 'NETFLIX'],
          ['hunt', 'NETFLIX'],
          ['parasite', 'WATCHA'],
          ['burning', 'WATCHA'],
        ],
      },
      { services: ['NETFLIX'], watches: [['hospitalS1', 'NETFLIX']] },
      {
        services: ['DISNEY'],
        watches: [
          ['casinoS1', 'DISNEY'],
          ['casinoS2', 'DISNEY'],
        ],
      },
    ],
    unscheduled: [
      ['exhuma', 'BUDGET'],
      ['gloryS2', 'TIME'],
      ['anna', 'UNKNOWN'],
    ],
  },
  {
    planType: 'SIMPLE',
    months: [
      {
        services: ['NETFLIX', 'WATCHA'],
        watches: [
          ['squidS2', 'NETFLIX'],
          ['squidS3', 'NETFLIX'],
          ['hunt', 'NETFLIX'],
          ['parasite', 'WATCHA'],
          ['burning', 'WATCHA'],
        ],
      },
      { services: ['NETFLIX'], watches: [['hospitalS1', 'NETFLIX']] },
      { services: ['NETFLIX'], watches: [['gloryS2', 'NETFLIX']] },
    ],
    unscheduled: [
      ['exhuma', 'BUDGET'],
      ['casinoS1', 'BUDGET'],
      ['casinoS2', 'BUDGET'],
      ['anna', 'UNKNOWN'],
    ],
  },
]

// 점수에 더하는 값. 꼭 볼 작품은 점수가 아니라 mustCompleted로만 센다(PRD 5.4)
const SCORE_BY_PRIORITY: Record<WishlistPriority, number> = { MUST: 0, WANT: 2, MAYBE: 1 }

// 작품을 가리키는 공통 필드(배정·남은 작품이 함께 쓴다)
function toPlanItem(key: WishKey) {
  const { mediaType, tmdbId, title, seasonNumber, priority } = DEMO_WISHES[key]
  return {
    planItemId: WISH_KEYS.indexOf(key) + 1,
    mediaType,
    tmdbId,
    title,
    seasonNumber,
    priority,
  }
}

// 절감액의 기준: 찜한 작품을 볼 수 있는 OTT를 전부 3개월 내내 구독한 비용(PRD 11절 38번). 세 유형이 같은 값을 쓴다
function getAllSubscribeCost(): number {
  const services = new Set<DemoServiceKey>(WISH_KEYS.flatMap((key) => DEMO_WISHES[key].services))
  return [...services].reduce((sum, key) => sum + DEMO_SERVICES[key].price * 3, 0)
}

function buildPlan(spec: DemoPlanSpec, planId: number, now: Date): PlanDraft {
  const monthTexts = getDemoMonths(now)

  // 1. 달마다 구독 상품·비용·볼 작품을 만든다
  const months = spec.months.map(({ services, watches }, monthIndex) => ({
    monthIndex,
    month: monthTexts[monthIndex],
    isConfirmed: monthIndex === 0,
    cost: services.reduce((sum, key) => sum + DEMO_SERVICES[key].price, 0),
    products: services.map((key) => ({
      productId: DEMO_SERVICES[key].productId,
      productName: DEMO_SERVICES[key].productName,
      ottServiceIds: [DEMO_SERVICES[key].id],
      appliedPrice: DEMO_SERVICES[key].price,
      priceSource: 'ADMIN' as const,
    })),
    assignments: watches.map(([key, serviceKey]) => ({
      ...toPlanItem(key),
      ottServiceId: DEMO_SERVICES[serviceKey].id,
      watchMin: DEMO_WISHES[key].minutes,
      // 한 달 시청 시간(20시간)보다 긴 시즌이 없어 나눠 보는 작품은 없다
      segmentIndex: 1,
      segmentCount: 1,
      isContinuation: false,
    })),
  }))

  // 2. 배정에서 합계를 센다
  const watched = months.flatMap((month) => month.assignments)
  const totalCost = months.reduce((sum, month) => sum + month.cost, 0)
  const allSubscribeCost = getAllSubscribeCost()

  return {
    planId,
    planType: spec.planType,
    startMonth: monthTexts[0],
    algorithm: 'EXACT',
    monthlyBudget: DEMO_MONTHLY_BUDGET,
    monthlyWatchMinutes: DEMO_MONTHLY_WATCH_MINUTES,
    mustTotal: WISH_KEYS.filter((key) => DEMO_WISHES[key].priority === 'MUST').length,
    mustCompleted: watched.filter((item) => item.priority === 'MUST').length,
    scheduledCount: watched.length,
    totalCount: WISH_KEYS.length,
    score: watched.reduce((sum, item) => sum + SCORE_BY_PRIORITY[item.priority], 0),
    totalCost,
    allSubscribeCost,
    savedAmount: allSubscribeCost - totalCost,
    months,
    unscheduled: spec.unscheduled.map(([key, reason]) => ({ ...toPlanItem(key), reason })),
    dataAsOf: getDemoDataAsOf(now),
  }
}

/**
 * 플랜에서 새로 가입하는 횟수. 지난달에 없던 상품이 들어올 때마다 한 번으로 센다(PRD 5.4 간편형 기준).
 * 유형 카드에는 이 수가 보이지 않아, 간편형이 왜 간편한지 설명하는 글에 쓴다.
 */
export function countNewSubscriptions(plan: PlanDraft): number {
  return plan.months.reduce((count, month, index) => {
    const previousIds = (plan.months[index - 1]?.products ?? []).map((p) => p.productId)
    return count + month.products.filter((p) => !previousIds.includes(p.productId)).length
  }, 0)
}

/** 데모 플랜 3종(추천형·절약형·간편형)을 만든다. 달과 기준일만 접속한 날에 따라 바뀌고 나머지는 항상 같다. */
export function buildDemoPlans(now: Date = new Date()): PlanDraft[] {
  return PLAN_SPECS.map((spec, index) => buildPlan(spec, index + 1, now))
}
