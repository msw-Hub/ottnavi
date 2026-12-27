import { PageSeo } from '@/components/common/PageSeo'
import { PageTitle } from '@/components/common/PageTitle'
import { AboutScreen } from '@/features/about/components/AboutScreen'

/** SCR-04 About 화면(`/about`, 공개). 내용은 features/about이 맡고, 이 파일은 라우트에 연결만 한다. */
export function AboutPage() {
  return (
    <>
      <PageTitle name="서비스 소개" />
      <PageSeo
        path="/about"
        description="OTT내비는 찜한 작품, 월 예산, 월 시청 시간으로 3개월 OTT 구독 플랜을 계산하는 비영리 서비스입니다. 이용 방법과 데이터 출처를 소개합니다."
      />
      <AboutScreen />
    </>
  )
}
