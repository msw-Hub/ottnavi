import { CalendarCheckIcon, HeartIcon, SlidersHorizontalIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { DEMO_MONTHLY_BUDGET, DEMO_MONTHLY_WATCH_MINUTES } from '@/features/demo/data/persona'
import { WISH_KEYS } from '@/features/demo/data/plans'
import { DEMO_SCENES, getScenePath } from '@/features/demo/scenes'
import { formatMinutes, formatWon } from '@/lib/format'

const STEPS = [
  {
    icon: HeartIcon,
    title: '보고 싶은 작품을 찜해요',
    text: '드라마는 시즌마다, 영화는 한 편씩 담아요.',
  },
  {
    icon: SlidersHorizontalIcon,
    title: '예산과 시청 시간을 알려 줘요',
    text: '한 달에 쓸 돈과 볼 수 있는 시간을 정해요.',
  },
  {
    icon: CalendarCheckIcon,
    title: '3개월 구독 계획을 받아요',
    text: '어느 달에 어느 OTT에서 무엇을 볼지 나와요.',
  },
]

const PERSONA_FACTS = [
  { label: '한 달 예산', value: formatWon(DEMO_MONTHLY_BUDGET) },
  { label: '한 달 시청 시간', value: formatMinutes(DEMO_MONTHLY_WATCH_MINUTES) },
  { label: '찜한 작품', value: `${WISH_KEYS.length}개` },
  { label: '구독 중인 OTT', value: '없음' },
]

const FIRST_USER_STEP = DEMO_SCENES.find((scene) => scene.partId === 'user')!.step
const FIRST_ADMIN_STEP = DEMO_SCENES.find((scene) => scene.partId === 'admin')!.step

/** 1번 장면의 시작 버튼 두 개. 장면 그림은 눌리지 않으므로 틀이 제목 아래에 그린다. */
export function IntroActions() {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <Button asChild className="h-11 px-4">
        <Link to={getScenePath(FIRST_USER_STEP)}>처음부터 보기</Link>
      </Button>
      <Button asChild variant="outline" className="h-11 px-4">
        <Link to={getScenePath(FIRST_ADMIN_STEP)}>관리자 화면 바로 보기</Link>
      </Button>
    </div>
  )
}

/** 1번 장면: 서비스 소개. 사용 순서 세 단계와, 데모에서 가정한 조건을 보인다. */
export function IntroScene() {
  return (
    <div className="grid gap-section">
      <section data-demo-focus="how-it-works" className="grid gap-section-inner">
        <h2 className="text-xl font-bold">OTT내비는 이렇게 써요</h2>
        {/* 순서가 있는 일이라 번호 목록이다 */}
        <ol className="grid gap-3 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="grid content-start gap-2 rounded-xl border bg-card p-4">
              <Icon aria-hidden="true" className="size-6 text-primary" />
              <p className="font-bold break-keep">
                {index + 1}. {title}
              </p>
              <p className="text-sm break-keep text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section data-demo-focus="persona" className="grid gap-section-inner">
        <h2 className="text-xl font-bold">이렇게 가정해 볼게요</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-xl border bg-card p-4 md:grid-cols-4">
          {PERSONA_FACTS.map(({ label, value }) => (
            <div key={label} className="grid gap-0.5">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-xl font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
