import { CalendarRangeIcon, HeartIcon, SaveIcon } from 'lucide-react'
import { createSearchParams, Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
// 폼 대신 /demo 버튼으로 바꿔 지금은 쓰지 않는다(아래 "둘러보기" 주석 참고)
// import { DemoLoginSection } from '@/features/auth/components/DemoLoginSection'
import { saveLoginReturnTo } from '@/lib/loginReturn'
import { isMockMode, MOCK_SCENARIO_PARAM } from '@/lib/mockScenario'
import { getSafeRedirectPath } from '@/lib/safeRedirect'

// 백엔드가 Google 로그인을 시작하는 경로(TECH 4절). 프론트 화면 주소가 아니라 서버 주소라 router가 아닌 브라우저 이동으로 간다
const GOOGLE_AUTHORIZATION_PATH = '/api/oauth2/authorization/google'

// 이전: 데모 계정 폼을 펼친 채로 열게 하는 주소 파라미터(/login?demo=1, Task 109). 이제 이 주소는 main.tsx가 /demo로 보낸다
// const DEMO_QUERY_PARAM = 'demo'

// 로그인 고지문 안의 약관·방침 링크 모양. 회색 글 안에서 밑줄로 링크임을 드러내고(색만으로 구분하지 않음), 마우스를 올리면 글자가 진해진다
const LOGIN_NOTICE_LINK_CLASS =
  'rounded-sm underline underline-offset-3 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

// 로그인하면 쓸 수 있는 기능 안내(PRD SCR-06 "로그인 혜택 안내")
const LOGIN_BENEFITS = [
  { icon: HeartIcon, text: '보고 싶은 작품을 찜하고 우선순위를 정할 수 있습니다.' },
  {
    icon: CalendarRangeIcon,
    text: '월 예산과 시청 시간에 맞춰 3개월 구독 플랜을 계산해 줍니다.',
  },
  { icon: SaveIcon, text: '계산한 플랜을 저장하고 다음에 이어서 볼 수 있습니다.' },
]

/**
 * SCR-06 로그인 화면이다. "Google로 로그인" 버튼과 로그인 혜택을 안내한다.
 *
 * 돌아갈 곳(from)은 router state로 받는다. 찜 버튼이나 머리글 "로그인" 링크, 로그인 가드(RequireAuth)가 지금 화면을 from에 담아 보낸다.
 * 사용자가 바꿀 수 있는 값이라 getSafeRedirectPath로 이 사이트 안의 경로만 통과시킨다(오픈 리다이렉트 방지).
 *
 * 실제 환경: 버튼은 브라우저를 GET /api/oauth2/authorization/google(TECH 4절)로 보낸다. 페이지가 통째로 바뀌어
 *   router state가 사라지므로 from은 이동 전에 경로만 sessionStorage에 임시 보관하고(lib/loginReturn),
 *   콜백 화면이 꺼내 다시 검사한다(from은 토큰이 아니라 단순 경로라 저장해도 안전하다). 토큰은 어디에도 담지 않는다.
 *   Google 로그인을 마치면 백엔드가 Refresh Token을 HttpOnly 쿠키로 심고 /auth/callback으로 보낸다.
 * 목업 모드: 버튼은 실제 Google로 가지 않고 /auth/callback으로 이동만 한다(from도 같이 넘긴다).
 */
export function LoginScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const rawFrom = (location.state as { from?: unknown } | null)?.from
  const from = getSafeRedirectPath(rawFrom, '')
  const isMock = isMockMode()

  // 목업 시나리오(?mockScenario=login-failed)를 로그인 화면 주소에 붙여 열었다면 콜백 화면으로도 이어 준다
  const mockScenario = new URLSearchParams(location.search).get(MOCK_SCENARIO_PARAM)
  // 이전: 데모 로그인 링크(/login?demo=1)로 들어오면 데모 계정 폼을 펼친 채로 보였다
  // const isDemoLinkOpened = new URLSearchParams(location.search).get(DEMO_QUERY_PARAM) === '1'

  function handleLogin() {
    // 1. 실제 환경: 돌아갈 곳을 보관하고 Google 로그인으로 보낸다
    if (!isMock) {
      saveLoginReturnTo(from)
      window.location.assign(GOOGLE_AUTHORIZATION_PATH)
      return
    }
    // 2. 목업 모드: 콜백 화면으로 이동만 한다
    navigate(
      {
        pathname: '/auth/callback',
        search: mockScenario
          ? `?${createSearchParams({ [MOCK_SCENARIO_PARAM]: mockScenario })}`
          : '',
      },
      { state: { from } },
    )
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">로그인</h1>
        <p className="text-muted-foreground">
          {from
            ? '이 기능은 로그인이 필요합니다. 로그인하면 보던 화면으로 돌아옵니다.'
            : 'Google 계정으로 간편하게 로그인할 수 있습니다.'}
        </p>
      </div>

      <ul
        aria-label="로그인 혜택"
        className="grid gap-3 rounded-xl border border-border bg-card p-4"
      >
        {LOGIN_BENEFITS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-[0.9375rem]">
            <Icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-primary" />
            <span>{text}</span>
          </li>
        ))}
      </ul>

      <div className="grid gap-2">
        {/* 이전 배치(실제 연동 전): 목업이 아닌 환경에서는 버튼을 끄고 "로그인 연동은 아직 준비 중입니다."를 안내했다. 참고용 기록 */}
        <Button type="button" size="lg" className="h-11" onClick={handleLogin}>
          Google로 로그인
        </Button>
        {/* 로그인 전 고지: 누르기 직전에 무엇에 동의하는지와 받는 정보를 짧게 알린다(가입 화면이 따로 없어 이 버튼이 곧 가입이다).
            링크는 회색 글 안에서 밑줄로 구분해 색만으로 링크임을 알리지 않는다. 문구는 개인정보처리방침 1·3절과 맞춘다.
            문장이 길어져(3줄) 행간을 조금 넓히고(leading-relaxed) 단어 단위로 줄을 바꿔(break-keep) 가운데 정렬 글이 덜 들쭉날쭉하게 했다 */}
        <p className="text-center text-sm leading-relaxed break-keep text-muted-foreground">
          로그인하면{' '}
          <Link to="/terms" className={LOGIN_NOTICE_LINK_CLASS}>
            이용약관
          </Link>
          과{' '}
          <Link to="/privacy" className={LOGIN_NOTICE_LINK_CLASS}>
            개인정보처리방침
          </Link>
          {/* 이전: 에 동의한 것으로 봅니다. Google 계정의 이메일과 이름만 받아 회원 식별과 알림 메일에 씁니다.
              (계정 고유 번호 누락, 알림을 켠 경우에만 보낸다는 조건 누락으로 방침과 어긋났다) */}
          에 동의한 것으로 봅니다. Google 계정의 이메일·이름·계정 고유 번호를 받아 로그인과 본인
          확인에 쓰고, 알림을 켠 경우에만 그 이메일로 알림 메일을 보냅니다.
        </p>
      </div>

      {/* 둘러보기: 준비한 예시 화면을 넘겨 보는 /demo로 간다. 로그인 버튼보다 눈에 덜 띄게 테두리 버튼으로 둔다.
          Link가 아니라 <a>인 이유: 앱 안에서 넘어가면 데모에서 새로고침한 뒤 뒤로 왔을 때 로그인 확인이 안 끝난 채 남을 수 있다.
          앱을 새로 불러오면 돌아올 때도 처음부터 다시 확인한다 */}
      <div className="grid gap-2 border-t border-border pt-5">
        <Button asChild variant="outline" size="lg" className="h-11">
          <a href="/demo">로그인 없이 둘러보기</a>
        </Button>
        <p className="text-center text-sm break-keep text-muted-foreground">
          예시 화면으로 서비스가 어떻게 돌아가는지 볼 수 있어요.
        </p>
      </div>
      {/* 이전: 데모 계정 로그인 폼(Task 109). 아이디·비밀번호를 넣지 않고 바로 보도록 위 버튼으로 바꿨다.
          서버의 데모 계정 기능을 끌 때까지 부품(DemoLoginSection)은 남겨 둔다
      <DemoLoginSection from={from} isInitiallyOpen={isDemoLinkOpened} /> */}
    </section>
  )
}
