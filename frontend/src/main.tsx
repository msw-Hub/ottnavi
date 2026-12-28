import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// react-router/dom의 RouterProvider는 react-dom의 flushSync를 자동으로 연결해 준다(React Router 문서 RouterProvider 항목)
import { RouterProvider } from 'react-router/dom'
import { restoreSession } from '@/api/http'
import { isDemoPath, isOldDemoLoginLink } from '@/lib/demoPath'
import { Providers } from '@/app/providers'
import { createAppRouter } from '@/app/router'
import './index.css'

// 목업 모드(VITE_USE_MOCK=true)에서만 MSW 워커를 켠다.
// 워커가 준비되기 전에 렌더링하면 첫 API 요청이 목업을 거치지 않고 실제 서버로 나가므로,
// start()를 await한 뒤 렌더링한다. 동적 import라 목업 모드가 아니면 msw 코드가 번들에 들어가지 않는다.
// 반환값: true면 페이지를 다시 불러오는 중이라 화면을 그리지 않는다
async function enableMocking(): Promise<boolean> {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return false
  const { worker } = await import('./mocks/browser')
  // 핸들러가 없는 요청은 그대로 통과시킨다. msw 3부터 옵션 이름이 onUnhandledRequest에서 onUnhandledFrame으로 바뀌었다
  await worker.start({ onUnhandledFrame: 'bypass' })
  // 강력 새로고침 등으로 워커가 이 페이지를 통제하지 못하면 요청이 실제 서버(Vite 프록시)로 샌다. 그러면 한 번 다시 불러온다(mocks/workerGuard.ts)
  const { reloadIfWorkerNotControlling, keepWorkerActive } = await import('./mocks/workerGuard')
  if (await reloadIfWorkerNotControlling()) return true
  keepWorkerActive()
  return false
}

// 예전 데모 링크(/login?demo=1)를 새 데모 화면으로 보낸다. 반환값: true면 다른 주소로 넘어가는 중이라 화면을 그리지 않는다.
// 라우터가 아니라 맨 앞에서 하는 이유: 로그인 여부와 상관없이 보내야 하고, 세션 복원 요청을 보낸 뒤 페이지를 떠나면
// 새로 받은 쿠키를 놓쳐 로그인이 풀릴 수 있다. replace라서 뒤로 가기를 눌러도 이 주소로 돌아와 다시 튕기지 않는다
function redirectOldDemoLink(): boolean {
  if (!isOldDemoLoginLink(window.location)) return false
  window.location.replace('/demo')
  return true
}

// 이전: enableMocking().then((isReloading) => { if (isReloading) return
async function start() {
  if (redirectOldDemoLink()) return
  if (await enableMocking()) return

  // 새로고침해도 로그인이 유지되도록 쿠키의 Refresh Token으로 Access Token을 다시 받는다(메모리에만 두므로 새로고침마다 비어 있다).
  // 기다리지 않고(화면을 막지 않고) 시작한다. 결과가 오기 전에는 가드·머리글이 "확인 중" 상태를 보인다. 목업 모드에서는 아무것도 하지 않는다.
  // 데모(/demo)로 바로 들어온 경우만 건너뛴다. 준비된 예시만 보여 주는 화면이라 서버에 아무것도 요청하지 않는다.
  // 보안에는 영향이 없다: 확인하지 않으면 로그인하지 않은 상태로 남을 뿐이고, 데모에서 서비스로 나가는 링크는 앱을 새로 불러와 그때 다시 확인한다.
  if (!isDemoPath(window.location.pathname)) void restoreSession()

  // 라우터는 목업 준비가 끝난 뒤, React 렌더링 바깥에서 한 번만 만든다(렌더링마다 새로 만들면 화면 상태가 초기화된다)
  const router = createAppRouter()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  )
}

void start()
