import type {
  NewlyAvailableTitle,
  OttService,
  ServiceAvailability,
  TitleDetail,
  TitleSearchItem,
} from '@/api/generated/model'
import { getDemoDataAsOf } from '@/features/demo/data/persona'
import { DEMO_WISHES } from '@/features/demo/data/plans'
import { addDays, getTodayDateString } from '@/lib/dateUtils'

/*
 * 데모 2~4번 장면(홈·검색·작품 상세)의 작품 예시다. 제목·TMDB ID·포스터 경로는 실제 값이고,
 * 제공 현황과 순위는 만든 날(2026-12-28)의 모습을 옮긴 예시라 지금과 다를 수 있다.
 * 포스터 그림은 TMDB 이미지 서버에서 받는다(우리 서버 요청 없음). 못 받으면 PosterImage의 대체 표시가 보인다.
 */

// 서비스 목록 API(listOttServices)의 응답과 같은 7곳
export const DEMO_OTT_SERVICES: OttService[] = [
  { code: 'NETFLIX', name: '넷플릭스', logoPath: '/rK1KljqmbvO9HQa1PBFLILWah72.png' },
  { code: 'DISNEY_PLUS', name: '디즈니+', logoPath: '/5eZ872CghnHFLB1j8grszbrx0dx.png' },
  { code: 'APPLE_TV_PLUS', name: '애플 TV+', logoPath: '/9icYBfYFcwgCbky5VdGUIKJ4C5i.png' },
  { code: 'TVING', name: '티빙', logoPath: '/w4ov8Zx73eu2TjHsDs5EmiuYKA4.png' },
  { code: 'WAVVE', name: '웨이브', logoPath: '/mh1vBeclG7Eq15TjRnmyustqp3v.png' },
  { code: 'WATCHA', name: '왓챠', logoPath: '/ppQIS7UMtBwJSspSoGqDR8wO1Gr.png' },
  { code: 'COUPANG_PLAY', name: '쿠팡플레이', logoPath: '/bP0TPAhxmSdIthEWbzdI1NQB4C2.png' },
].map((service, index) => ({
  ...(service as Pick<OttService, 'code' | 'name' | 'logoPath'>),
  ottServiceId: index + 1,
  displayOrder: index + 1,
  dataQuality: service.code === 'COUPANG_PLAY' ? 'INSUFFICIENT' : 'NORMAL',
}))

const COUPANG_PLAY_ID = 7

/** 볼 수 있는 서비스 ID로 7곳의 제공 상태를 만든다. 쿠팡플레이는 데이터가 부족해 "없음"이라고 하지 않고 "모름"으로 둔다. */
export function toAvailabilities(availableIds: number[]): ServiceAvailability[] {
  return DEMO_OTT_SERVICES.map(({ ottServiceId }) => ({
    ottServiceId,
    status: availableIds.includes(ottServiceId)
      ? 'AVAILABLE'
      : ottServiceId === COUPANG_PLAY_ID
        ? 'UNKNOWN'
        : 'NOT_AVAILABLE',
  }))
}

// 작품 한 줄: [구분, TMDB ID, 제목, 연도, 포스터 경로, 볼 수 있는 서비스 ID]
type TitleRow = [TitleSearchItem['mediaType'], number, string, number, string, number[]]
const toTitle = ([
  mediaType,
  tmdbId,
  title,
  releaseYear,
  posterPath,
  availableIds,
]: TitleRow): TitleSearchItem => ({
  mediaType,
  tmdbId,
  title,
  releaseYear,
  posterPath,
  availabilities: toAvailabilities(availableIds),
})

// ----- 2번 홈 -----
const POPULAR_ROWS: TitleRow[] = [
  ['tv', 256726, '천천히 강렬하게', 2026, '/5SzLNVXBqpukDEwYkkocXZy8dd.jpg', [1]],
  ['movie', 1579433, '크로스 2', 2026, '/ym2DZMaUA9slGG18LGN7OfvbXeV.jpg', [1]],
  ['movie', 1058424, '호프', 2026, '/ptqlN6mDIAqJjVA86J5eOoG82zc.jpg', [1]],
  ['tv', 276161, '참교육', 2026, '/44iAuz8HkEDCOxjBmF4oogaXjnI.jpg', [1]],
  ['tv', 303745, '나의 유죄인간', 2026, '/skZsbkeVQzZ2Pu2xtgulvP15Y7G.jpg', [4]],
  ['tv', 279246, '재혼 황후', 2026, '/9mVhSAIZERTDw7dWbbGuJegCDjl.jpg', [2]],
  ['tv', 296206, '김부장', 2026, '/eKJNWq4akdrviR9qEF6xPhzKQU.jpg', [1]],
  ['tv', 219246, '폭싹 속았수다', 2025, '/koMkV9qm0PEZHDmX5dRpBpMH1FY.jpg', [1]],
  ['tv', 293607, '100일의 거짓말', 2026, '/wf7l8ZfGGkOKcQGF3Htt5DDhBxD.jpg', [1, 4]],
]
export const DEMO_POPULAR_TITLES = POPULAR_ROWS.map(toTitle)

// 앞 숫자는 며칠 전에 확인됐는지, RELEASE는 막 공개된 작품이라는 뜻이다
const ARRIVAL_ROWS: [number, NewlyAvailableTitle['arrivalType'], TitleRow][] = [
  [2, 'RELEASE', ['tv', 302986, '너의 그라운드', 2026, '/qa3hmudk5UR6ydwwpikMEdhEfeE.jpg', [4, 5]]],
  [4, 'ARRIVAL', ['tv', 286506, '백화살', 2026, '/xXuMoFtY9zcaGy54Gqc2nKRJhue.jpg', [4, 5]]],
  [
    4,
    'ARRIVAL',
    ['tv', 330388, '귀신 잡는 해병대', 2026, '/mXI38NeBz3c3ZjSUTMYfu2dwWqT.jpg', [5, 6]],
  ],
  [
    4,
    'ARRIVAL',
    ['tv', 327493, '우리가 사귀어도 괜찮을까', 2026, '/k4M1vxQZSuv8vmjAJcEuHYFEyPx.jpg', [4, 5, 6]],
  ],
  [
    9,
    'RELEASE',
    ['movie', 1619544, '폭망 버스데이 투 유', 2026, '/8EuQa6PTrFB1zniPoWeftZTcJgO.jpg', [1]],
  ],
  [9, 'RELEASE', ['tv', 346145, '그림자 사기꾼', 2026, '/2jGg93yyvWmqTrBpDnULJiHkVQQ.jpg', [1]]],
]
export function getDemoNewArrivals(now: Date = new Date()): NewlyAvailableTitle[] {
  const today = getTodayDateString(now)
  return ARRIVAL_ROWS.map(([daysAgo, arrivalType, row]) => ({
    title: toTitle(row),
    ottServiceId: row[5][0],
    arrivalType,
    availableSince: addDays(today, -daysAgo),
  }))
}

// ----- 3번 검색 -----
export const DEMO_SEARCH_QUERY = '오징어 게임'
const SQUID_POSTER = '/yACIAqAkSLkX4coHafpyLWAtQjw.jpg'
const SEARCH_ROWS: TitleRow[] = [
  ['tv', DEMO_WISHES.squidS2.tmdbId, '오징어 게임', 2021, SQUID_POSTER, [1]],
  ['tv', 204082, '오징어 게임: 더 챌린지', 2023, '/8AfJrS6yxk9X0be0WBdTzDOhy1A.jpg', [1]],
  ['movie', 1504735, '오징어 게임 이야기', 2025, '/7RrpuI4KAbwUw8XpCYvsMoMQzVG.jpg', [1]],
  [
    'movie',
    1214667,
    '오징어 게임: 더 챌린지 메이킹',
    2023,
    '/73vGRE3qpt1Ifb83uDv9JK6vQEB.jpg',
    [1],
  ],
]
export const DEMO_SEARCH_RESULTS = SEARCH_ROWS.map(toTitle)

// ----- 4번 작품 상세 -----
const toSquidSeason = (
  seasonNumber: number,
  episodeCount: number,
  airYear: number,
  minutes: number,
) => ({
  seasonNumber,
  name: `시즌 ${seasonNumber}`,
  episodeCount,
  airYear,
  totalRuntimeMin: minutes,
  isRuntimeEstimated: false,
  availabilities: toAvailabilities([1]),
})
export function getDemoDetail(now: Date = new Date()): TitleDetail {
  return {
    mediaType: 'tv',
    tmdbId: DEMO_WISHES.squidS2.tmdbId,
    title: '오징어 게임',
    originalTitle: '오징어 게임',
    posterPath: SQUID_POSTER,
    overview:
      '거액의 상금이 걸린 의문의 서바이벌에 참가한 사람들이 목숨을 걸고 어린 시절의 놀이에 도전하는 이야기다.',
    overviewLang: 'ko',
    genres: ['드라마', '미스터리', '액션&어드벤처'],
    releaseDate: '2021-09-17',
    runtimeMin: null,
    isRuntimeEstimated: false,
    cast: [],
    availabilities: toAvailabilities([1]),
    // 시즌 2·3의 시간은 찜 목록·플랜과 같은 값을 읽는다
    seasons: [
      toSquidSeason(1, 9, 2021, 485),
      toSquidSeason(2, 7, 2024, DEMO_WISHES.squidS2.minutes),
      toSquidSeason(3, 6, 2025, DEMO_WISHES.squidS3.minutes),
    ],
    dataAsOf: getDemoDataAsOf(now),
  }
}

// ----- 6번 찜 목록의 포스터(TMDB ID로 찾는다) -----
export const DEMO_POSTERS: Record<number, string> = {
  [DEMO_WISHES.squidS2.tmdbId]: SQUID_POSTER,
  [DEMO_WISHES.hospitalS1.tmdbId]: '/zy0FJYPsKkfOrZG5r5lFtTIx1up.jpg',
  [DEMO_WISHES.hunt.tmdbId]: '/Dyc3aCm3F4h8dXr4V5fnIopiyE.jpg',
  [DEMO_WISHES.parasite.tmdbId]: '/jjHccoFjbqlfr4VGLVLT7yek0Xn.jpg',
  [DEMO_WISHES.exhuma.tmdbId]: '/tw0i3kkmOTjDjGFZTLHKhoeXVvA.jpg',
  [DEMO_WISHES.casinoS1.tmdbId]: '/b7wLXWOdeyz3gWnfN5h9OI3cb4o.jpg',
  [DEMO_WISHES.gloryS2.tmdbId]: '/v2PhLwwWkeodAuF1ePtlIn5m2VI.jpg',
  [DEMO_WISHES.burning.tmdbId]: '/AlKlezuaJkP2lDEWbJxYv47GeDf.jpg',
  [DEMO_WISHES.anna.tmdbId]: '/srwmWw5efuIWmKOUM9wIvX7QLve.jpg',
}
