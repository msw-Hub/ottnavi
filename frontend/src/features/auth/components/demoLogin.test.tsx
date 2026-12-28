import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Providers } from '@/app/providers'
import { RootLayout } from '@/app/RootLayout'
import { DemoLoginSection } from '@/features/auth/components/DemoLoginSection'
import { LoginScreen } from '@/features/auth/components/LoginScreen'
import { handlers, resetMockWishlist } from '@/mocks/handlers'
import { getMockRole, resetMockSession, setMockOnboardingDone } from '@/mocks/mockSession'
import { useAuthStore } from '@/stores/authStore'

/*
 * 데모 계정 로그인 테스트(Task 109). API는 앱의 목업 핸들러(MSW)이고, 오류 상황은 화면 주소의 ?mockScenario= 값으로 고른다
 * (목업 모드의 요청 인터셉터가 window 주소에서 읽어 X-Mock-Scenario 헤더로 보내므로 history.pushState로 주소를 맞춘다).
 *
 * | 확인하는 것 | 막으려는 사고 |
 * | 성공하면 역할이 DEMO가 되고 원래 화면으로 간다(실제 모드는 토큰이 메모리에 들어간다) | 로그인됐는데 로그인 화면에 머물거나 엉뚱한 곳으로 가는 것 |
 * | 빈 칸이면 요청이 나가지 않는다 | 빈 값으로 서버 요청 제한(15분 5회)을 헛되이 쓰는 것 |
 * | 401이면 오류 문장과 비밀번호 칸 포커스 | 무엇이 틀렸는지 모르고 다시 입력하기 어려운 것 |
 * | 429면 "약 14분" 안내와 제출 막힘, 다시 눌러도 요청 없음 | 막힌 동안 계속 눌러 대기 시간만 늘어나는 것 |
 * | 로그인한 채 401을 받아도 재발급·재전송이 없다 | 재시도로 실패 횟수가 하나 더 쌓여 요청 제한이 빨리 소진되는 것 |
 * | 404면 폼 대신 사용 불가 안내 | 꺼진 기능에 계속 입력하게 하는 것 |
 * | 펼친 채 시작하거나 접힌 채 시작 | 일반 방문자가 회원가입 폼으로 오해하는 것 |
 * | 로그인 화면에는 폼 대신 /demo 버튼이 있다 | 방문자가 아이디·비밀번호를 찾아야 하는 것 |
 *
 * 폼은 로그인 화면에서 빠졌지만 서버의 데모 계정 기능을 끌 때까지 부품을 남겨 둔다. 그래서 부품을 직접 그려 확인한다.
 */

const server = setupServer(...handlers)

// 데모 로그인 요청이 나간 횟수(요청이 "안 나갔는지"를 보려고 센다)
let demoLoginRequestCount = 0
// 토큰 재발급 요청이 나간 횟수(로그인한 채 데모 로그인이 401을 받았을 때 재발급이 안 불리는지 보려고 센다)
let refreshRequestCount = 0

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
  server.events.on('request:start', ({ request }) => {
    const pathname = new URL(request.url).pathname
    if (pathname === '/api/auth/demo-login') demoLoginRequestCount += 1
    if (pathname === '/api/auth/refresh') refreshRequestCount += 1
  })
})
beforeEach(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true')
  demoLoginRequestCount = 0
  refreshRequestCount = 0
})
afterEach(() => {
  server.resetHandlers()
  vi.unstubAllEnvs()
  resetMockSession()
  resetMockWishlist()
  useAuthStore.getState().clearSession()
  window.history.pushState({}, '', '/')
})
afterAll(() => server.close())

// 예전 로그인 화면이 폼에 넘기던 값(돌아갈 곳, 펼친 채 시작할지)을 그대로 넘긴다
function DemoLoginHarness() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? ''
  return <DemoLoginSection from={from} isInitiallyOpen={location.search.includes('demo=1')} />
}

const testRoutes: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    children: [
      { index: true, element: <h1>첫 화면</h1> },
      { path: 'login', element: <DemoLoginHarness /> },
      { path: 'wishlist', element: <h1>찜 목록 화면</h1> },
      { path: 'settings', element: <h1>내 설정</h1> },
    ],
  },
]

// 로그인 화면을 연다. scenario는 목업 시나리오(?mockScenario=), from은 로그인 뒤 돌아갈 곳(router state)
function renderLogin({
  isDemoLink = true,
  scenario,
  from,
}: { isDemoLink?: boolean; scenario?: string; from?: string } = {}) {
  const params = new URLSearchParams()
  if (isDemoLink) params.set('demo', '1')
  if (scenario) params.set('mockScenario', scenario)
  const search = params.toString() ? `?${params}` : ''
  window.history.pushState({}, '', `/login${search}`)
  const router = createMemoryRouter(testRoutes, {
    initialEntries: [{ pathname: '/login', search, state: from ? { from } : undefined }],
  })
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  )
  return router
}

// 아이디·비밀번호를 넣고 로그인 버튼을 누른다
async function submitDemoLogin(user: ReturnType<typeof userEvent.setup>) {
  const form = await screen.findByRole('form', { name: '데모 계정 로그인' })
  await user.type(within(form).getByLabelText('아이디'), 'demo')
  await user.type(within(form).getByLabelText('비밀번호'), 'secret-password')
  await user.click(within(form).getByRole('button', { name: '로그인' }))
  return form
}

it('로그인 화면에는 폼 대신 앱을 새로 여는 데모 버튼이 있다', () => {
  render(
    <Providers>
      <RouterProvider
        router={createMemoryRouter([{ path: '/login', element: <LoginScreen /> }], {
          initialEntries: ['/login'],
        })}
      />
    </Providers>,
  )
  expect(screen.getByRole('link', { name: '로그인 없이 둘러보기' })).toHaveAttribute(
    'href',
    '/demo',
  )
  expect(screen.queryByRole('button', { name: '데모 계정으로 로그인' })).not.toBeInTheDocument()
})

describe('데모 계정 로그인 폼', () => {
  it('펼친 채 시작하지 않으면 접혀 있다가 누르면 펼쳐지며 아이디 칸에 포커스가 간다', async () => {
    const user = userEvent.setup()
    renderLogin({ isDemoLink: false })

    const toggle = await screen.findByRole('button', { name: '데모 계정으로 로그인' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('아이디')).not.toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('아이디')).toHaveFocus()
  })

  it('펼친 채 시작하면 폼이 보이고 비밀번호 값은 화면에 적혀 있지 않다', async () => {
    renderLogin()

    expect(await screen.findByRole('button', { name: '데모 계정으로 로그인' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByLabelText('아이디')).toBeInTheDocument()
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('type', 'password')
    expect(screen.getByText('아이디와 비밀번호는 제출 문서에 적혀 있어요.')).toBeInTheDocument()
  })

  it('성공하면 역할이 데모 계정이 되고 원래 화면으로 이동한다', async () => {
    setMockOnboardingDone(true) // 이미 설정을 마친 공용 계정이면 원래 화면으로 간다
    const user = userEvent.setup()
    renderLogin({ from: '/wishlist' })

    await submitDemoLogin(user)

    expect(await screen.findByRole('heading', { name: '찜 목록 화면' })).toBeInTheDocument()
    expect(getMockRole()).toBe('DEMO')
    // 로그인 뒤 머리글 아래에 데모 안내 띠가 보인다(토스트 대신 이 띠가 로그인을 알린다)
    expect(screen.getByRole('note', { name: '데모 계정 안내' })).toHaveTextContent(
      '데모 계정으로 둘러보는 중이에요.',
    )
    expect(demoLoginRequestCount).toBe(1)
  })

  it('실제 환경(목업 아님)에서는 받은 Access Token과 역할을 메모리(authStore)에 넣는다', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    setMockOnboardingDone(true)
    const user = userEvent.setup()
    renderLogin({ from: '/wishlist' })

    await submitDemoLogin(user)

    expect(await screen.findByRole('heading', { name: '찜 목록 화면' })).toBeInTheDocument()
    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      accessToken: 'mock-access-token',
      role: 'DEMO',
    })
  })

  it('빈 칸이면 요청을 보내지 않고 칸 아래에 안내하며 첫 빈 칸으로 포커스를 옮긴다', async () => {
    const user = userEvent.setup()
    renderLogin()

    const form = await screen.findByRole('form', { name: '데모 계정 로그인' })
    await user.click(within(form).getByRole('button', { name: '로그인' }))

    expect(await screen.findByText('아이디를 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByLabelText('아이디')).toHaveFocus()
    expect(screen.getByLabelText('아이디')).toHaveAttribute('aria-invalid', 'true')
    expect(demoLoginRequestCount).toBe(0)
  })

  it('401이면 오류 문장이 보이고 비밀번호 칸으로 포커스가 간다', async () => {
    const user = userEvent.setup()
    renderLogin({ scenario: 'demo-login-failed' })

    await submitDemoLogin(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '아이디 또는 비밀번호가 올바르지 않습니다. 제출 문서의 값을 다시 확인해 주세요.',
    )
    expect(screen.getByLabelText('비밀번호')).toHaveFocus()
    expect(getMockRole()).toBe('GUEST')
  })

  it('429면 "약 14분" 안내가 보이고 제출이 막혀 다시 눌러도 요청이 나가지 않는다', async () => {
    const user = userEvent.setup()
    renderLogin({ scenario: 'demo-login-rate-limited' })

    const form = await submitDemoLogin(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '시도가 너무 많아요. 약 14분 뒤에 다시 시도해 주세요.',
    )
    const submit = within(form).getByRole('button', { name: '로그인' })
    expect(submit).toHaveAttribute('aria-disabled', 'true')
    expect(submit).toHaveAccessibleDescription('약 14분 남았어요')
    // 화면이 직접 안내하므로 전역 요청 제한 토스트는 띄우지 않는다
    expect(
      screen.queryByText('요청이 많습니다. 잠시 후 다시 시도해 주세요.'),
    ).not.toBeInTheDocument()

    await user.click(submit)
    expect(demoLoginRequestCount).toBe(1)
  })

  it('이미 로그인한 채 틀린 값을 보내 401을 받아도 토큰 재발급을 부르지 않고 요청도 다시 보내지 않는다', async () => {
    // 재발급이 불리면 실패 횟수만 하나 더 쌓이고(서버는 실패도 요청 제한에 센다) 같은 요청이 두 번 나간다
    useAuthStore.getState().setSession('old-token', 'USER')
    const user = userEvent.setup()
    renderLogin({ scenario: 'demo-login-failed' })

    await submitDemoLogin(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '아이디 또는 비밀번호가 올바르지 않습니다.',
    )
    expect(refreshRequestCount).toBe(0)
    expect(demoLoginRequestCount).toBe(1)
    expect(useAuthStore.getState().accessToken).toBe('old-token') // 로그인 상태도 그대로다
  })

  it('503(인증 저장소 장애)이면 일반 오류 문장이 보이고 폼은 그대로 남는다', async () => {
    // 목업 시나리오에 503이 없어 이 테스트에서만 핸들러를 덮어쓴다(계약: 503 + AUTH_STORE_UNAVAILABLE + Retry-After: 5)
    server.use(
      http.post('/api/auth/demo-login', () =>
        HttpResponse.json(
          {
            title: 'Service Unavailable',
            status: 503,
            detail: '일시적인 문제로 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
            instance: '/api/auth/demo-login',
            errorCode: 'AUTH_STORE_UNAVAILABLE',
          },
          {
            status: 503,
            headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '5' },
          },
        ),
      ),
    )
    const user = userEvent.setup()
    renderLogin()

    await submitDemoLogin(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '잠시 문제가 생겨 로그인하지 못했어요. 잠시 후 다시 시도해 주세요.',
    )
    expect(screen.getByRole('form', { name: '데모 계정 로그인' })).toBeInTheDocument()
    expect(getMockRole()).toBe('GUEST')
  })

  it('404(데모 로그인 꺼짐)면 폼 대신 사용할 수 없다는 안내가 보인다', async () => {
    const user = userEvent.setup()
    renderLogin({ scenario: 'demo-login-disabled' })

    await submitDemoLogin(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '지금은 데모 계정을 사용할 수 없어요. Google 계정으로 로그인해 주세요.',
    )
    expect(screen.queryByRole('form', { name: '데모 계정 로그인' })).not.toBeInTheDocument()
    // 펼침 버튼은 남는다
    expect(screen.getByRole('button', { name: '데모 계정으로 로그인' })).toBeInTheDocument()
  })
})
