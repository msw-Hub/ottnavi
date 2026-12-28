import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { buildDemoDrafts, buildDemoExecutions, buildDemoProducts } from '@/features/demo/data/admin'
import { buildDemoPlans } from '@/features/demo/data/plans'
import { getDraftGrade } from '@/features/admin/overviewRules'
import { findFocusTarget } from '@/features/demo/focus'
import { DEMO_SCENES, getScene, getScenePath, LAST_STEP } from '@/features/demo/scenes'
import { getTodayDateString } from '@/lib/dateUtils'
import { formatWon } from '@/lib/format'
import { DemoPage } from '@/pages/demo/DemoPage'
import { SCENE_VIEWS } from '@/pages/demo/sceneViews'

function renderDemo(url: string) {
  const router = createMemoryRouter([{ path: '/demo', element: <DemoPage /> }], {
    initialEntries: [url],
  })
  return { router, ...render(<RouterProvider router={router} />) }
}

// 장면 안의 화면도 h1을 가질 수 있어 틀의 제목만 고른다
const getTitle = () => document.querySelector('main > div > h1')!
const getCallout = () => screen.getByRole('status')
const getSceneText = () => screen.getByTestId('demo-scene').textContent

describe('데모 페이지', () => {
  it.each(['/demo', '/demo?step=0', '/demo?step=18', '/demo?step=abc', '/demo?step=8.5'])(
    '%s: 값이 없거나 잘못되면 1번 장면을 연다',
    (url) => {
      renderDemo(url)
      expect(getTitle()).toHaveTextContent('서비스 소개')
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    },
  )

  it.each(['/demo?step=8', '/demo?step=8&point=0', '/demo?step=8&point=4', '/demo?step=8&point=x'])(
    '%s: 지점이 없거나 잘못되면 그 장면의 1번 지점을 연다',
    (url) => {
      renderDemo(url)
      expect(getTitle()).toHaveTextContent('플랜 3종 비교')
      expect(getCallout()).toHaveTextContent('1/3')
    },
  )

  it('다음·이전은 지점을 하나씩 옮기고 장면 끝에서 다음 장면으로 넘어간다', async () => {
    const user = userEvent.setup()
    const { router } = renderDemo('/demo?step=8&point=2')
    const search = () => router.state.location.search

    // 1. 같은 장면 안: 제목은 그대로, 포커스는 누르던 버튼에 남는다
    await user.click(screen.getByRole('link', { name: /^다음/ }))
    await waitFor(() => expect(getCallout()).toHaveTextContent('3/3'))
    expect(search()).toBe('?step=8&point=3')
    expect(screen.getByRole('link', { name: /^다음/ })).toHaveFocus()

    // 2. 마지막 지점에서 다음: 다음 장면의 첫 지점, 포커스는 새 제목으로
    await user.click(screen.getByRole('link', { name: '다음: 달별 구독 계획' }))
    await waitFor(() => expect(getTitle()).toHaveTextContent('달별 구독 계획'))
    expect(search()).toBe('?step=9')
    expect(getTitle()).toHaveFocus()

    // 3. 첫 지점에서 이전: 앞 장면의 마지막 지점
    await user.click(screen.getByRole('link', { name: /^이전/ }))
    await waitFor(() => expect(search()).toBe('?step=8&point=3'))
    expect(getCallout()).toHaveTextContent('3/3')

    // 4. 뒤로 가기: 바로 앞에 본 곳
    await router.navigate(-1)
    await waitFor(() => expect(getTitle()).toHaveTextContent('달별 구독 계획'))
  })

  it('목차에서 원하는 장면으로 가고, 지금 장면과 본 장면을 구분한다', async () => {
    const user = userEvent.setup()
    const { router } = renderDemo('/demo?step=8&point=2')
    const toc = within(screen.getByRole('navigation', { name: '데모 목차' }))
    expect(toc.getAllByRole('link')).toHaveLength(17)

    await user.click(toc.getByRole('link', { name: /알림 메일/ }))
    await waitFor(() => expect(router.state.location.search).toBe('?step=10')) // 1번 지점

    await user.click(toc.getByRole('link', { name: /수집/ }))
    await waitFor(() => expect(getTitle()).toHaveTextContent('수집'))
    expect(toc.getByRole('link', { current: 'step' })).toHaveTextContent('수집')
    expect(toc.getByRole('link', { name: /플랜 3종 비교.*본 장면/ })).toBeInTheDocument()
    // 관리자 장면에서만 밝은 테마가 켜진다
    expect(document.documentElement).toHaveAttribute('data-theme', 'admin')
    await user.click(toc.getByRole('link', { name: /정리/ }))
    await waitFor(() => expect(document.documentElement).not.toHaveAttribute('data-theme'))
  })

  it('좌우 화살표로 넘기되 목차 창이 열려 있으면 넘기지 않는다', async () => {
    const user = userEvent.setup()
    renderDemo('/demo?step=8&point=3')
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(getTitle()).toHaveTextContent('달별 구독 계획'))
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(getCallout()).toHaveTextContent('2/4'))

    await user.click(screen.getByRole('button', { name: '목차' }))
    const dialog = await screen.findByRole('dialog', { name: '데모 목차' })
    await user.keyboard('{ArrowRight}')
    expect(within(dialog).getByRole('link', { current: 'step' })).toHaveTextContent(
      '달별 구독 계획',
    )

    // 창에서 고르면 창이 닫히고 포커스는 새 장면 제목으로 간다
    await user.click(within(dialog).getByRole('link', { name: /알림 메일/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(getTitle()).toHaveTextContent('알림 메일')
    expect(getTitle()).toHaveFocus()
  })

  it('맨 처음 지점으로 돌아오면 사라진 "이전" 링크 대신 제목이 포커스를 받는다', async () => {
    const user = userEvent.setup()
    renderDemo('/demo?step=1&point=2')
    await user.click(screen.getByRole('link', { name: /^이전/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: '이전' })).toBeDisabled())
    expect(getTitle()).toHaveFocus()
  })

  it('서비스로 나가는 링크는 앱을 새로 불러온다(데모는 로그인 복원을 건너뛰므로)', async () => {
    const user = userEvent.setup()
    // 라우터가 처리한 클릭은 기본 동작이 막혀 있다. 막히지 않아야 브라우저가 페이지를 새로 연다
    const wasPrevented: boolean[] = []
    const onClick = (event: MouseEvent) => {
      wasPrevented.push(event.defaultPrevented)
      event.preventDefault() // 테스트 브라우저가 실제로 이동하지 않게 한다
    }
    window.addEventListener('click', onClick)
    try {
      renderDemo(`/demo?step=${LAST_STEP}`)
      await user.click(screen.getByRole('link', { name: '나가기' }))
      await user.click(screen.getByRole('link', { name: '내 플랜 만들어 보기' }))
      await user.click(screen.getByRole('link', { name: '인기 작품 보기' }))
    } finally {
      window.removeEventListener('click', onClick)
    }
    expect(wasPrevented).toEqual([false, false, false])
  })

  it('마지막 장면의 버튼은 서비스와 저장소로 이어지고, 처음으로 돌아갈 수 있다', async () => {
    const user = userEvent.setup()
    renderDemo(getScenePath(LAST_STEP))
    const getHref = (name: string | RegExp) =>
      screen.getByRole('link', { name }).getAttribute('href')
    expect(getHref('내 플랜 만들어 보기')).toBe('/login')
    expect(getHref('인기 작품 보기')).toBe('/ranking')
    expect(getHref(/^GitHub 저장소.*새 탭에서 열림/)).toBe('https://github.com/msw-Hub/ottnavi')

    await user.click(screen.getByRole('link', { name: '처음부터 다시 보기' }))
    await waitFor(() => expect(getTitle()).toHaveTextContent('서비스 소개'))
  })

  it('관리자 장면에서 데모를 떠나면 관리자 테마가 남지 않는다', () => {
    const { unmount } = renderDemo('/demo?step=12')
    expect(document.documentElement).toHaveAttribute('data-theme', 'admin')
    unmount()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('예시 데이터라 검색 결과에서 뺀다', () => {
    renderDemo('/demo')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  it('장면 그림은 눌리지 않고, 출처 링크와 시작 버튼은 그 밖에 있다', async () => {
    const user = userEvent.setup()
    const { unmount } = renderDemo('/demo?step=8')
    const scene = screen.getByTestId('demo-scene')
    expect(scene).toHaveAttribute('inert')
    expect(scene).not.toContainElement(screen.getByRole('link', { name: /JustWatch/ }))
    unmount()

    renderDemo('/demo')
    await user.click(screen.getByRole('link', { name: '관리자 화면 바로 보기' }))
    await waitFor(() => expect(getTitle()).toHaveTextContent('수집'))
  })
})

// 그림이 있는 장면의 모든 지점: [주소, 장면, 지점]
const POINT_CASES = DEMO_SCENES.filter((scene) => SCENE_VIEWS[scene.step]).flatMap((scene) =>
  scene.points.map((point, index) => ({
    url: getScenePath(scene.step, index + 1),
    name: `${scene.title} - ${point.title}`,
    point,
  })),
)

describe('장면의 모든 지점', () => {
  let xhrSend: MockInstance
  let fetchSpy: MockInstance
  beforeEach(() => {
    xhrSend = vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {})
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('데모는 요청하지 않는다'))
  })
  afterEach(() => vi.restoreAllMocks())

  it('17개 장면 모두 그림과 지점이 있다', () => {
    for (const { step, points } of DEMO_SCENES) {
      expect(SCENE_VIEWS[step]).toBeDefined()
      expect(points.length).toBeGreaterThan(0)
    }
    expect(LAST_STEP).toBe(17)
  })

  it.each(POINT_CASES)('$name: 강조할 곳이 있고 서버에 요청하지 않는다', async ({ url, point }) => {
    renderDemo(url)
    const scene = screen.getByTestId('demo-scene')
    expect(findFocusTarget(scene, point)).not.toBeNull()
    // 예시 데이터를 빠뜨리면 요청 대신 "불러오는 중"이 남는다
    expect(scene.textContent).not.toMatch(/불러오고 있|불러오는 중|불러오지 못/)
    // axios는 인터셉터를 거쳐 늦게 보낸다. 바로 확인하면 요청이 나가도 놓친다
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(xhrSend).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('장면끼리 맞는 숫자', () => {
  const [plan] = buildDemoPlans()
  const [firstMonth, secondMonth, thirdMonth] = plan.months

  it('찜 수는 소개·찜 목록·플랜이 같다', () => {
    const intro = renderDemo('/demo?step=1&point=2')
    expect(getSceneText()).toContain(`찜한 작품${plan.totalCount}개`)
    intro.unmount()
    const wishlist = renderDemo('/demo?step=6&point=3')
    expect(getSceneText()).toContain(`찜 ${plan.totalCount}/20`)
    // 우선순위까지 바꾼 뒤의 꼭 볼 작품 수가 플랜이 센 수와 같다
    expect(getSceneText()).toContain(`꼭 볼 작품${plan.mustTotal}개`)
    wishlist.unmount()
    renderDemo('/demo?step=8')
    expect(getSceneText()).toContain(`${plan.scheduledCount} / ${plan.totalCount}개`)
  })

  it('요금 확인의 금액이 플랜에 쓴 요금과 같다', () => {
    renderDemo('/demo?step=7')
    for (const product of plan.months.flatMap((month) => month.products)) {
      const row = screen
        .getAllByRole('listitem', { hidden: true })
        .find((item) => item.textContent?.includes(product.productName))
      expect(row).toHaveTextContent(formatWon(product.appliedPrice))
    }
  })

  it('메일의 금액과 작품이 달별 계획과 같고, 변경 내역은 그 계획에서 시작한다', () => {
    const mails = renderDemo('/demo?step=10')
    const [saved, monthly] = document.querySelectorAll('[data-demo-focus^="mail-"]')
    for (const [mail, month] of [
      [saved, firstMonth],
      [monthly, secondMonth],
    ] as const) {
      expect(mail).toHaveTextContent(`이달 비용${formatWon(month.cost)}`)
      expect(mail).toHaveTextContent(`볼 작품 ${month.assignments.length}개`)
      for (const item of month.assignments) expect(mail).toHaveTextContent(item.title)
    }
    mails.unmount()
    renderDemo('/demo?step=11&point=3')
    expect(getSceneText()).toContain(`이달 비용${formatWon(thirdMonth.cost)} → `)
  })

  it('관리자 상품의 지금 요금이 플랜에 쓴 요금과 같고, 예정 요금은 플랜 기간 뒤부터다', () => {
    const products = buildDemoProducts()
    const today = getTodayDateString()
    // 1월에 열어도 지난 달들이 올바른 날짜로 나온다
    for (const now of [new Date(), new Date('2027-01-15T12:00:00+09:00')]) {
      for (const price of buildDemoProducts(now).flatMap((product) => product.prices)) {
        expect(price.effectiveFrom).toMatch(/^20\d\d-(0[1-9]|1[0-2])-01$/)
      }
    }
    for (const month of plan.months) {
      for (const used of month.products) {
        const { prices } = products.find((product) => product.productId === used.productId)!
        const current = prices.filter((price) => price.effectiveFrom <= today).at(-1)
        const lastInPlan = prices
          .filter((price) => price.effectiveFrom.slice(0, 7) <= thirdMonth.month)
          .at(-1)
        expect(current?.monthlyPrice).toBe(used.appliedPrice)
        expect(lastInPlan?.monthlyPrice).toBe(used.appliedPrice)
      }
    }
  })
})

describe('관리자 장면', () => {
  it('실패한 수집을 다시 실행하는 줄거리가 지점 순서대로 이어진다', () => {
    const statuses = (['history', 'running', 'failed', 'recovered'] as const).map(
      (stage) => buildDemoExecutions(stage, new Date())[0].status,
    )
    expect(statuses).toEqual(['COMPLETED', 'RUNNING', 'FAILED', 'COMPLETED'])
  })

  it('번역 초안의 검사 결과는 성공·주의·실패가 하나씩이고, 강조한 버튼은 "반영"이다', () => {
    expect(buildDemoDrafts(new Date()).map(getDraftGrade)).toEqual(['PASSED', 'WARNING', 'FAILED'])
    renderDemo('/demo?step=15&point=3')
    const target = findFocusTarget(screen.getByTestId('demo-scene'), getScene(15).points[2])
    expect(target).toHaveTextContent(/^반영$/)
  })

  // 자리로 찾는 강조는 부품 순서가 바뀌면 엉뚱한 곳을 가리킨다. 대상의 글자까지 확인한다
  it.each([
    [14, 2, '티빙 스탠다드'],
    [14, 4, '14,500원'],
    [16, 1, '회원 현황'],
    [16, 2, '알림 메일'],
    [16, 3, '동의한 방문자 수'],
    [16, 4, '무엇을 어디서 보나'],
  ])('%i번 장면의 %i번째 강조는 "%s"를 가리킨다', (step, point, text) => {
    renderDemo(`/demo?step=${step}&point=${point}`)
    const target = findFocusTarget(
      screen.getByTestId('demo-scene'),
      getScene(step).points[point - 1],
    )
    expect(target).toHaveTextContent(text)
  })

  it('주의 초안은 실제 검사처럼 "다"로 끝나지 않는 문장이다', () => {
    const [, warning] = buildDemoDrafts(new Date())
    expect(warning.translated).not.toMatch(/다\.$/)
    // 길이 비율이 0.4보다 작으면 다른 주의(길이)가 함께 붙는다
    expect(warning.translated.length / warning.original.length).toBeGreaterThan(0.4)
  })

  it.each([12, 13, 14, 15, 16])('%i번: 지금 메뉴 하나만 밑줄로 표시된다', (step) => {
    renderDemo(getScenePath(step))
    const nav = document.querySelector('[aria-label="관리자 메뉴"]')!
    expect(nav.querySelectorAll('a.border-primary')).toHaveLength(1)
  })

  it('모니터링 장면에 비공개 도구 주소와 데모 계정 안내가 없다', () => {
    renderDemo('/demo?step=16&point=4')
    const scene = screen.getByTestId('demo-scene')
    const hrefs = [...scene.querySelectorAll('a')].map((link) => link.getAttribute('href'))
    // 메뉴 다섯 개와 "수집 탭"만 앱 안 주소이고, 바깥 도구 넷은 어디로도 가지 않는다
    expect(hrefs.filter((href) => !href?.startsWith('/admin/'))).toEqual(['#', '#', '#', '#'])
    expect(scene.innerHTML).not.toMatch(/grafana\.net|cloudtype\.(io|app)/i)
    expect(scene.textContent).not.toMatch(/데모 계정은 지표|관리자 전용|준비 중/)
  })
})
