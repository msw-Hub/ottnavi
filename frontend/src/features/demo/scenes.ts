import {
  FAILED_EXECUTION_ID,
  FIRST_CANDIDATE_TITLE,
  PASSED_DRAFT_ID,
  PRICED_PRODUCT,
  RESTARTED_EXECUTION_ID,
  UNMAPPED_PROVIDER_NAME,
} from '@/features/demo/data/admin'
import { DEMO_SEARCH_RESULTS } from '@/features/demo/data/catalog'
import {
  DEMO_MONTHLY_BUDGET,
  DEMO_MONTHLY_WATCH_MINUTES,
  toMonthName,
} from '@/features/demo/data/persona'
import { buildDemoPlans, countNewSubscriptions } from '@/features/demo/data/plans'
import type { DemoPoint } from '@/features/demo/focus'
import { formatMinutes, formatWon } from '@/lib/format'

/*
 * 데모(/demo)에서 넘겨 보는 장면 17개의 목록이다. 진행도·목차·이전/다음·제목이 모두 이 목록 하나를 읽는다.
 * 장면을 더하거나 순서를 바꿀 때는 여기만 고치면 된다. 화면 그림(컴포넌트)은 pages/demo/sceneViews.ts가 번호로 잇는다.
 */

/** 장면이 속한 부분. 진행 막대와 목차를 이 단위로 묶는다. */
export type DemoPartId = 'intro' | 'user' | 'admin' | 'outro'

export interface DemoPart {
  id: DemoPartId
  label: string // 화면에 보이는 이름
  theme: 'service' | 'admin' // service: 어두운 서비스 테마, admin: 관리자 화면의 밝은 테마(styles/admin-theme.css)
}

export interface DemoScene {
  step: number // 장면 번호(1부터). 주소의 ?step= 값과 같다
  partId: DemoPartId
  title: string // 장면 제목(h1, 목차)
  description: string // 장면이 무엇인지 한 문장. 자세한 설명은 points가 나눠 맡아 여기서는 되풀이하지 않는다
  // 차례로 밝게 보여 줄 부분. 장면 그림은 inert라 낭독기가 읽지 못하므로, 이 글만 이어 들어도 흐름을 알 수 있게 쓴다.
  // 비어 있으면(준비 중 장면) 지점 없이 한 번에 넘어간다
  points: DemoPoint[]
  hasProviderInfo?: boolean // 어느 OTT에서 볼 수 있는지에 기댄 화면인가. true면 틀이 JustWatch 출처를 보인다
}

export const DEMO_PARTS: DemoPart[] = [
  { id: 'intro', label: '시작', theme: 'service' },
  { id: 'user', label: '1부 사용자', theme: 'service' },
  { id: 'admin', label: '2부 관리자', theme: 'admin' },
  { id: 'outro', label: '마무리', theme: 'service' },
]

// ----- 설명에 쓰는 숫자. 예시 데이터에서 읽어, 데이터를 고쳤을 때 글과 화면이 어긋나지 않게 한다 -----
const [RECOMMENDED, SAVER, SIMPLE] = buildDemoPlans()
const [FIRST_MONTH, SECOND_MONTH, THIRD_MONTH] = RECOMMENDED.months
const WISH_COUNT = RECOMMENDED.totalCount
const BUDGET_TEXT = formatWon(DEMO_MONTHLY_BUDGET)
const WATCH_TIME_TEXT = formatMinutes(DEMO_MONTHLY_WATCH_MINUTES)
const summarizePlan = (plan: typeof RECOMMENDED) =>
  `${formatWon(plan.totalCost)}에 ${plan.scheduledCount}개`

// 장면이 붙인 표시(data-demo-focus)를 가리킨다
const mark = (id: string) => `[data-demo-focus="${id}"]`

// 4번 장면에서 찜한 작품의 카드(6번 장면). 카드에는 표시를 붙일 수 없어 안에 든 찜 해제 버튼의 이름으로 찾는다
const NEW_WISH_CARD = '[data-slot="card"]:has([aria-label="찜 해제: 오징어 게임 시즌 2"])'

// 13번 장면에서 연결하는 제공처의 선택 칸과, 그 칸이 든 줄(넓은 화면은 표의 줄, 좁은 화면은 카드)
const UNMAPPED_SELECT = `[aria-label="${UNMAPPED_PROVIDER_NAME} 매핑 서비스"]`
const UNMAPPED_ROW = `[data-slot="table-row"]:has(${UNMAPPED_SELECT}), li:has(${UNMAPPED_SELECT})`

// 16번 장면의 숫자 카드 묶음. 카드마다 붙은 표시가 없어 순서(회원, 메일, 방문자)로 고른다
const MONITORING_CARDS = '[aria-labelledby="monitoring-overview-heading"] > div'

// 순서가 곧 장면 번호다. 번호를 손으로 적지 않아 중간에 끼워 넣어도 어긋나지 않는다
const SCENE_SOURCES: Omit<DemoScene, 'step'>[] = [
  {
    partId: 'intro',
    title: '서비스 소개',
    description: 'OTT내비는 보고 싶은 작품에 맞춰 어느 달에 어느 OTT를 구독할지 계산해 줘요.',
    points: [
      {
        selector: mark('how-it-works'),
        title: '세 단계로 끝나요',
        description: '작품을 찜하고 예산과 시청 시간을 알려 주면 3개월 구독 계획이 나와요.',
      },
      {
        selector: mark('persona'),
        title: '이런 상황을 가정해 봐요',
        description: `한 달 예산은 ${BUDGET_TEXT}, 시청 시간은 ${WATCH_TIME_TEXT}이고 구독 중인 OTT 없이 보고 싶은 작품이 ${WISH_COUNT}개 있다고 해 볼게요.`,
      },
    ],
  },
  {
    partId: 'user',
    title: '홈',
    description: '로그인하지 않아도 볼 수 있는 첫 화면이에요.',
    hasProviderInfo: true,
    points: [
      {
        selector: mark('popular'),
        title: '인기 작품부터 둘러봐요',
        description:
          '최근 2년 안에 공개된 한국 작품을 인기순으로 보여 줘요. OTT를 고르면 그곳에서 볼 수 있는 작품만 남아요.',
      },
      {
        selector: `${mark('popular')} article`,
        title: '볼 수 있는 OTT가 포스터에 보여요',
        description: '오른쪽 위 로고가 지금 볼 수 있다고 확인된 OTT예요.',
      },
      {
        selector: mark('new-arrivals'),
        title: '새로 볼 수 있게 된 작품이에요',
        description: '최근 OTT에 들어왔거나 막 공개된 작품을 확인한 날짜와 함께 모았어요.',
      },
    ],
  },
  {
    partId: 'user',
    title: '작품 검색',
    description: '보고 싶은 작품을 제목으로 찾아요.',
    hasProviderInfo: true,
    points: [
      {
        selector: mark('search-form'),
        title: '제목을 입력해요',
        description: '제목의 일부만 적어도 찾을 수 있어요.',
      },
      {
        selector: mark('search-results'),
        title: `결과 ${DEMO_SEARCH_RESULTS.length}건이 나왔어요`,
        description: '검색 결과에서도 어느 OTT에 있는지 바로 보여요.',
      },
      {
        selector: `${mark('search-results')} article`,
        title: '작품을 골라 자세히 봐요',
        description: '첫 번째 작품을 누르면 상세 화면으로 가요.',
        isTap: true,
      },
    ],
  },
  {
    partId: 'user',
    title: '작품 상세',
    description: '어디서 볼 수 있는지 확인하고 찜해요.',
    hasProviderInfo: true,
    points: [
      {
        selector: mark('availability'),
        title: 'OTT 7곳을 한 번에 확인해요',
        description:
          '있음, 없음, 모름으로 나눠요. 데이터가 부족한 곳은 없다고 하지 않고 모름으로 알려요.',
      },
      {
        selector: 'button[aria-label="시즌 2 찜하기"]',
        title: '보고 싶은 시즌을 찜해요',
        description: '드라마는 시즌마다 걸리는 시간이 달라 시즌 단위로 찜해요.',
        isTap: true,
      },
      {
        selector: 'button[aria-label^="시즌 2 찜함"]',
        title: '찜했어요',
        description: "처음에는 '보고 싶음'으로 담겨요. 얼마나 보고 싶은지는 찜 목록에서 바꿔요.",
      },
    ],
  },
  {
    partId: 'user',
    title: '내 설정',
    description: '계산에 필요한 세 가지를 알려 줘요.',
    points: [
      {
        selector: '[aria-labelledby="settings-section-1"] fieldset',
        title: '구독 중인 OTT를 표시해요',
        description:
          '이미 결제한 OTT가 있으면 비용에서 빼고 계산해요. 여기서는 모두 미구독이라고 가정해요.',
      },
      {
        selector: '[aria-labelledby="settings-section-2"]',
        title: '한 달 시청 시간을 적어요',
        description: `한 달에 ${WATCH_TIME_TEXT}까지 볼 수 있어요. 이 시간을 넘지 않게 작품을 나눠 담아요.`,
      },
      {
        selector: '[aria-labelledby="settings-section-3"]',
        title: '한 달 예산을 정해요',
        description: `${BUDGET_TEXT}까지 쓸 수 있어요. 어느 달도 이 금액을 넘지 않게 계산해요.`,
      },
    ],
  },
  {
    partId: 'user',
    title: '찜 목록',
    description: `다른 작품도 찜해서 모두 ${WISH_COUNT}개가 됐어요.`,
    hasProviderInfo: true,
    points: [
      {
        selector: 'ul[aria-label="우선순위별 작품 수"]',
        closest: 'div',
        title: '우선순위는 세 단계예요',
        description: '계산은 꼭 볼 작품을 가장 먼저 챙기고, 보고 싶음, 여유될 때 순서로 넣어요.',
      },
      {
        selector: `${NEW_WISH_CARD} fieldset`,
        title: '방금 찜한 작품의 우선순위를 바꿔요',
        description: "'꼭 볼 작품'을 누르면 계산할 때 먼저 챙겨요.",
        isTap: true,
        isHintBelow: true,
      },
      {
        selector: NEW_WISH_CARD,
        title: '꼭 볼 작품이 됐어요',
        description: `이제 꼭 볼 작품은 ${RECOMMENDED.mustTotal}개예요. 이 목록으로 플랜을 계산해요.`,
      },
    ],
  },
  {
    partId: 'user',
    title: '요금 확인',
    description: '계산하기 전에 기준이 되는 값을 확인해요.',
    points: [
      {
        selector: '[aria-label="계산 기준 요약"]',
        title: '예산과 시청 시간을 다시 봐요',
        description: '앞에서 입력한 값이에요. 여기서도 바꿀 수 있어요.',
      },
      {
        selector: '[aria-label="서비스별 요금"] li',
        title: '내가 내는 요금으로 고칠 수 있어요',
        description:
          '통신사 할인처럼 실제로 내는 금액이 다르면 고쳐요. 비워 두면 기본 요금을 써요.',
      },
      {
        selector: '[aria-label="플랜 계산"] button',
        title: '이제 계산해요',
        description: '버튼을 누르면 세 가지 플랜을 한 번에 계산해요.',
        isTap: true,
      },
    ],
  },
  {
    partId: 'user',
    title: '플랜 3종 비교',
    description: '같은 찜과 예산으로 기준이 다른 플랜 세 가지를 계산했어요.',
    hasProviderInfo: true,
    points: [
      {
        selector: '[role="radiogroup"]',
        title: '비용과 볼 수 있는 작품 수가 달라요',
        description: `찜한 ${WISH_COUNT}개 중 추천형은 ${summarizePlan(RECOMMENDED)}, 절약형은 ${summarizePlan(SAVER)}, 간편형은 ${summarizePlan(SIMPLE)}를 볼 수 있어요.`,
      },
      {
        selector: 'input[value="SIMPLE"]',
        closest: 'label',
        title: '간편형은 새로 가입하는 일이 적어요',
        description: `3개월 동안 새로 가입하는 횟수가 추천형 ${countNewSubscriptions(RECOMMENDED)}번, 절약형 ${countNewSubscriptions(SAVER)}번, 간편형 ${countNewSubscriptions(SIMPLE)}번이에요.`,
      },
      {
        selector: mark('plan-summary'),
        title: '추천형을 골랐어요',
        description: `볼 수 있는 OTT를 3개월 내내 모두 구독할 때보다 ${formatWon(RECOMMENDED.savedAmount)} 적게 들어요.`,
      },
    ],
  },
  {
    partId: 'user',
    title: '달별 구독 계획',
    description: '고른 추천형 플랜을 달마다 나눠 봐요.',
    hasProviderInfo: true,
    points: [
      {
        selector: mark('first-month'),
        title: '이번 달에 구독할 OTT예요',
        description: `${toMonthName(FIRST_MONTH.month)}에는 ${FIRST_MONTH.products.length}곳을 ${formatWon(FIRST_MONTH.cost)}에 구독하고 ${FIRST_MONTH.assignments.length}개를 봐요.`,
      },
      {
        selector: mark('next-months'),
        title: '다음 두 달은 예상이에요',
        description: `${toMonthName(SECOND_MONTH.month)}은 ${formatWon(SECOND_MONTH.cost)}, ${toMonthName(THIRD_MONTH.month)}은 ${formatWon(THIRD_MONTH.cost)}이에요. 그 달에 볼 작품이 없는 OTT는 구독하지 않아요.`,
      },
      {
        selector: '[aria-labelledby="plan-unscheduled-heading"]',
        title: '담지 못한 작품은 이유를 알려 줘요',
        description: `남은 ${RECOMMENDED.unscheduled.length}개는 시청 시간이 모자라거나 볼 수 있는 곳이 확인되지 않았어요.`,
      },
      {
        selector: mark('save-plan'),
        title: '플랜을 저장해요',
        description: '저장하면 구독할 때를 메일로 알려 주고, 매월 다시 계산해요.',
        isTap: true,
      },
    ],
  },
  {
    partId: 'user',
    title: '알림 메일',
    description: '알림을 켜 두면 저장한 플랜에 맞춰 두 가지 메일을 받아요.',
    hasProviderInfo: true,
    points: [
      {
        selector: mark('mail-saved'),
        title: '저장하면 바로 와요',
        description: `이번 달에 구독할 OTT와 볼 작품이 담겨 있어요. 금액은 플랜과 같은 ${formatWon(FIRST_MONTH.cost)}이에요.`,
      },
      {
        selector: mark('mail-monthly'),
        title: '매월 1일에도 와요',
        description:
          '최신 정보로 다시 계산한 이번 달 계획이에요. 달라진 점이 있으면 함께 알려 줘요.',
      },
    ],
  },
  {
    partId: 'user',
    title: '변경 내역',
    description: '한 달 뒤, 다시 계산한 결과가 저장한 플랜과 달라졌어요.',
    hasProviderInfo: true,
    points: [
      {
        selector: `${mark('change')} article button`,
        title: '무엇이 바뀌었는지 한 줄로 보여요',
        description: '누르면 바뀐 이유와 달라진 내용이 펼쳐져요.',
        isTap: true,
      },
      {
        selector: `${mark('change')} article section:nth-of-type(1)`,
        title: '왜 바뀌었는지 알려 줘요',
        description: '작품이 OTT에서 빠지거나 다 본 작품을 표시하면 결과가 달라져요.',
      },
      {
        selector: `${mark('change')} article section:nth-of-type(2)`,
        title: '구독이 어떻게 달라졌는지 비교해요',
        description: `저장한 플랜에서 ${toMonthName(THIRD_MONTH.month)}은 ${formatWon(THIRD_MONTH.cost)}이었어요. 한 달이 지나 새로 계산에 들어온 달도 보여요.`,
      },
      {
        selector: `${mark('change')} article section:nth-of-type(3)`,
        title: '빠진 작품과 들어온 작품이에요',
        description: '지난번에 시간이 모자라 담지 못한 작품이 새로 생긴 달에 들어왔어요.',
      },
    ],
  },
  {
    partId: 'admin',
    title: '수집',
    description: '작품과 제공처 정보를 매일 새로 모으고, 잘 끝났는지 확인해요.',
    points: [
      {
        selector: mark('history'),
        title: '매일 자동으로 모아요',
        description: '언제 돌았고 몇 건을 처리했는지, 바뀐 작품은 몇 개인지 기록이 남아요.',
      },
      {
        selector: `${mark('history')} ol[aria-label="단계별 진행"]`,
        closest: 'div',
        title: '어디까지 왔는지 보여요',
        description: '영화와 드라마 정보를 받고 볼 수 있는 OTT를 판정하는 순서로 진행돼요.',
      },
      {
        selector: `[data-restart-for="${FAILED_EXECUTION_ID}"]`,
        title: '실패하면 다시 실행해요',
        description: '외부 데이터의 응답이 늦어 멈췄어요. 멈춘 단계와 이유를 보고 다시 실행해요.',
        isTap: true,
      },
      {
        selector: `[data-run-row="${RESTARTED_EXECUTION_ID}"]`,
        title: '이번에는 끝까지 마쳤어요',
        description: '멈춘 곳부터 이어 받아 처리한 수가 적어요. 실패한 기록도 그대로 남아요.',
      },
    ],
  },
  {
    partId: 'admin',
    title: '제공처 매핑',
    description: '외부 데이터의 제공처 이름을 서비스가 다루는 OTT 7곳에 연결해요.',
    hasProviderInfo: true,
    points: [
      {
        selector: mark('providers'),
        title: '외부에서 온 이름이에요',
        description: '같은 OTT도 요금제마다 다른 이름으로 와서, 어느 OTT인지 정해 둬야 해요.',
      },
      {
        selector: UNMAPPED_ROW,
        title: '처음 보는 이름이 들어왔어요',
        description: '연결하기 전에는 이 제공처의 작품을 계산에 쓰지 않아요.',
      },
      {
        selector: UNMAPPED_SELECT,
        title: '어느 OTT인지 골라요',
        description: '티빙을 고르고 등급을 광고형으로 바꿔 저장해요.',
        isTap: true,
      },
      {
        selector: UNMAPPED_ROW,
        title: '티빙에 연결했어요',
        description: '다음 수집부터 이 제공처의 작품도 티빙에서 볼 수 있는 작품으로 다뤄요.',
      },
    ],
  },
  {
    partId: 'admin',
    title: '상품·요금',
    description: 'OTT 요금제와 묶음 상품을 등록하고 요금이 바뀌는 날짜를 관리해요.',
    points: [
      {
        selector: mark('products'),
        title: '플랜 계산에 쓰는 요금이에요',
        description: '1부에서 본 플랜도 이 요금으로 계산했어요. 여러 OTT를 묶은 상품도 등록해요.',
      },
      {
        selector: `[data-selected]:has([aria-label="${PRICED_PRODUCT.productName} 수정"]) button`,
        title: '상품을 골라요',
        description: '이름을 누르면 지금까지의 요금 이력이 열려요.',
        isTap: true,
      },
      {
        selector: mark('price-history'),
        title: '지난 요금도 지우지 않아요',
        description: '지난 요금, 지금 요금, 예정된 요금이 적용 기간과 함께 남아요.',
      },
      {
        selector: `${mark('price-history')} li:first-child`,
        title: '바뀔 요금을 미리 넣어 둬요',
        description: '적용 시작일부터 새 요금으로 계산해요. 여기 나온 요금 변경은 지어낸 예시예요.',
      },
    ],
  },
  {
    partId: 'admin',
    title: '줄거리 번역',
    description:
      '영어로만 있는 줄거리를 AI로 번역하고 검토해요. 실제 서비스에는 아직 켜지 않은 도구예요.',
    points: [
      {
        selector: `[aria-label="${FIRST_CANDIDATE_TITLE} 번역 초안 만들기"]`,
        title: '영어 줄거리를 번역해요',
        description: '한국어 줄거리가 없는 작품이 찜이 많은 순서로 모여요.',
        isTap: true,
      },
      {
        selector: mark('drafts'),
        title: '번역문을 자동으로 검사해요',
        description:
          '결과는 성공, 주의, 실패로 나뉘어요. 말투가 다르면 주의, 원문의 숫자가 빠지면 실패예요.',
      },
      {
        // 초안 줄의 버튼에는 이름표가 없어 자리로 찾는다: [펼치기][수정][반영] 중 셋째
        selector: `li:has(#draft-${PASSED_DRAFT_ID}-detail) button:nth-of-type(3)`,
        title: '읽어 보고 반영해요',
        description: '반영하기 전에는 이용자에게 보이지 않고, 실패한 초안은 반영할 수 없어요.',
        isTap: true,
      },
      {
        selector: mark('result'),
        title: '한국어 줄거리로 바뀌었어요',
        description: '반영한 번역이 어색하면 영어 줄거리로 되돌릴 수 있어요.',
      },
    ],
  },
  {
    partId: 'admin',
    title: '모니터링',
    description: '서비스가 잘 돌아가는지 한곳에서 확인해요. 숫자는 모두 지어낸 예시예요.',
    points: [
      {
        selector: `${MONITORING_CARDS} > :nth-child(1)`,
        title: '회원이 얼마나 쓰는지 봐요',
        description: '가입한 회원, 플랜을 저장한 회원, 알림을 켠 회원의 수예요.',
      },
      {
        selector: `${MONITORING_CARDS} > :nth-child(2)`,
        title: '알림 메일이 잘 나갔는지 봐요',
        description: '최근 7일 동안 보낸 메일과 기다리는 메일, 실패한 메일의 수예요.',
      },
      {
        selector: `${MONITORING_CARDS} > :nth-child(3)`,
        title: '방문자 수도 함께 봐요',
        description: '방문 통계에 동의한 방문자만 세서 실제보다 적게 나와요.',
      },
      {
        selector: 'section:has(> ul)',
        title: '자세한 기록은 전용 도구에서 봐요',
        description: '서버 상태, 오류 기록, 이상 알림을 보는 바깥 도구로 이어 줘요.',
      },
    ],
  },
  {
    partId: 'outro',
    title: '정리',
    description: '여기까지가 OTT내비예요. 이제 내 작품으로 직접 계산해 보세요.',
    points: [
      {
        selector: mark('summary'),
        title: '플랜 하나에 두 흐름이 이어져요',
        description:
          '사용자가 찜부터 알림까지 이어 가는 동안 관리자는 계산에 쓰는 데이터와 요금을 돌봐요. React, Spring Boot, PostgreSQL, Redis로 만들었어요.',
      },
    ],
  },
]

export const DEMO_SCENES: DemoScene[] = SCENE_SOURCES.map((scene, index) => ({
  ...scene,
  step: index + 1,
}))

export const FIRST_STEP = 1
export const LAST_STEP = DEMO_SCENES.length

/** 데모 안의 위치: 장면 번호와 그 장면 안의 지점 번호(둘 다 1부터). */
export interface DemoPosition {
  step: number
  point: number
}

/** 장면의 지점 수. 지점이 없는 장면(준비 중)도 한 번은 멈추므로 1이다. */
export function getPointCount(step: number): number {
  return Math.max(1, getScene(step).points.length)
}

// 주소 값을 1~max의 정수로 바꾼다. 아니면 1이다.
// Number()만 쓰지 않는 이유: '1e1'이나 ' 8 ', '8.0'도 숫자로 읽혀 뜻하지 않은 곳이 열린다. 숫자 글자만 받는다
function parseNumber(value: string | null, max: number): number {
  if (value === null || !/^\d{1,3}$/.test(value)) return 1
  const number = Number(value)
  return number >= 1 && number <= max ? number : 1
}

/** 주소(?step=8&point=2)를 위치로 바꾼다. 없거나 잘못된 값은 각각 1번으로 본다. */
export function parsePosition(params: URLSearchParams): DemoPosition {
  const step = parseNumber(params.get('step'), LAST_STEP)
  return { step, point: parseNumber(params.get('point'), getPointCount(step)) }
}

/** 장면으로 가는 주소를 만든다. 첫 지점은 point를 붙이지 않아 같은 곳의 주소가 둘이 되지 않게 한다. */
export function getScenePath(step: number, point = 1): string {
  return point === 1 ? `/demo?step=${step}` : `/demo?step=${step}&point=${point}`
}

/** 다음 위치. 장면의 마지막 지점이면 다음 장면의 첫 지점이고, 맨 끝이면 null이다. */
export function getNextPosition({ step, point }: DemoPosition): DemoPosition | null {
  if (point < getPointCount(step)) return { step, point: point + 1 }
  return step < LAST_STEP ? { step: step + 1, point: 1 } : null
}

/** 앞 위치. 장면의 첫 지점이면 앞 장면의 마지막 지점이고, 맨 앞이면 null이다. */
export function getPreviousPosition({ step, point }: DemoPosition): DemoPosition | null {
  if (point > 1) return { step, point: point - 1 }
  return step > FIRST_STEP ? { step: step - 1, point: getPointCount(step - 1) } : null
}

export function getScene(step: number): DemoScene {
  return DEMO_SCENES[step - 1]
}

export function getPart(partId: DemoPartId): DemoPart {
  return DEMO_PARTS.find((part) => part.id === partId)!
}

export function getScenesOfPart(partId: DemoPartId): DemoScene[] {
  return DEMO_SCENES.filter((scene) => scene.partId === partId)
}
