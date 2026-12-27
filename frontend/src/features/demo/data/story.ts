import type { PlanChangeHistoryEntry, PlanMonth } from '@/api/generated/model'
import { DEMO_SERVICES, getDemoMonth, toMonthName } from '@/features/demo/data/persona'
import { buildDemoPlans } from '@/features/demo/data/plans'
import { addDays } from '@/lib/dateUtils'
import { formatMinutes } from '@/lib/format'
import { josa, withJosa } from '@/lib/josa'

/*
 * 추천형 플랜을 저장한 뒤의 이야기다(10번 알림 메일, 11번 변경 내역). 금액과 작품은 9번 장면의 플랜에서 읽는다.
 *
 * 줄거리: 첫 달에 계획한 5편을 다 봤고, 다음 달 1일에 다시 계산할 때 '버닝'이 왓챠에서 빠져 있었다.
 * 그래서 셋째 달의 왓챠가 빠지고, 새로 계산에 들어온 넷째 달에 '더 글로리 시즌 2'가 들어간다.
 * 바뀐 배정도 plans.ts와 같은 방법(PRD 5.4 규칙으로 가능한 조합을 모두 비교)으로 고른 추천형 결과다.
 */

// 저장하는 플랜은 추천형이다
const getSavedPlan = (now: Date) => buildDemoPlans(now)[0]

const toItemName = (item: { title: string; seasonNumber: number | null }) =>
  item.seasonNumber === null ? item.title : `${item.title} 시즌 ${item.seasonNumber}`

/** 알림 메일 한 통에 들어가는 내용. */
export interface DemoMail {
  id: 'saved' | 'monthly' // 저장 직후 메일 / 매월 1일 메일
  when: string // 언제 오는 메일인지
  subject: string
  heading: string
  intro: string
  monthCost: number // 그 달 구독료(원)
  products: { productId: number; name: string; price: number }[]
  watches: { name: string; detail: string }[] // 그 달에 볼 작품과 시간
  buttonLabel: string
}

const toMailMonth = (month: PlanMonth) => ({
  monthCost: month.cost,
  products: month.products.map((product) => ({
    productId: product.productId,
    name: product.productName,
    price: product.appliedPrice,
  })),
  watches: month.assignments.map((item) => ({
    name: toItemName(item),
    detail: formatMinutes(item.watchMin),
  })),
})

// 서비스 이름을 "넷플릭스, 티빙"처럼 잇는다
function getServiceNames(month: PlanMonth): string {
  const ids = month.products.flatMap((product) => product.ottServiceIds)
  return Object.values(DEMO_SERVICES)
    .filter((service) => ids.includes(service.id))
    .map((service) => service.name)
    .join(', ')
}

/** 메일 두 통: 저장 직후의 이번 달 구독 안내와, 다음 달 1일의 재계산 안내. */
export function buildDemoMails(now: Date = new Date()): DemoMail[] {
  const [firstMonth, secondMonth] = getSavedPlan(now).months
  const secondName = toMonthName(secondMonth.month)
  return [
    {
      id: 'saved',
      when: '플랜을 저장한 직후',
      subject: `[OTT내비] 이번 달에는 ${withJosa(getServiceNames(firstMonth), '을/를')} 구독하세요`,
      heading: '이번 달 구독 안내',
      intro: '저장하신 추천형 플랜에 따라 이번 달에 구독할 서비스와 볼 작품을 알려 드려요.',
      ...toMailMonth(firstMonth),
      buttonLabel: '내 플랜 보기',
    },
    {
      id: 'monthly',
      when: `매월 1일 (${secondName} 1일 예시)`,
      subject: `[OTT내비] ${secondName} 구독 플랜이 다시 계산됐어요`,
      heading: `${secondName} 플랜 안내`,
      intro: '최신 제공 정보로 다시 계산했어요. 이번 달 구독은 그대로이고, 다음 달부터 달라져요.',
      ...toMailMonth(secondMonth),
      buttonLabel: '변경 내역 보기',
    },
  ]
}

/** 변경 내역 한 건. 바뀌기 전 값은 저장한 플랜(9번 장면)의 셋째 달이다. */
export function buildDemoChange(now: Date = new Date()): PlanChangeHistoryEntry {
  const plan = getSavedPlan(now)
  const [firstMonth, secondMonth, thirdMonth] = plan.months
  const { WATCHA, NETFLIX } = DEMO_SERVICES
  const fourthMonth = getDemoMonth(3, now)

  // 1. 셋째 달: 왓챠에서 보려던 작품이 없어져 왓챠 구독이 빠진다
  const lost = thirdMonth.assignments.find((item) => item.ottServiceId === WATCHA.id)!
  const remaining = thirdMonth.products.filter((product) => product.productId !== WATCHA.productId)
  // 2. 넷째 달: 시간이 모자라 남겨 두었던 작품이 들어온다
  const added = plan.unscheduled.find((item) => item.reason === 'TIME')!

  const watchedCount = firstMonth.assignments.length
  const thirdName = toMonthName(thirdMonth.month)
  const changedDate = `${secondMonth.month}-01`
  return {
    changeId: 1,
    changedAt: `${changedDate}T04:10:00+09:00`,
    planType: plan.planType,
    summary: `${thirdName} 구독에서 왓챠가 빠졌어요`,
    reasons: [
      {
        reasonType: 'TITLE_LEFT_SERVICE',
        description: `'${toItemName(lost)}'${josa(toItemName(lost), '을/를')} 왓챠에서 볼 수 있는지 확인되지 않아요`,
      },
      {
        reasonType: 'MARKED_WATCHED',
        description: `'${toItemName(firstMonth.assignments[0])}' 외 ${watchedCount - 1}편을 다 봤음으로 체크해서 계산에서 뺐어요`,
      },
    ],
    monthChanges: [
      {
        month: thirdMonth.month,
        isConfirmed: false,
        previousProducts: thirdMonth.products,
        currentProducts: remaining,
        previousCost: thirdMonth.cost,
        currentCost: remaining.reduce((sum, product) => sum + product.appliedPrice, 0),
      },
      {
        month: fourthMonth,
        isConfirmed: false,
        previousProducts: [],
        currentProducts: [
          {
            productId: NETFLIX.productId,
            ottServiceIds: [NETFLIX.id],
            productName: NETFLIX.productName,
          },
        ],
        previousCost: null, // 저장한 플랜에 없던 달
        currentCost: NETFLIX.price,
      },
    ],
    titleChanges: [
      {
        changeType: 'REMOVED',
        title: lost.title,
        seasonNumber: lost.seasonNumber,
        previous: { month: thirdMonth.month, ottServiceId: WATCHA.id },
        current: null,
      },
      {
        changeType: 'ADDED',
        title: added.title,
        seasonNumber: added.seasonNumber,
        previous: null,
        current: { month: fourthMonth, ottServiceId: NETFLIX.id },
      },
    ],
    dataAsOf: addDays(changedDate, -1),
  }
}
