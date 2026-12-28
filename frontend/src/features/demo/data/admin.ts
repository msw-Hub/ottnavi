import type {
  AdminNotificationSummary,
  AdminProduct,
  AdminProvider,
  AdminUserStats,
  AdminVisitorStats,
  ApplyOverviewDraftsResult,
  CollectExecution,
  CollectProgress,
  CollectStepCode,
  CollectStepProgress,
  OverviewCandidate,
  OverviewDraft,
} from '@/api/generated/model'
import { DEMO_SERVICES, getDemoMonth } from '@/features/demo/data/persona'
import { addDays, getTodayDateString } from '@/lib/dateUtils'

/*
 * 2부 관리자 장면(12~16번)의 예시 데이터다. 숫자·실패 사유·번역 작품은 모두 지어냈고 실제 운영 값이 아니다.
 * 날짜는 접속한 날에서 계산한다. 고정하면 몇 달 뒤 방문자에게 오래 멈춘 서비스처럼 보인다.
 */

const MINUTE = 60_000

const toIso = (time: number) => new Date(time).toISOString()

// ----- 12번 수집 -----

/** 12번 장면의 진행: 지난 이력만 → 오늘 수집 진행 중 → 오늘 수집 실패 → 다시 실행해 성공. 지점 순서와 같다. */
export type CollectStage = 'history' | 'running' | 'failed' | 'recovered'

export const FAILED_EXECUTION_ID = 204
export const RESTARTED_EXECUTION_ID = 205

// 매일 수집은 이 세 단계를 차례로 돈다(새 작품을 찾는 단계는 매주 수집에만 있다)
const DAILY_STEPS: CollectStepCode[] = ['MOVIE_DETAIL', 'TV_DETAIL', 'AVAILABILITY']

type StepValue = Pick<CollectStepProgress, 'status' | 'processedCount'> & { totalCount?: number }

function buildProgress(values: StepValue[]): CollectProgress {
  const steps = values.map(
    ({ status, processedCount, totalCount }, index): CollectStepProgress => ({
      step: DAILY_STEPS[index],
      status,
      processedCount,
      // 서버와 같은 규칙: 끝난 단계는 전체 수가 처리 수와 같고, 실패한 단계는 전체 수와 퍼센트를 내지 않는다
      totalCount: status === 'COMPLETED' ? processedCount : (totalCount ?? null),
      percent:
        status === 'COMPLETED'
          ? 100
          : status === 'PENDING'
            ? 0
            : totalCount
              ? Math.floor((processedCount / totalCount) * 100)
              : null,
      completedServiceCount: null,
      totalServiceCount: null,
    }),
  )
  return {
    totalStepCount: steps.length,
    completedStepCount: steps.filter((step) => step.status === 'COMPLETED').length,
    currentStep: steps.find((step) => step.status === 'RUNNING')?.step ?? null,
    steps,
  }
}

const buildDoneProgress = (counts: number[]) =>
  buildProgress(counts.map((processedCount) => ({ status: 'COMPLETED', processedCount })))

const EXECUTION_BASE = {
  tier: 'DAILY',
  failureReason: null,
  canRecover: false,
  canRestart: false,
  recalcTargetCount: null,
} as const

/** 수집 실행 이력(최근 것부터). 수집은 한 번에 하나만 돌아서, 다시 실행 버튼은 도는 수집이 없을 때만 있다. */
export function buildDemoExecutions(stage: CollectStage, now: Date): CollectExecution[] {
  // 1. 지난 사흘의 성공 이력
  const today = getTodayDateString(now)
  const past = [
    { executionId: 203, minutes: 17, counts: [1_236, 858, 3_105], changedCount: 11 },
    { executionId: 202, minutes: 16, counts: [1_231, 855, 3_092], changedCount: 6 },
    { executionId: 201, minutes: 18, counts: [1_228, 851, 3_080], changedCount: 14 },
  ].map(({ executionId, minutes, counts, changedCount }, index): CollectExecution => {
    const targetDate = addDays(today, -1 - index)
    const startedAt = Date.parse(`${targetDate}T03:17:00+09:00`)
    return {
      ...EXECUTION_BASE,
      executionId,
      targetDate,
      status: 'COMPLETED',
      startedAt: toIso(startedAt),
      endedAt: toIso(startedAt + minutes * MINUTE),
      processedCount: counts[0] + counts[1], // 두 상세 단계에서 저장한 작품 수
      changedCount,
      progress: buildDoneProgress(counts),
    }
  })
  if (stage === 'history') return past

  // 2. 오늘 수집. "지금"에서 거꾸로 계산해, 어느 시간에 열어도 앞날의 시각이 나오지 않게 한다
  const firstStart = now.getTime() - 40 * MINUTE
  const first = {
    ...EXECUTION_BASE,
    executionId: FAILED_EXECUTION_ID,
    targetDate: today,
    startedAt: toIso(firstStart),
  }
  if (stage === 'running') {
    return [
      {
        ...first,
        status: 'RUNNING',
        endedAt: null,
        processedCount: 1_760,
        changedCount: 0, // 바뀐 작품은 마지막 판정 단계에서 기록된다
        progress: buildProgress([
          { status: 'COMPLETED', processedCount: 1_240 },
          { status: 'RUNNING', processedCount: 520, totalCount: 860 },
          { status: 'PENDING', processedCount: 0 },
        ]),
      },
      ...past,
    ]
  }

  // 3. 도중에 실패. 다시 실행한 뒤에는 이 줄의 버튼이 사라진다(같은 날짜의 최신 실행이 아니게 된다)
  const failed: CollectExecution = {
    ...first,
    status: 'FAILED',
    endedAt: toIso(firstStart + 12 * MINUTE),
    processedCount: 1_850,
    changedCount: 0, // 판정 단계에 가기 전에 멈췄다
    failureReason: '외부 데이터의 응답이 늦어져 여러 번 다시 시도한 뒤 멈췄습니다.',
    canRestart: stage === 'failed',
    progress: buildProgress([
      { status: 'COMPLETED', processedCount: 1_240 },
      { status: 'FAILED', processedCount: 610 },
      { status: 'PENDING', processedCount: 0 },
    ]),
  }
  if (stage === 'failed') return [failed, ...past]

  // 4. 다시 실행한 수집이 성공
  const secondStart = firstStart + 18 * MINUTE
  return [
    {
      ...first,
      executionId: RESTARTED_EXECUTION_ID,
      status: 'COMPLETED',
      startedAt: toIso(secondStart),
      endedAt: toIso(secondStart + 17 * MINUTE),
      processedCount: 250, // 끝난 영화는 건너뛰고 드라마는 멈춘 곳(610)부터 이어 받는다
      changedCount: 9,
      progress: buildDoneProgress([0, 250, 3_110]),
    },
    failed,
    ...past,
  ]
}

// ----- 13번 제공처 매핑 -----

/** 아직 연결되지 않은 제공처의 이름(지어낸 예시). 티빙의 광고형 요금제로 연결한다. */
export const UNMAPPED_PROVIDER_NAME = 'TVING with Ads'

/** 제공처 목록. 화면의 "미매핑 먼저"처럼 할 일이 맨 위에 온다. isMapped면 그 줄을 연결한 뒤의 모습이다. */
export function buildDemoProviders(isMapped: boolean, now: Date = new Date()): AdminProvider[] {
  const today = getTodayDateString(now)
  const row = (
    providerId: number,
    tmdbName: string,
    ottServiceId: number | null,
    seenDaysAgo: number,
    tier: AdminProvider['tier'] = 'STANDARD',
  ): AdminProvider => ({
    providerId,
    tmdbName,
    ottServiceId,
    tier,
    firstSeenAt: `${addDays(today, -seenDaysAgo)}T03:21:00+09:00`,
    mappingState: 'MAPPED',
  })
  const { NETFLIX, DISNEY, TVING, WATCHA } = DEMO_SERVICES
  return [
    isMapped
      ? row(2901, UNMAPPED_PROVIDER_NAME, TVING.id, 1, 'AD')
      : { ...row(2901, UNMAPPED_PROVIDER_NAME, null, 1), mappingState: 'UNMAPPED' },
    row(8, 'Netflix', NETFLIX.id, 60),
    row(1796, 'Netflix Standard with Ads', NETFLIX.id, 60, 'AD'),
    row(337, 'Disney Plus', DISNEY.id, 60),
    row(1883, 'TVING', TVING.id, 60),
    row(97, 'Watcha', WATCHA.id, 60),
  ]
}

// ----- 14번 상품·요금 -----

/** 요금 이력을 열어 보는 상품. */
export const PRICED_PRODUCT = DEMO_SERVICES.TVING

/** 상품 목록. 단품 네 개의 지금 요금은 1부 플랜 계산에 쓴 값(persona.ts)이다. */
export function buildDemoProducts(now: Date = new Date()): AdminProduct[] {
  const verifiedAt = `${addDays(getTodayDateString(now), -6)}T10:00:00+09:00`
  const singles = Object.values(DEMO_SERVICES).map((service): AdminProduct => {
    const isPriced = service.productId === PRICED_PRODUCT.productId
    // 이력을 여는 상품만 지난 요금과 예정 요금을 더 갖는다. 예정 요금은 플랜이 다루는 석 달이 끝난 다음 달부터라
    // 1부의 플랜 금액과 부딪치지 않는다
    const prices = [
      ...(isPriced ? [{ monthlyPrice: 12_500, month: -14 }] : []),
      { monthlyPrice: service.price, month: -5 },
      ...(isPriced ? [{ monthlyPrice: 14_500, month: 3 }] : []),
    ]
    return {
      productId: service.productId,
      name: service.productName,
      productType: 'SINGLE',
      ottServiceIds: [service.id],
      isLowCost: false,
      isActive: true,
      prices: prices.map(({ monthlyPrice, month }, index) => ({
        priceId: service.productId * 10 + index,
        monthlyPrice,
        effectiveFrom: `${getDemoMonth(month, now)}-01`,
        lastVerifiedAt: verifiedAt,
      })),
    }
  })
  const bundle: AdminProduct = {
    productId: 201,
    name: '티빙·웨이브 묶음',
    productType: 'BUNDLE',
    ottServiceIds: [DEMO_SERVICES.TVING.id, 5],
    isLowCost: false,
    isActive: true,
    prices: [
      {
        priceId: 2010,
        monthlyPrice: 19_500, // 티빙만 쓰는 1부 플랜에서는 단품보다 비싸 고르지 않는다
        effectiveFrom: `${getDemoMonth(-5, now)}-01`,
        lastVerifiedAt: verifiedAt,
      },
    ],
  }
  return [...singles, bundle]
}

// ----- 15번 줄거리 번역 -----
// 작품과 줄거리는 모두 지어냈다. 실제 작품을 쓰면 "이 작품에 한국어 줄거리가 없다"는 틀린 정보가 된다

const LIGHTHOUSE = {
  titleId: 9101,
  mediaType: 'movie',
  title: '등대지기의 겨울',
  original:
    'A retired lighthouse keeper finds a letter washed ashore and sets out to return it to its owner before the last ferry of winter leaves.',
} as const
const BAKERY = {
  titleId: 9102,
  mediaType: 'tv',
  title: '새벽 세 시의 빵집',
  original:
    'Three strangers who cannot sleep meet every night at a small bakery and slowly begin to share the stories they have kept hidden.',
} as const
const RADIO = {
  titleId: 9103,
  mediaType: 'movie',
  title: '라디오 1987',
  original:
    'In 1987, a young radio engineer picks up a mysterious signal and follows it across the country with his best friend.',
} as const

/** 영어 줄거리만 있는 번역 후보. */
export const DEMO_CANDIDATES: OverviewCandidate[] = [LIGHTHOUSE, BAKERY, RADIO].map(
  ({ titleId, mediaType, title, original }, index) => ({
    titleId,
    mediaType,
    title,
    overview: original,
    wishlistCount: 3 - index,
    hasDraft: false,
  }),
)

/** 후보 목록에서 번역해 볼 첫 작품. */
export const FIRST_CANDIDATE_TITLE = LIGHTHOUSE.title
export const PASSED_DRAFT_ID = 'demo-passed'

/** 번역 초안 셋: 자동 검사 결과가 성공·주의·실패로 하나씩이다. 결과는 실제 검사 규칙에 걸리는 글로 맞췄다. */
export function buildDemoDrafts(now: Date): OverviewDraft[] {
  const common = {
    model: 'gemini-3.5-flash-lite',
    createdAt: toIso(now.getTime() - 5 * MINUTE),
    attempts: 1,
    isEdited: false,
  }
  return [
    {
      ...common,
      ...LIGHTHOUSE,
      draftId: PASSED_DRAFT_ID,
      translated:
        '은퇴한 등대지기가 바닷가에 떠밀려 온 편지를 발견하고, 겨울 마지막 배가 떠나기 전에 주인에게 돌려주려고 길을 나선다.',
      isGuardPassed: true,
      guardFailures: [],
      warnings: [],
    },
    {
      ...common,
      ...BAKERY,
      draftId: 'demo-warning',
      // 문장이 "~다"로 끝나지 않아 주의. "~합니다"는 "다"로 끝나 실제 검사에 걸리지 않으므로 "~해요"로 쓴다
      translated:
        '잠들지 못하는 세 사람이 매일 밤 작은 빵집에서 만나, 숨겨 온 이야기를 조금씩 나누기 시작해요.',
      isGuardPassed: true,
      guardFailures: [],
      warnings: ['STYLE_NOT_PLAIN'],
    },
    {
      ...common,
      ...RADIO,
      draftId: 'demo-failed',
      // 원문의 1987이 빠져서 실패
      translated:
        '젊은 라디오 기사가 수수께끼의 신호를 잡고, 단짝 친구와 함께 전국을 누비며 쫓는다.',
      isGuardPassed: false,
      guardFailures: ['NUMBER_MISSING'],
      warnings: [],
    },
  ]
}

/** 성공 초안 하나를 반영한 결과. */
export const DEMO_APPLY_RESULT: ApplyOverviewDraftsResult = {
  appliedCount: 1,
  skippedCount: 0,
  results: [
    { draftId: PASSED_DRAFT_ID, titleId: LIGHTHOUSE.titleId, outcome: 'APPLIED', reason: null },
  ],
}

// ----- 16번 모니터링 -----
// 실제 회원·방문자 수가 아니다. 예시임이 드러나게 어림수로 둔다

export function buildDemoUserStats(now: Date): AdminUserStats {
  return {
    totalUserCount: 100,
    todayNewUserCount: 2,
    monthNewUserCount: 20,
    activePlanUserCount: 60,
    notificationEnabledUserCount: 40,
    measuredAt: toIso(now.getTime()),
  }
}

export function buildDemoVisitorStats(now: Date): AdminVisitorStats {
  return {
    status: 'OK',
    todayVisitorCount: 30,
    yesterdayVisitorCount: 50,
    last7DaysVisitorCount: 200,
    last30DaysVisitorCount: 700,
    fetchedAt: toIso(now.getTime()),
  }
}

export function buildDemoNotificationSummary(now: Date = new Date()): AdminNotificationSummary {
  return {
    windowDays: 7,
    pendingCount: 1,
    sentCount: 40,
    failedCount: 0,
    latestSentAt: `${addDays(getTodayDateString(now), -1)}T09:05:00+09:00`,
  }
}
