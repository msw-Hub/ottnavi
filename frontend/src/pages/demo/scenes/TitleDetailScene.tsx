import { useState } from 'react'
import { AvailableServiceBadges } from '@/components/common/AvailableServiceBadges'
import { DataAsOf } from '@/components/common/DataAsOf'
import { PosterImage } from '@/components/common/PosterImage'
import { ServiceStatusRow } from '@/components/common/ServiceStatusRow'
import { WishlistButton } from '@/components/common/WishlistButton'
import { DEMO_OTT_SERVICES, getDemoDetail } from '@/features/demo/data/catalog'
import { formatDate, formatMinutes } from '@/lib/format'
import { buildServiceStatusEntries } from '@/lib/serviceStatus'
import { getTmdbImageUrl } from '@/lib/tmdbImage'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

const PICKED_SEASON = 2 // 찜하는 시즌
const noop = () => {}

/**
 * 4번 장면: 작품 상세. 1번 지점은 제공 상태, 2번은 시즌 찜하기, 3번은 찜한 상태다.
 *
 * 실제 화면(TitleDetailContent)을 그대로 쓰지 않고 같은 모양으로 조립했다. 그 안의 시즌 구역은 로그인했을 때만 "찜함"을 보이는데,
 * 데모가 앱 전체의 로그인 상태를 바꾸면 안 되기 때문이다. 배지·제공 상태 표·찜 버튼은 실제 부품이다.
 * 제공 상태 표는 실제로는 접혀 있지만, 있음·없음·모름을 보여 주는 장면이라 펼쳐 둔다.
 */
export function TitleDetailScene({ point }: SceneViewProps) {
  const [detail] = useState(() => getDemoDetail())
  const entries = buildServiceStatusEntries(DEMO_OTT_SERVICES, detail.availabilities)
  const totalMinutes = detail.seasons.reduce((sum, season) => sum + season.totalRuntimeMin, 0)

  return (
    <article className="grid gap-section">
      <div className="grid grid-cols-[6rem_1fr] gap-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
        <PosterImage title={detail.title} posterUrl={getTmdbImageUrl(detail.posterPath, 'w500')} />
        <div className="grid min-w-0 content-start gap-3">
          <h2 className="text-2xl font-semibold">{detail.title}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">구분</dt>
            <dd>드라마</dd>
            <dt className="text-muted-foreground">첫 방영일</dt>
            <dd>{formatDate(detail.releaseDate)}</dd>
            <dt className="text-muted-foreground">장르</dt>
            <dd>{detail.genres.join(' · ')}</dd>
          </dl>
          {/* 좁은 화면은 제공 상태가 먼저 보이도록 줄거리를 뺀다 */}
          <p className="leading-relaxed max-sm:hidden">{detail.overview}</p>
        </div>
      </div>

      <section data-demo-focus="availability" className="grid gap-3">
        <h2 className="text-xl font-bold">서비스별 제공 상태</h2>
        <AvailableServiceBadges entries={entries} />
        <ServiceStatusRow entries={entries} />
      </section>

      <section className="grid gap-section-inner">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-xl font-bold">시즌별 제공처와 시청 시간</h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            시즌 {detail.seasons.length}개 · 총 {formatMinutes(totalMinutes)}
          </p>
        </div>
        <ul className="grid gap-3">
          {detail.seasons.map((season) => (
            <li
              key={season.seasonNumber}
              className="grid gap-1.5 rounded-lg border bg-card p-3 sm:p-4"
            >
              <div className="grid grid-cols-[1fr_auto] items-start gap-x-2">
                <h3 className="min-w-0 py-2.5 text-base leading-6 font-semibold">{season.name}</h3>
                <WishlistButton
                  targetName={season.name}
                  // 찜하면 처음에는 "보고 싶음"으로 담긴다(useWishlistItem의 기본값과 같다)
                  priority={season.seasonNumber === PICKED_SEASON && point >= 3 ? 'WANT' : null}
                  isPending={false}
                  onAdd={noop}
                  onChangePriority={noop}
                  onRemove={noop}
                  panelAlign="end"
                />
              </div>
              <p className="text-sm text-muted-foreground tabular-nums">
                {season.airYear}년 방영 · {season.episodeCount}회차 · 총{' '}
                {formatMinutes(season.totalRuntimeMin)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <DataAsOf value={detail.dataAsOf} />
    </article>
  )
}
