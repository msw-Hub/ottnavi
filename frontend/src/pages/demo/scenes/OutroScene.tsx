import { ExternalLinkIcon, RotateCcwIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { FIRST_STEP, getScenePath } from '@/features/demo/scenes'

const FLOWS = [
  {
    title: '사용자는 이렇게 써요',
    steps: [
      '보고 싶은 작품을 찾아 찜해요.',
      '예산과 시청 시간을 알려 줘요.',
      '세 가지 플랜을 비교하고 하나를 저장해요.',
      '매월 다시 계산한 결과를 메일로 받아요.',
    ],
  },
  {
    title: '관리자는 이렇게 돌봐요',
    steps: [
      '매일 모은 데이터를 확인해요.',
      '새 제공처를 OTT에 연결해요.',
      '바뀐 요금과 적용 날짜를 등록해요.',
      '서비스 상태를 살펴봐요.',
    ],
  },
]

/**
 * 17번 장면의 버튼. 장면 그림은 눌리지 않으므로 틀이 제목 아래에 그린다. 가장 권하는 "내 플랜 만들어 보기"는 늘 보이는 틀의 마지막 버튼이다.
 * 서비스로 가는 버튼이 Link가 아니라 <a>인 이유: 데모는 로그인 확인 없이 연 화면이라, 서비스로 갈 때 앱을 새로 불러와 로그인 상태를 확인하게 한다.
 */
export function OutroActions() {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <Button asChild variant="outline" className="h-11 px-4">
        <a href="/ranking">인기 작품 보기</a>
      </Button>
      <Button asChild variant="outline" className="h-11 px-4">
        <a href="https://github.com/msw-Hub/ottnavi" target="_blank" rel="noopener noreferrer">
          GitHub 저장소
          <ExternalLinkIcon aria-hidden="true" />
          <span className="sr-only">(새 탭에서 열림)</span>
        </a>
      </Button>
      <Button asChild variant="ghost" className="h-11 px-4">
        <Link to={getScenePath(FIRST_STEP)}>
          <RotateCcwIcon aria-hidden="true" />
          처음부터 다시 보기
        </Link>
      </Button>
    </div>
  )
}

/** 17번 장면: 정리. 1부와 2부의 흐름을 나란히 보이고, 무엇으로 만들었는지 한 줄로 적는다. */
export function OutroScene() {
  return (
    <div data-demo-focus="summary" className="grid gap-section">
      <div className="grid gap-3 md:grid-cols-2">
        {FLOWS.map(({ title, steps }) => (
          <section
            key={title}
            className="grid content-start gap-section-inner rounded-xl border bg-card p-4"
          >
            <h2 className="text-lg font-bold">{title}</h2>
            <ol className="grid gap-2">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-2 break-keep">
                  <span className="font-bold text-primary tabular-nums">{index + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <section className="grid gap-section-inner">
        <h2 className="text-xl font-bold">이렇게 만들었어요</h2>
        <p className="break-keep text-muted-foreground">
          React, Spring Boot, PostgreSQL, Redis로 만들었고, 작품 데이터는 GitHub Actions가 매일
          수집을 시작해 TMDB에서 받아 와요.
        </p>
      </section>
    </div>
  )
}
