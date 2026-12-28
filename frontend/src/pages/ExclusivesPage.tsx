import { PageSeo } from '@/components/common/PageSeo'
import { PageTitle } from '@/components/common/PageTitle'
import { ExclusivesScreen } from '@/features/exclusives/components/ExclusivesScreen'

/**
 * SCR-03 서비스별 독점 목록(`/exclusives`, 공개). 서비스별 독점 목록 API(Task 078)에 연결된 화면이다(Task 079).
 * 화면 조립은 features/exclusives에 있고, 이 파일은 연결만 한다(pages는 얇게, frontend.md).
 *
 * 이전: 독점 목록 API가 없던 동안 운영에서는 준비 중 화면(ComingSoon)을, 목업에서만 정적 샘플을 보였다. API 연결로 그 분기를 없앴다.
 */
export function ExclusivesPage() {
  return (
    <>
      <PageTitle name="독점 작품" />
      <PageSeo
        path="/exclusives"
        description="국내 OTT 중 한 곳에서만 구독으로 볼 수 있다고 확인된 영화와 드라마를 서비스별로 모았습니다."
      />
      <ExclusivesScreen />
    </>
  )
}
