import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeftIcon, ArrowRightIcon, EyeIcon, ListIcon, LogOutIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { CloseLabeledDialogContent } from '@/components/common/CloseLabeledDialogContent'
import { SourceAttribution } from '@/components/common/SourceAttribution'
import { Button } from '@/components/ui/button'
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DemoCallout } from '@/features/demo/components/DemoCallout'
import { DemoProgress } from '@/features/demo/components/DemoProgress'
import { DemoSceneList } from '@/features/demo/components/DemoSceneList'
import { DemoStage } from '@/features/demo/components/DemoStage'
import { useIsWideScreen } from '@/features/demo/hooks/useIsWideScreen'
import {
  getNextPosition,
  getPart,
  getPointCount,
  getPreviousPosition,
  getScene,
  getScenePath,
  type DemoPosition,
} from '@/features/demo/scenes'

interface DemoShellProps {
  position: DemoPosition // 지금 장면과 지점(주소에서 읽은 값)
  actions?: ReactNode // 제목 아래에 두는 버튼(1번·17번 장면). 장면 그림은 눌리지 않아 그 밖에 둔다
  children: ReactNode // 장면 그림. 없으면(null) "준비 중"을 보인다
}

// 글자를 입력하는 칸에서는 화살표가 커서를 옮기는 키라 장면을 넘기지 않는다
function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select') !== null)
  )
}

// 넘어갈 곳의 이름. 같은 장면 안이면 지점 제목, 다른 장면이면 장면 제목이다
function getPositionName(from: DemoPosition, to: DemoPosition): string {
  const scene = getScene(to.step)
  return to.step === from.step ? scene.points[to.point - 1].title : scene.title
}

/**
 * 데모(/demo)의 바깥 틀이다. 진행도·목차·이전/다음·나가기를 그리고, 가운데에 장면 하나를 보인다.
 * 장면마다 설명할 부분(지점)이 1~4곳 있고, 다음·이전은 지점을 하나씩 옮기다가 끝에 닿으면 장면을 넘긴다.
 *
 * 장면은 실제 서비스 부품에 예시 데이터를 넣은 그림이라 inert로 막는다(눌리지도, 포커스되지도 않는다).
 * inert는 낭독기에서도 내용을 숨기므로(MDN inert) 장면의 뜻은 틀의 제목과 설명이 전한다. 출처 링크는 눌러야 하므로 inert 밖에 둔다.
 */
export function DemoShell({ position, actions, children }: DemoShellProps) {
  const { step, point } = position
  const navigate = useNavigate()
  const scene = getScene(step)
  const part = getPart(scene.partId)
  const next = getNextPosition(position)
  const previous = getPreviousPosition(position)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)

  const isWideScreen = useIsWideScreen()
  // 장면 그림이 없는 장면(준비 중)은 밝게 보일 곳이 없어 말풍선도 없다
  const currentPoint = children ? scene.points[point - 1] : undefined

  // ----- 본 장면 기록: 이 페이지의 메모리에만 둔다(새로고침하면 사라진다) -----
  const [visitedSteps, setVisitedSteps] = useState<ReadonlySet<number>>(() => new Set([step]))
  // 효과(useEffect)가 아니라 그리는 중에 더하는 이유: 버튼·목차·뒤로 가기 어느 길로 와도 주소가 바뀌면 바로 반영되고 한 번 덜 깜빡인다
  if (!visitedSteps.has(step)) setVisitedSteps(new Set([...visitedSteps, step]))

  // ----- 관리자 장면이면 AdminLayout과 같은 방법으로 밝은 테마를 켠다 -----
  // useLayoutEffect: 화면을 칠하기 전에 바꿔, 어두운 화면이 잠깐 보였다 밝아지는 깜빡임을 막는다
  const isAdminTheme = part.theme === 'admin'
  useLayoutEffect(() => {
    if (!isAdminTheme) return
    document.documentElement.dataset.theme = 'admin'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [isAdminTheme])

  // ----- 장면이 바뀌면 맨 위로 올리고 제목으로 포커스를 옮긴다 -----
  // 지점만 바뀔 때는 그대로 둔다. 포커스가 "다음" 버튼에 남아야 키보드로 계속 넘길 수 있고, 설명은 말풍선(role="status")이 읽어 준다.
  // 강조할 부분이 화면 밖이면 DemoStage가 이어서 스크롤한다
  // 브라우저가 뒤로 가기 때 예전 스크롤 위치로 되돌리면 "늘 맨 위에서 시작"이 깨지므로 데모 안에서는 끈다
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])
  // 처음 열었을 때는 포커스를 옮기지 않는다(페이지를 연 직후에는 브라우저 기본 순서대로 읽는 것이 자연스럽다)
  const shownStepRef = useRef(step)
  useEffect(() => {
    if (shownStepRef.current === step) return
    shownStepRef.current = step
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [step])
  // 맨 처음 지점으로 돌아오면 "이전"이 링크에서 비활성 버튼으로 바뀌며 포커스가 사라진다. 그때만 제목으로 옮겨 키보드 사용자가 자리를 잃지 않게 한다
  const hasPrevious = previous !== null
  const hadPreviousRef = useRef(hasPrevious)
  useEffect(() => {
    const isBackAtStart = hadPreviousRef.current && !hasPrevious
    hadPreviousRef.current = hasPrevious
    if (isBackAtStart && document.activeElement === document.body) {
      headingRef.current?.focus({ preventScroll: true })
    }
  }, [hasPrevious])

  // ----- 목차 창(좁은 화면) -----
  const [isTocOpen, setIsTocOpen] = useState(false)
  // 목차에서 다른 장면을 골라 닫혔는지. 그때는 포커스를 목차 버튼이 아니라 새 장면 제목으로 보낸다
  const hasPickedSceneRef = useRef(false)

  // ----- 키보드 좌우 화살표 -----
  useEffect(() => {
    if (isTocOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      // Alt+← 같은 조합은 브라우저의 뒤로 가기라 건드리지 않는다
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.shiftKey || isTypingTarget(event.target)) return
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
      const current = { step, point }
      const target =
        event.key === 'ArrowRight' ? getNextPosition(current) : getPreviousPosition(current)
      if (!target) return
      event.preventDefault()
      void navigate(getScenePath(target.step, target.point))
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [step, point, isTocOpen, navigate])

  return (
    <div className="flex min-h-svh flex-col">
      <header ref={headerRef} className="sticky top-0 z-20 border-b bg-card">
        {/* 넓은 화면: [이름·예시 데이터] [진행도] [나가기] 한 줄 / 좁은 화면: 진행도가 둘째 줄로 내려간다.
            진행도에는 누르는 것이 없어 보이는 순서가 달라도 Tab 순서는 어긋나지 않는다 */}
        <div className="flex flex-wrap items-center gap-x-6 px-4 py-2 xl:h-16 xl:flex-nowrap xl:px-6">
          <div className="flex items-center gap-3">
            <p className="text-lg font-bold tracking-tight">OTT내비 데모</p>
            <p className="rounded-full border border-info bg-info-bg px-2.5 py-0.5 text-sm font-semibold text-info">
              예시 데이터
            </p>
          </div>
          <div className="order-last basis-full pb-1 xl:order-none xl:flex-1 xl:basis-auto xl:pb-0">
            <DemoProgress step={step} />
          </div>
          {/* Link가 아니라 <a>를 쓰는 이유: 데모는 로그인 확인 없이 여는 화면이라, 실제 서비스로 갈 때 앱을 새로 시작해
              로그인 상태 복원(main.tsx restoreSession)을 거치게 한다 */}
          <Button asChild variant="ghost" className="-mr-2.5 ml-auto h-11">
            <a href="/">
              <LogOutIcon aria-hidden="true" />
              나가기
            </a>
          </Button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* 머리글 높이는 tokens.css의 --header-height(64px + 테두리 1px)와 같다.
            넓은 화면(1280px~)에서만 늘 보이는 목차. 그보다 좁으면 장면이 실제 화면보다 눌려 보여 목차 창으로 바꾼다 */}
        <nav
          aria-label="데모 목차"
          className="sticky top-(--header-height) hidden h-[calc(100svh-var(--header-height))] w-64 shrink-0 overflow-y-auto border-r px-3 py-4 xl:block"
        >
          <DemoSceneList step={step} visitedSteps={visitedSteps} />
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* 장면 상자의 안쪽 폭이 실제 서비스 본문 폭(max-w-5xl에서 여백을 뺀 992px)과 비슷하게 나오는 값 */}
          {/* lg:pb-28: 강조한 부분이 장면 끝까지 닿으면 말풍선이 장면 아래로 나온다. 그 높이만큼 비워 아래 이동 막대에 가리지 않고 스크롤되게 한다 */}
          <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-4 py-6 lg:pb-28 xl:px-8 xl:pt-8">
            <div className="grid gap-2">
              <h1
                ref={headingRef}
                tabIndex={-1}
                aria-describedby="demo-scene-description"
                // 포커스 테두리를 그리지 않는다: 낭독기가 새 제목을 읽게 코드로만 옮기는 자리라 누를 수 없고, 장면의 강조 테두리와 헷갈린다
                className="w-fit text-2xl font-bold outline-none xl:text-3xl"
              >
                {scene.title}
              </h1>
              <p id="demo-scene-description" className="max-w-prose text-muted-foreground">
                {scene.description}
              </p>
              {actions}
            </div>

            {children ? (
              <div className="grid gap-3">
                <p className="flex items-start gap-1.75 text-sm text-muted-foreground">
                  <EyeIcon aria-hidden="true" className="mt-0.75 size-4 shrink-0" />
                  예시 화면이라 눌러도 동작하지 않아요. 아래 버튼으로 넘겨 보세요.
                </p>
                <DemoStage
                  position={position}
                  isCalloutFloating={isWideScreen}
                  headerRef={headerRef}
                  footerRef={footerRef}
                >
                  {children}
                </DemoStage>
                {scene.hasProviderInfo && <SourceAttribution />}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-input px-4 py-16 text-center">
                <p className="font-bold">준비 중인 장면이에요</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  다음 장면으로 넘어가거나 목차에서 다른 장면을 골라 보세요.
                </p>
              </div>
            )}
          </main>

          {/* 이전·목차·다음. 화면 아래에 붙여 긴 장면에서도 끝까지 내려가지 않고 넘길 수 있게 한다.
              pb의 env(): 아이폰 아래 홈 막대에 버튼이 가리지 않게 한다 */}
          <div
            ref={footerRef}
            className="sticky bottom-0 z-10 border-t bg-card pt-2 pb-[max(--spacing(2),env(safe-area-inset-bottom))]"
          >
            {!isWideScreen && currentPoint && (
              <DemoCallout
                point={currentPoint}
                pointNumber={point}
                pointCount={getPointCount(step)}
                isFloating={false}
              />
            )}
            <nav aria-label="장면 이동">
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 xl:px-8">
                {previous ? (
                  <Button asChild variant="outline" className="h-11 px-4">
                    <Link to={getScenePath(previous.step, previous.point)}>
                      <ArrowLeftIcon aria-hidden="true" />
                      {/* 글자를 span 하나로 묶는다. 나눠 두면 버튼의 gap이 끼어 "이전 : 요금 확인"처럼 벌어진다 */}
                      <span>
                        이전<span className="sr-only">: {getPositionName(position, previous)}</span>
                      </span>
                    </Link>
                  </Button>
                ) : (
                  <Button type="button" variant="outline" disabled className="h-11 px-4">
                    <ArrowLeftIcon aria-hidden="true" />
                    이전
                  </Button>
                )}

                <p className="hidden text-sm text-muted-foreground xl:block">
                  키보드 ← → 키로도 넘길 수 있어요
                </p>

                <Dialog open={isTocOpen} onOpenChange={setIsTocOpen}>
                  <DialogTrigger asChild>
                    <Button variant="ghost" className="h-11 px-4 xl:hidden">
                      <ListIcon aria-hidden="true" />
                      목차
                    </Button>
                  </DialogTrigger>
                  <CloseLabeledDialogContent
                    className="max-h-[calc(100svh-2rem)] grid-rows-[auto_minmax(0,1fr)] sm:max-w-md"
                    onCloseAutoFocus={(event) => {
                      if (!hasPickedSceneRef.current) return
                      hasPickedSceneRef.current = false
                      event.preventDefault()
                      headingRef.current?.focus({ preventScroll: true })
                    }}
                  >
                    <div className="grid gap-2 pr-10">
                      <DialogTitle className="text-lg font-bold">데모 목차</DialogTitle>
                      <DialogDescription>보고 싶은 장면으로 바로 갈 수 있어요.</DialogDescription>
                    </div>
                    <div className="-mx-2 overflow-y-auto px-2">
                      <DemoSceneList
                        step={step}
                        visitedSteps={visitedSteps}
                        onSelect={(picked) => {
                          hasPickedSceneRef.current = picked !== step
                          setIsTocOpen(false)
                        }}
                      />
                    </div>
                  </CloseLabeledDialogContent>
                </Dialog>

                {next ? (
                  <Button asChild className="h-11 px-4">
                    <Link to={getScenePath(next.step, next.point)}>
                      {/* 장면이 넘어갈 때만 이름을 보인다. 같은 장면 안의 다음 지점은 말풍선이 곧 알려 준다.
                        좁은 화면은 버튼 셋이 한 줄에 들어가게 늘 숨긴다(낭독기는 항상 읽는다) */}
                      <span>
                        다음
                        <span className={next.step === step ? 'sr-only' : 'max-sm:sr-only'}>
                          : {getPositionName(position, next)}
                        </span>
                      </span>
                      <ArrowRightIcon aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  // 마지막 지점. 이전의 "서비스 열기"는 나가기와 가는 곳이 같아, 가장 권하는 다음 행동으로 바꿨다. 나머지 버튼은 제목 아래(OutroActions)에 있다.
                  // 늘 보이는 이 막대에 두는 이유: 좁은 화면은 장면을 맞춰 스크롤하면 제목 아래 버튼이 화면 밖으로 나간다
                  <Button asChild className="h-11 px-4">
                    <a href="/login">내 플랜 만들어 보기</a>
                  </Button>
                )}
              </div>
            </nav>
          </div>
        </div>
      </div>
    </div>
  )
}
