import {
  getListNewlyAvailableTitlesQueryKey,
  getListPopularityRankingsQueryKey,
} from '@/api/generated/catalog/catalog'
import { getListOttServicesQueryKey } from '@/api/generated/product/product'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import {
  DEMO_OTT_SERVICES,
  DEMO_POPULAR_TITLES,
  getDemoNewArrivals,
} from '@/features/demo/data/catalog'
import { getDemoDataAsOf } from '@/features/demo/data/persona'
import { NewArrivalsRail, PopularRail } from '@/features/home/components/HomeRails'
import { DEFAULT_POPULARITY_NOTICE } from '@/features/home/homeDisplay'
import { POPULAR_RANKING_LIMIT } from '@/features/home/hooks/useHomeLists'
import { useOttServices } from '@/hooks/useOttServices'
import { getMockRequestParams } from '@/lib/mockScenario'

// HomeRails의 NEW_ARRIVALS_LIMIT과 같은 값(그 파일이 내보내지 않는다). 다르면 줄이 "불러오는 중"으로 남아 테스트가 잡는다
const NEW_ARRIVALS_LIMIT = 20

function getEntries(): [readonly unknown[], unknown][] {
  const popularParams = { period: 'TODAY', limit: POPULAR_RANKING_LIMIT } as const
  const dataAsOf = getDemoDataAsOf()
  return [
    [getListOttServicesQueryKey(), DEMO_OTT_SERVICES],
    [
      [...getListPopularityRankingsQueryKey(popularParams), getMockRequestParams()],
      {
        period: 'TODAY',
        ottServiceId: null,
        snapshotDate: dataAsOf,
        daysCounted: 1,
        notice: DEFAULT_POPULARITY_NOTICE,
        items: DEMO_POPULAR_TITLES.map((title, index) => ({ rank: index + 1, title })),
      },
    ],
    [
      [
        ...getListNewlyAvailableTitlesQueryKey({ limit: NEW_ARRIVALS_LIMIT }),
        getMockRequestParams(),
      ],
      { dataAsOf, items: getDemoNewArrivals() },
    ],
  ]
}

function HomeRailsPreview() {
  const servicesQuery = useOttServices()
  return (
    <div className="grid gap-section">
      {/* min-w-0: 가로로 긴 작품 줄이 칸을 밀어내지 않고 줄 안에서 넘치게 한다 */}
      <div data-demo-focus="popular" className="min-w-0">
        <PopularRail servicesQuery={servicesQuery} />
      </div>
      <div data-demo-focus="new-arrivals" className="min-w-0">
        <NewArrivalsRail servicesQuery={servicesQuery} />
      </div>
    </div>
  )
}

/** 2번 장면: 홈. 실제 홈의 인기 순위 줄과 새로 볼 수 있게 된 작품 줄이다. */
export function HomeScene() {
  return (
    <DemoQueryProvider getEntries={getEntries}>
      <HomeRailsPreview />
    </DemoQueryProvider>
  )
}
