import { PageSeo } from '@/components/common/PageSeo'
import { PageTitle } from '@/components/common/PageTitle'
import { TermsScreen } from '@/features/legal/components/TermsScreen'

/** 이용약관 화면(`/terms`, 공개). 내용은 features/legal이 맡고, 이 파일은 라우트에 연결만 한다. */
export function TermsPage() {
  return (
    <>
      <PageTitle name="이용약관" />
      <PageSeo
        path="/terms"
        description="OTT내비의 이용 조건, 이용자와 서비스의 책임, 데이터 이용 범위를 안내합니다."
      />
      <TermsScreen />
    </>
  )
}
