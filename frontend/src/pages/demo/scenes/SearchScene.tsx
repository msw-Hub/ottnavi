import { useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { DataAsOf } from '@/components/common/DataAsOf'
import { Button } from '@/components/ui/button'
import {
  DEMO_OTT_SERVICES,
  DEMO_SEARCH_QUERY,
  DEMO_SEARCH_RESULTS,
} from '@/features/demo/data/catalog'
import { getDemoDataAsOf } from '@/features/demo/data/persona'
import { SearchResultCard } from '@/features/search/components/SearchResultCard'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

/**
 * 3번 장면: 작품 검색. 1번 지점은 검색어를 적은 모습, 2번부터는 결과가 나온 모습이다.
 * 검색창은 공통 TitleSearchForm과 같은 모양으로 따로 그렸다. 그 부품은 검색어를 주소의 ?q=에서만 읽는데, 데모 주소에는 step·point만 둔다.
 */
export function SearchScene({ point }: SceneViewProps) {
  const [dataAsOf] = useState(() => getDemoDataAsOf())
  return (
    <div className="grid gap-6">
      <div data-demo-focus="search-form" className="flex w-full max-w-xl items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            readOnly
            value={DEMO_SEARCH_QUERY}
            aria-label="작품 제목 검색"
            className="h-12 w-full min-w-0 rounded-lg border border-input bg-background pr-3 pl-10 text-base"
          />
        </div>
        <Button type="button" className="h-12 px-5 text-base">
          검색
        </Button>
      </div>

      {point === 1 ? (
        <p className="text-muted-foreground">검색하면 여기에 결과가 나와요.</p>
      ) : (
        <div data-demo-focus="search-results" className="grid gap-4">
          <h2 className="text-lg font-semibold">
            &ldquo;{DEMO_SEARCH_QUERY}&rdquo; 검색 결과 {DEMO_SEARCH_RESULTS.length}건
          </h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
            {DEMO_SEARCH_RESULTS.map((item) => (
              <li key={`${item.mediaType}-${item.tmdbId}`}>
                <SearchResultCard item={item} services={DEMO_OTT_SERVICES} />
              </li>
            ))}
          </ul>
          <DataAsOf value={dataAsOf} />
        </div>
      )}
    </div>
  )
}
