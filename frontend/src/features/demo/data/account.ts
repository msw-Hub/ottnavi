import type {
  ServicePrice,
  UserSettings,
  WishlistItem,
  WishlistItemList,
  WishlistPriority,
} from '@/api/generated/model'
import { DEMO_OTT_SERVICES, DEMO_POSTERS, toAvailabilities } from '@/features/demo/data/catalog'
import {
  DEMO_MONTHLY_BUDGET,
  DEMO_MONTHLY_WATCH_MINUTES,
  DEMO_SERVICES,
  getDemoDataAsOf,
} from '@/features/demo/data/persona'
import { DEMO_WISHES, WISH_KEYS, type DemoWish, type WishKey } from '@/features/demo/data/plans'

/*
 * 주인공의 설정·찜 목록·요금을 API 응답 모양으로 만든다(5~7번 장면). 값은 persona.ts·plans.ts에서 읽어
 * 플랜 장면(8·9번)과 숫자가 어긋나지 않게 한다.
 */

/** 내 설정. 주인공은 구독 중인 OTT가 없어 서비스별 이용 상태가 비어 있다(폼은 모두 "미구독"으로 보인다). */
export function buildDemoSettings(filled = { watchTime: true, budget: true }): UserSettings {
  return {
    isOnboardingDone: false, // true면 폼 아래에 알림 설정 링크가 붙는다. 처음 입력하는 장면이라 끈다
    subscriptions: [],
    monthlyBudget: filled.budget ? DEMO_MONTHLY_BUDGET : null,
    monthlyWatchMinutes: filled.watchTime ? DEMO_MONTHLY_WATCH_MINUTES : null,
    watchPreset: filled.watchTime ? 'CUSTOM' : null,
    isLowestPriceMode: false,
  }
}

function toWishlistItem(key: WishKey, priority: WishlistPriority): WishlistItem {
  const wish: DemoWish = DEMO_WISHES[key]
  return {
    wishlistItemId: WISH_KEYS.indexOf(key) + 1,
    mediaType: wish.mediaType,
    tmdbId: wish.tmdbId,
    title: wish.title,
    posterPath: DEMO_POSTERS[wish.tmdbId] ?? null,
    seasonNumber: wish.seasonNumber,
    seasonName: wish.seasonNumber === null ? null : `시즌 ${wish.seasonNumber}`,
    priority,
    requiredMin: wish.minutes,
    isRuntimeEstimated: false,
    availabilities: toAvailabilities(wish.services.map((service) => DEMO_SERVICES[service].id)),
    isWatchableNow: false, // 구독 중인 OTT가 없다
    watchedAt: null,
  }
}

/**
 * 찜 목록 11개. isPrioritySet이 false면 방금 찜한 "오징어 게임 시즌 2"가 아직 기본값(보고 싶음)인 모습이고,
 * true면 "꼭 볼 작품"으로 바꾼 뒤의 모습이다. 뒤의 모습이 플랜 계산에 쓰는 우선순위와 같다.
 */
export function buildDemoWishlist(isPrioritySet = true, now: Date = new Date()): WishlistItemList {
  const items = WISH_KEYS.map((key) =>
    toWishlistItem(key, key === 'squidS2' && !isPrioritySet ? 'WANT' : DEMO_WISHES[key].priority),
  )
  return {
    items,
    activeItemCount: items.length,
    maxActiveItemCount: 20,
    dataAsOf: getDemoDataAsOf(now),
  }
}

// 플랜에 나오지 않는 OTT의 요금(예시). 플랜에 나오는 4곳은 persona.ts의 값을 쓴다
const OTHER_PRODUCTS: Record<number, { productId: number; productName: string; price: number }> = {
  3: { productId: 103, productName: '애플 TV+', price: 6_500 },
  5: { productId: 105, productName: '웨이브 스탠다드', price: 10_900 },
  7: { productId: 107, productName: '쿠팡 와우 멤버십', price: 7_890 },
}

/** 요금 확인 화면의 서비스별 요금 7줄. */
export function buildDemoPrices(now: Date = new Date()): ServicePrice[] {
  const dataAsOf = getDemoDataAsOf(now)
  return DEMO_OTT_SERVICES.map(({ ottServiceId }) => {
    const product =
      Object.values(DEMO_SERVICES).find((service) => service.id === ottServiceId) ??
      OTHER_PRODUCTS[ottServiceId]
    return {
      ottServiceId,
      productId: product.productId,
      productName: product.productName,
      productType: 'SINGLE',
      ottServiceIds: [ottServiceId],
      isLowCost: false,
      isCalcCandidate: true,
      adminPrice: product.price,
      userPrice: null,
      appliedPrice: product.price,
      priceSource: 'ADMIN',
      subscriptionStatus: 'NOT_SUBSCRIBED',
      effectiveFrom: dataAsOf,
      lastVerifiedAt: `${dataAsOf}T10:00:00+09:00`,
    }
  })
}
