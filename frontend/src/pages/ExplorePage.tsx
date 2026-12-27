import { PageSeo } from '@/components/common/PageSeo'
import { PageTitle } from '@/components/common/PageTitle'
import { ExploreScreen } from '@/features/home/components/ExploreScreen'

/** 탐색(`/explore`, 공개, 홈 1차안). 이름 검색·장르 칩·결과 바둑판. 고른 값은 ?q=, ?type=, ?genre=, ?view=로 받는다. */
export function ExplorePage() {
  return (
    <>
      <PageTitle name="탐색" />
      <PageSeo
        path="/explore"
        description="장르나 작품 제목으로 영화와 드라마를 찾고, 국내 OTT 7곳 중 어디에서 구독으로 볼 수 있는지 확인합니다."
      />
      <ExploreScreen />
    </>
  )
}
