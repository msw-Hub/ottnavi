import { useSearchParams } from 'react-router'
import { NoIndex } from '@/components/common/PageSeo'
import { PageTitle } from '@/components/common/PageTitle'
import { DemoShell } from '@/features/demo/components/DemoShell'
import { getScene, parsePosition } from '@/features/demo/scenes'
import { IntroActions } from '@/pages/demo/scenes/IntroScene'
import { SCENE_VIEWS } from '@/pages/demo/sceneViews'

/**
 * 데모 페이지(`/demo?step=8&point=2`). 로그인도 서버 요청도 없이 미리 준비한 장면을 넘겨 본다.
 * 지금 장면과 지점은 주소에만 둔다. 그래서 새로고침하면 같은 곳이 열리고 뒤로 가기는 바로 앞 지점으로 간다.
 */
export function DemoPage() {
  const [searchParams] = useSearchParams()
  const position = parsePosition(searchParams)
  const SceneView = SCENE_VIEWS[position.step]
  return (
    <>
      <PageTitle name={`데모: ${getScene(position.step).title}`} />
      {/* 예시 데이터라 검색 결과에 실제 정보처럼 나오지 않게 뺀다 */}
      <NoIndex />
      <DemoShell position={position} actions={position.step === 1 ? <IntroActions /> : null}>
        {SceneView ? <SceneView point={position.point} /> : null}
      </DemoShell>
    </>
  )
}
