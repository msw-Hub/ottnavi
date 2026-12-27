import { PageSeo } from '@/components/common/PageSeo'
import { PageTitle } from '@/components/common/PageTitle'
import { RankingScreen } from '@/features/home/components/RankingScreen'

/** 랭킹(`/ranking`, 공개, 홈 1차안). 서비스별 인기 순위와 찜 많은 작품. 기준은 ?sort=, 서비스는 ?service=로 받는다. */
export function RankingPage() {
  return (
    <>
      <PageTitle name="랭킹" />
      <PageSeo
        path="/ranking"
        description="최근 한국 작품의 OTT 서비스별 인기 순위와 이용자가 많이 찜한 작품을 보여 줍니다. 작품마다 구독으로 볼 수 있다고 확인된 서비스를 함께 표시합니다."
      />
      <RankingScreen />
    </>
  )
}
