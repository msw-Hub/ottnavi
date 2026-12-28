import { addDays, getTodayDateString } from '@/lib/dateUtils'

/*
 * 데모 이야기의 주인공과 여러 장면이 함께 쓰는 예시 값이다. 장면마다 숫자가 어긋나지 않게 한 곳에서만 정한다.
 * 요금·러닝타임·제공 현황은 화면 확인용 예시이며 실제와 다를 수 있다(mocks/fixtures의 값을 옮겨 왔다).
 */

// 아직 아무 OTT도 구독하지 않은 사용자다(그래서 세 플랜의 비용이 요금 합계와 그대로 같다)
export const DEMO_MONTHLY_BUDGET = 30_000 // 원
export const DEMO_MONTHLY_WATCH_MINUTES = 1_200 // 20시간

export type DemoServiceKey = 'NETFLIX' | 'DISNEY' | 'TVING' | 'WATCHA'

// 데모 플랜에 나오는 OTT와 계산에 쓰는 요금제. id는 서비스 목록 API의 ottServiceId와 같다
export const DEMO_SERVICES: Record<
  DemoServiceKey,
  { id: number; name: string; productId: number; productName: string; price: number }
> = {
  NETFLIX: {
    id: 1,
    name: '넷플릭스',
    productId: 101,
    productName: '넷플릭스 스탠다드',
    price: 13_500,
  },
  DISNEY: {
    id: 2,
    name: '디즈니+',
    productId: 102,
    productName: '디즈니+ 스탠다드',
    price: 9_900,
  },
  TVING: { id: 4, name: '티빙', productId: 104, productName: '티빙 스탠다드', price: 13_500 },
  WATCHA: { id: 6, name: '왓챠', productId: 106, productName: '왓챠 베이직', price: 7_900 },
}

/** 서비스 ID → 이름. 플랜 부품(PlanSummary 등)이 받는 모양이다. */
export const DEMO_SERVICE_NAMES = new Map(
  Object.values(DEMO_SERVICES).map((service) => [service.id, service.name]),
)

/** 한국 시간 기준 이번 달에서 offset달 뒤(음수면 앞)를 'YYYY-MM'으로 돌려준다(0이면 이번 달). */
export function getDemoMonth(offset: number, now: Date = new Date()): string {
  const [year, month] = getTodayDateString(now).split('-').map(Number)
  // 0년 1월부터 센 달 수로 바꿔 더한다. 해가 바뀌는 앞뒤 어느 쪽으로도 계산이 같다
  const monthCount = year * 12 + (month - 1) + offset
  return `${Math.floor(monthCount / 12)}-${String((monthCount % 12) + 1).padStart(2, '0')}`
}

/**
 * 플랜이 다루는 3개월(예: 12월이면 12월, 다음 해 1월, 2월).
 * 날짜를 고정하지 않는 이유: 고정하면 몇 달 뒤 방문자에게 지난달 계획이 보인다.
 */
export function getDemoMonths(now: Date = new Date()): [string, string, string] {
  return [getDemoMonth(0, now), getDemoMonth(1, now), getDemoMonth(2, now)]
}

/** 'YYYY-MM' → '1월'. 말풍선과 메일 글에 쓴다. */
export function toMonthName(month: string): string {
  return `${Number(month.slice(5))}월`
}

/** 데이터 기준일(예시). 실제 서비스처럼 전날 모은 데이터로 계산한 모습을 보인다. */
export function getDemoDataAsOf(now: Date = new Date()): string {
  return addDays(getTodayDateString(now), -1)
}
