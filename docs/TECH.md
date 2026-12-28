# OTT내비(ottnavi) TECH — 설계 결정과 함정

이 문서는 [PRD](./PRD.md), [ERD](./ERD.md), [backend.md](../.claude/rules/backend.md), [frontend.md](../.claude/rules/frontend.md), [api-contract.md](../.claude/rules/api-contract.md)에 **없는** 설계 결정과 검증 중 발견한 함정만 다룬다. 요구사항·스키마·코딩 규칙·스택 목록은 위 문서가 기준이고, 여기서는 반복하지 않는다.

- 근거 우선순위: PRD 11절 확정 → PRD 본문 → ERD → rules. [기획서](./proposal_v6.md)는 v7 요약본이라 근거로 쓰지 않는다.
- 출처 표기: `R`=PRD, `E`=ERD, `rules`, `c7`=context7 확인, `web`=공식 문서 확인, `도출`=문서 근거 없이 이 문서에서 정한 설계.
- PRD 11절의 결정 필요 항목은 `R11-번호`로, 이 문서가 올린 결정 필요 항목은 `T-번호`로 참조한다. T 항목은 7절이 단일 출처다.
- 저장소 상태(2026-10-04): `backend/`·`frontend/`·`docs/api/`·`infra/` 골격이 생겼고 CI(`.github/workflows/`)와 `vercel.json`은 아직 없다. 스택은 rules를 따르고, 확인한 버전은 6절에 적는다.

---

## 1. 계산 엔진 (FR-12·13)

> 결정 현황: T-1~T-8 확정, T-9 결정 필요(7절).

계산 규칙의 정의는 R 5.4(FR-12)가 기준이다. `ExactSolver`와 `GreedySolver`는 `PlanSolver` 하나를 구현하고(rules), 배정 규칙은 공유한다. 두 구현의 차이는 "구독 조합을 고르는 방법"뿐이다. 목적함수는 **비교기와 시작 조합(baseline)을 묶은 `PlanObjective`를 `solve(input, PlanObjective)`의 인자로 받는다**(플랜 유형별 기준, PRD 11절 35번. 추천형은 baseline이 없고, 절약형·간편형은 추천형 결과의 조합이 baseline이다). `solve(input)`은 `PlanObjective.recommended(input)`으로 위임한다. 알고리즘 전체 설명은 `docs/guides/ENGINE_ALGORITHM.md`.

**목적함수 비교(사전식, 추천형).** ① `mustCompleted` 큰 쪽 → ② `score`(WANT 2, MAYBE 1) 큰 쪽 → ③ `totalCost` 작은 쪽 → ④ 모두 같으면 **조기 시청**(달 0→1→2 순서로 "그 달까지(포함) 시청 완료한 꼭 작품 수, 같으면 점수 합"을 비교해 먼저 다른 달에서 큰 쪽. 시청 완료 달은 `UnitResult.completedMonthIndex`, 점수는 그 달에 얻는다고 본다. 예: 같은 점수·비용이면 `[[1],[2,3],[]]`이 `[[],[1],[2,3]]`보다 좋다. 2026-10-10 사용자 결정) → ⑤ **결제 미루기**(달 0→1→2 순서로 그 달에 **새로 돈이 드는 상품 수**를 비교해 먼저 다른 달에서 적은 쪽, FREE와 이번 달 이미 낸 SUBSCRIBED는 세지 않음. 2026-10-09 사용자 결정, 2026-10-10에 ④에서 ⑤로 내려감: 맨 앞에 두면 같은 점수·비용일 때 항상 가장 늦은 달에 구독해 첫 달을 비우고 매월 재계산하면 결제가 영원히 미뤄진다) → ⑥ 그래도 같으면 달별 상품 ID 사전순(도출: 정답 테스트를 결정적으로 만들기 위해).

**플랜 유형별 비교기(2026-10-09 사용자 결정, PRD 5.4·11절 35번).** 세 유형 모두 ① `mustCompleted` 큰 쪽으로 시작한다. 절약형·간편형은 `minScore = ceil(추천형 score × 0.7)`를 쓰므로 **추천형을 먼저 풀고** 그 점수로 비교기를 만든다(도출).
- 절약형: ① → ② `score >= minScore`인 쪽 → ③ `totalCost` 작은 쪽 → ④ `score` 큰 쪽 → ⑤ 조기 시청 → ⑥ 결제 미루기 → ⑦ 달별 상품 ID 사전순.
- 간편형: ① → ② `score >= minScore`인 쪽 → ③ **새로 가입하는 횟수**(어떤 달에 선택했고 지난달에는 선택하지 않은 상품마다 1회, `SUBSCRIBED` 상품은 0번째 달에도 구독한 것으로 봄, 연속 유지는 다시 세지 않음. 2026-10-09 사용자 결정) 작은 쪽 → ④ `totalCost` 작은 쪽 → ⑤ `score` 큰 쪽 → ⑥ 조기 시청 → ⑦ 결제 미루기 → ⑧ 달별 상품 ID 사전순.
- 동치 제거(아래 "완전탐색")는 추천형에서만 쓴다. 절약형·간편형 완전탐색은 후보 상품으로 만든 예산 이하 모든 조합을 훑는다(간편형의 가입 횟수는 앞뒤 달 선택에 걸려 있어서 달별로 독립적인 대표 선정이 성립하지 않는다. MVP 최대 약 210만 평가, 유형 3개라 약 3배. Task 040에서 측정했고 단위 30개 기준 절약형 약 1.6초·간편형 약 1.8초). 완전탐색 결과는 해당 유형 비교기로 후보 상품의 모든 조합을 평가해 고른 최선과 같아야 한다.
- 세 유형의 결과 `selection`이 같으면 응답은 하나로 합치고 유형 이름을 함께 보여준다(화면).

**배정 규칙(고정).**
- 정렬: 시청 가능 상품이 없는 단위(NO_PROVIDER·UNKNOWN)는 시간을 쓰지 않으므로 맨 뒤(결과 목록 순서만 바뀜) → 우선순위 높은 순 → 필요 분 짧은 순 → `watchUnitId` 순(마지막 기준은 도출). 정렬은 `PlanInput` 생성자가 한 번 하고 불변으로 보관한다.
- 볼 수 있는 가장 이른 달부터 남은 시청 시간에 채운다. 한 달보다 긴 시즌은 그 시즌을 볼 수 있는 상품이 선택된 **연속된 달**에 서비스와 상관없이 이어서 나눠 배정하고(예: 1월 넷플릭스, 2월 티빙, 2026-10-09 사용자 결정) 다 본 달에 점수를 준다. 실제로 시청하는 달도 연속이어야 해서 가운데 달의 배정이 0분이면 이어 보기가 끊긴 것으로 보고 나눌 수 없으며(미배정, 일부 배정 시간은 풀림), 마지막 조각을 빼고 한 달에 최소 120분(`MIN_LONG_SEASON_SEGMENT_MINUTES`, R11-34)씩 나눠 본다(시작 달의 남은 시간이 120분 미만이면 다음 달부터 시도, 이어 가는 달의 남은 시간이 잔여 분보다 적으면서 120분 미만이면 끊긴 것으로 봄, 월 시청 가능 시간이 120분 미만이면 긴 시즌은 시작할 수 없음). 달마다 어느 상품으로 본 분량인지를 기록하고(같은 달에 볼 수 있는 상품이 둘이면 ID가 작은 쪽), 월 시청 가능 시간은 서비스와 무관하게 그 달 전체에서 센다. 3개월 안에 끝나지 않으면 배정하지 않는다(도출).
- 번들은 상품 하나로 다루고 "모름"은 시청 가능으로 세지 않는다(R). SUBSCRIBED 상품은 평가기가 0번째 달에 선택에 없어도 비용 0으로 시청 가능한 것으로 취급한다(1·2번째 달은 선택해야 유지되고 가격이 든다). 쿠팡플레이 포함 여부(R11-13)는 입력 단계 필터로 받아 엔진은 바뀌지 않는다. 다만 `plan` 변환(Task 063)이 상품을 걸러낼 때 단위의 시청 가능 상품 ID 집합에서도 같은 상품을 함께 걸러야 한다(`PlanInput` 생성자는 시청 가능 상품 ID가 `products`에 없으면 예외를 던진다). 상품은 최대 32개까지 평가할 수 있다(`Evaluator`의 `int` 비트마스크 한계, 2단계에서 더 필요하면 `long`으로 확장).

**시즌 순서 규칙(2026-10-10 사용자 결정, PRD 5.4·11절 37번, 구현 완료: Task 040 후속 항목 S).** 배정 규칙에 제약이 하나 더해진다. 같은 시리즈(`title_id`가 같음)의 시즌은 번호 순서대로 시청 완료하고, 뒤 시즌의 시청 완료 달은 앞 시즌의 시청 완료 달 이상이어야 한다(같은 달이면 앞 시즌을 먼저 보는 것으로 봄). 앞 시즌이 찜 목록에 없거나 "다 봤음"이면 제약이 없고(찜 목록에 있는 직전 시즌만 기준), 앞 시즌이 3개월 안에 시청 완료되지 못하면 뒤 시즌은 미배정이다(이유 코드는 기존 4종 중 TIME으로 확정. 단 뒤 시즌 자신의 서비스가 어느 달에도 선택되지 않았으면 기존 판정 순서(NO_PROVIDER → UNKNOWN → BUDGET → TIME)대로). 시작 달은 제약하지 않아서 뒤 시즌이 앞 시즌의 시청 완료 달보다 먼저 시작해도 되고, 제약은 시청 완료 달 비교뿐이다(확정). 이 변경이 엔진에 준 영향은 다음과 같고 모두 구현됐다. 구현은 `PlanInput`의 `pullUpEarlierSeasons`(정렬 뒤 앞 시즌 끌어올리기)와 `Evaluator`의 `prereqIndexes`·`blockedAlways`(배정할 때 앞 시즌 완료 달 확인), 검증은 독립 구현 `OracleAssigner` 대조다. 동작 설명은 `docs/guides/ENGINE_ALGORITHM.md` 3.6절·5.3절·11절.
- **모델 변경.** 시청 단위(`WatchUnit`)가 시리즈 식별자와 시즌 번호를 가져야 한다(영화는 시즌 번호 없음). `PlanInput`은 이를 검증하고 정렬 기준과 함께 불변으로 보관한다. `plan` 입력 변환(Task 063)이 `title_id`·`season_number`를 채운다.
- **배정 규칙 변경.** 배정 규칙(`Evaluator`)의 정렬(시청 가능 없음 → 우선순위 → 필요 분 → ID)과 이 제약이 충돌할 수 있다(예: 뒤 시즌이 우선순위가 높거나 짧아서 먼저 배정되는 경우). 풀이 방향은 **앞 시즌 끌어올리기로 확정**(2026-10-10 사용자 결정, A안, 구현 정의는 같은 날 설계 검토로 정정)이다. (1) 방식: 기존 정렬(시청 가능 여부 → 우선순위 → 필요 분 → ID)로 정렬한 뒤 한 번 훑으면서, 어떤 시즌을 내보낼 때 같은 시리즈의 아직 나오지 않은 앞 시즌들을 시즌 번호 순으로 그 시즌 바로 앞에 끼워 넣는다. 그래서 앞 시즌이 항상 뒤 시즌보다 먼저 배정된다. 우선순위와 상관없이 적용한다(뒤 시즌이 WANT이면 MAYBE인 앞 시즌도 당겨진다). 점수와 꼭 시청 완료 수는 각 시즌의 원래 우선순위를 쓰고 필요 분·ID 순도 원래 값이다. 앞 시즌이 찜 목록에 없거나 "다 봤음"이면 끌어올릴 대상이 없다. (2) 끌어올림 제외: 뒤 시즌이나 그 앞 시즌 중에 "정적으로 시청 완료가 불가능한" 시즌이 하나라도 있으면 그 시즌을 내보낼 때는 앞 시즌을 끌어올리지 않는다(그 뒤 시즌은 어차피 TIME이라 앞 시즌이 시간을 선점하면 손해). 정적 불가능: ① FREE·SUBSCRIBED 상품이 아니면서 예산 안의 후보 상품이 하나도 없음(어느 상품으로도 볼 수 없거나 항상 예산 초과), ② 필요 분 > 3개월 시청 용량(월 시청 시간 × 3), ③ 긴 시즌(한 달 시청 시간보다 김)인데 월 시청 시간 < 120분. 시청 불가(볼 수 있는 상품이 전혀 없음) 단위는 기존처럼 맨 뒤에 둔다. (3) 한계: 배정은 "가능한 만큼 채우는" 규칙이라, 예를 들어 월 300분이고 앞 시즌이 마지막 달에 250분으로 시청 완료되고 뒤 시즌이 400분이면 뒤 시즌은 TIME이 될 수 있다(나눠 보면 가능한 경우도 포함). 이 한계는 정답 세트 케이스(15~21)로 고정했다. (4) 알려진 모서리: 예산 밖 조합을 평가기에 직접 넣으면 평가기가 정적 불가능 판정을 조합과 무관하게 쓰기 때문에 오라클과 결과가 어긋날 수 있어 그 경우는 정의하지 않는다. Solver는 달마다 예산 이하 조합만 넘기므로 운영 경로에는 영향이 없다(`KnownCornerOffBudgetTest`로 고정). 나머지 세부(시작 달 비제약, TIME 이유 코드)는 PRD 5.4를 따른다.
- **재검증(완료).** (1) 038의 정답 테스트(T1~T20)는 시즌 번호가 없는 단위로 그대로 통과하고, 시즌 순서 케이스(같은 달, 앞 시즌 미완료, 찜 목록에 앞 시즌 없음 등)를 정답 세트 15~21로 추가했다. (2) 039 S7 동치 제거는 "그 달에 볼 수 있게 되는 시청 단위 집합이 같으면 배정·시청 완료 달이 같다"는 전제 위에 있는데, 시즌 순서가 들어가도 전수 탐색 대조에서 반례가 없었다(`ExactSolverOracleExactnessTest`, 동치 제거를 좁히지 않음). (3) 040 정답 세트의 기대값을 다시 만들었다.
- **절감액 기준 `all_subscribe_cost`(PRD 5.4, 11절 38번)** 는 엔진 결과가 아니라 `plan` 계산 서비스(Task 063·064)가 같은 입력(찜한 안 다 본 작품의 시청 가능 상품, 적용 가격, 구독 상태)으로 계산한다. 엔진은 바뀌지 않는다.

**번들·저가형 요금제(Task 076, 2026-10-17 사용자 결정, PRD 11절 9·33번).** 설계와 흐름은 `docs/guides/BUNDLE_PRICE_MODE_FLOW.md`다.
- **서비스별 단품 선택 규칙.** `CalcCandidateRules`가 입력 조립 단계(`plan`)에서 서비스마다 계산에 쓸 단품을 1개로 줄인다. 모드 끔은 표준 단품 중 적용 금액이 가장 싼 것(표준이 없으면 저가형 중 가장 싼 것), 켬은 모든 단품 중 가장 싼 것이다. 번들은 끔이면 표준 번들만, 켬이면 전부 후보다. 가격 상한(100만 원) 초과 상품은 선택 전에 먼저 뺀다.
- **S1b(서비스 겹침 금지).** 엔진은 구성 서비스가 겹치는 두 상품이 한 달에 함께 든 부분집합을 버린다. 번들의 구독 상태는 항상 `NONE`이라, 0번째 달에 구독 중인 서비스와 겹치는 번들은 S6 확장으로 0번째 달 후보에서만 뺀다(1·2번째 달은 번들이 후보로 남고 구독 중 단품과의 동시 선택은 S1b가 막는다). 입력 해시는 v3로 상품 문자열에 구성 서비스 ID가 들어간다.
- **모드를 바꿔도 저장된 ACTIVE 플랜은 그대로다.** 모드는 다음 계산·재계산부터 반영하고, 모드 때문에 상품이 바뀌어도 변경 내역 이유 4종에 해당하지 않으면 변경 내역에 기록되지 않는다.
- **배정 서비스**는 (작품이 AVAILABLE인 서비스) ∩ (상품 구성) 중 ID가 가장 작은 서비스다(`PlanDraftMapper.assignedServiceId`, 저장과 응답이 같은 함수를 쓴다).

**완전탐색 → 그리디 전환.**
- 완전탐색: 먼저 **후보 상품에서 쓸모없는 상품을 뺀다**(결과를 바꾸지 않는 제외, 2026-10-09: FREE 상품은 선택하지 않아도 보이므로 모든 달에서, SUBSCRIBED는 0번째 달에서 빼고, 어떤 시청 단위도 볼 수 없는 상품과 월 가격이 예산을 넘는 상품도 뺀다). 그다음 달마다 예산 이하 상품 부분집합을 만들고, **동치 제거**(추천형만)를 한 뒤 3개월을 중첩 순회한다. 동치 제거는 그 달에 볼 수 있게 되는 시청 단위 집합이 완전히 같은 부분집합끼리 묶어, "그 달만 그 부분집합이고 나머지 달은 비운 조합"을 추천형 비교기로 비교한 1등 하나만 남기는 것이다(비용·조기 시청·결제 미루기·ID 순 동점 규칙이 비교기에서 그대로 나오고 결과를 바꾸지 않는다. 같은 시청 단위 집합이면 배정과 시청 완료 달이 같아 조기 시청도 같다). 이전 설계의 "비용이 같거나 높고 시청 가능 집합이 부분집합인 조합 제거"는 쓰지 않는다. 배정이 우선순위 순이라 볼 수 있는 작품이 늘면 앞 순서 작품이 그 달 시간을 먼저 차지해 뒤 순서 긴 시즌의 이어 보기를 막는 경우가 있어 단조성이 없고, 실제 평가기로 점수 2가 1로 떨어지는 반례가 확인됐다(Task 039 설계, 2026-10-09). MVP(STANDARD 단품 7개)는 달마다 최대 128, 3개월 최대 약 210만 평가이고, 평가 1회는 O(n log n)이다. 2단계에서 상품 수 P가 늘면 2^P로 커진다.
- 그리디: 0번째 달부터 앞선 달을 고정하고, 뒤의 달은 빈 집합으로 둔 채 해당 플랜 유형의 목적함수가 가장 좋다고 보는 조합 하나를 달마다 고른다(R 5.4, 2026-10-09 확정). 뒤의 달을 보지 못해 긴 시즌에서 완전탐색보다 나쁠 수 있다. 절약형·간편형은 점수 하한이 3개월 기준이라 이 방식으로는 빈 플랜이 나오기 쉬워서, 그리디일 때는 추천형 결과를 시작점으로 삼아 달마다 그 달 선택만 바꿔 3개월 전체를 평가하고 더 좋아지지 않을 때까지 반복한다(꼭 시청 완료 수가 같은 한 점수 하한 유지와 비용·가입 횟수가 추천형 이하임이 보장된다. 추천형이 그리디라 최적이 아니면 꼭 시청 완료 수가 더 큰 조합으로 바뀔 수 있고, 이는 유형 비교기 ①(꼭 시청 완료 수 최우선)에 맞는 개선이라 허용하며 이때는 이 보장을 적용하지 않는다. 2026-10-09).
- 전환: 완전탐색 기본, **후보 조합 수가 상한을 넘으면 그리디**로 대체한다(T-4 확정). 상한 값은 R11-30으로 잠정 확정했다(128³ = 2,097,152. 단품만이면 항상 완전탐색이고 번들이 더해져 후보가 늘면 상한을 넘을 수 있다. Task 040 측정, Cloudtype 실측은 Task 100에서 확인). 후보 상품이 20개를 넘으면 두 Solver 모두 예외를 던지지만 20개도 메모리상 실용 한계가 아니므로(2^20개 집합, 수백 MB) 2단계에서 상품이 늘면 한도 재검토가 필요하다(Task 039 검수, 2026-10-10). 선택된 알고리즘은 `plan.algorithm`에 남는다(E).
- 이유 코드는 `NO_PROVIDER` → `UNKNOWN` → `BUDGET`(그 서비스가 어느 달에도 선택되지 않음, 도출) → `TIME`(선택된 달은 있으나 시간 부족, 도출) 순으로 첫 번째로 맞는 것을 쓴다.

**`input_hash` 캐시.** 정규화한 입력(정렬된 단위·상품·가격, 예산, 시청 분, `data_as_of`)의 SHA-256을 키로 Redis `planCalc` 캐시에 결과를 둔다(도출). 가격과 `data_as_of`가 키에 들어가므로 별도 무효화가 필요 없다. 캐시가 맞아도 DRAFT 저장은 항상 한다. FR-13 측정은 같은 `input_hash`로 두 Solver를 돌려 `calc_run`에 남기고, 계산 시간은 3회 중앙값으로 본다(도출).

---

## 2. 플랜 저장 흐름 (FR-12·14, R11-7 확정)

```mermaid
stateDiagram-v2
  [*] --> DRAFT: calculate
  DRAFT --> DRAFT: 재계산(기존 DRAFT와 하위 행 삭제 후 생성)
  DRAFT --> ACTIVE: activate(data_as_of가 최신 수집 이후일 때만)
  ACTIVE --> ARCHIVED: 새 플랜 저장 또는 매월 재계산
  [*] --> ACTIVE: 매월 재계산(DRAFT 없이, previous_plan_id 연결)
```

**계산(`calculatePlan`).** 입력 수집(readOnly) → 엔진 실행(트랜잭션 밖, CPU만) → 쓰기 트랜잭션 순이다. 쓰기 트랜잭션은 다음 순서다.
1. `users` 행을 `FOR UPDATE`로 잠가(`UserQueryService.lockUser`) 같은 사용자의 동시 계산을 직렬화한다(도출). 없으면 더블 클릭 시 `UNIQUE(user_id, plan_type) WHERE status='DRAFT'` 위반이 난다. 저장(`activatePlan`)과 매월 재계산도 같은 잠금을 쓴다. 설정·찜·요금 쓰기도 모두 `users` 행을 잠그므로 같은 행을 잠가야 교착(deadlock detected)이 없고, 같은 사용자가 두 유형을 동시에 저장할 때도 마찬가지다(Task 032 db-reviewer 검토 후 확정, `user_setting`에서 `users`로 바꾼 것은 Task 064, 2026-10-16 사용자 승인).
2. 기존 DRAFT(세 유형 전부)를 벌크 JPQL 한 문장으로 삭제한다. 하위 행은 FK `ON DELETE CASCADE`가 지운다(T-1 확정). 이 삭제는 트랜잭션에서 엔티티를 읽기 전 첫 동작이다.
3. 유형별 새 DRAFT(최대 3개)와 하위 행, 유형별 `calc_run`을 저장한다. 엔진 실행은 추천형을 먼저 풀고 그 점수로 절약형·간편형 기준을 만든다(트랜잭션 밖).

**쓰기 구조(Task 064 구현).**
- 흐름: 트랜잭션 없는 `PlanCalculateService` → 읽기 조립(`PlanInputService`, readOnly) → 엔진(`PlanSolveService`, 트랜잭션 밖) → 쓰기(`PlanDraftWriter`, 쓰기 트랜잭션). 세 단계가 서로 다른 빈이라 각자 트랜잭션이 프록시를 거쳐 적용된다.
- 잠금 직후 기존 DRAFT를 벌크 삭제하고, `data_as_of`는 입력을 조립한 시점의 값을 저장한다.
- 같은 사용자의 동시 계산은 직렬화되며 나중 요청이 앞 요청의 DRAFT를 덮어쓴다.
- 캐시(`planCalc`) 키는 `e1:` + 입력 해시이고, 엔진 규칙이 바뀌면 접두 버전을 올려 옛 결과를 쓰지 않게 한다.

**저장(`activatePlan`)과 409 규칙.**
1. `users` 행을 `FOR UPDATE`로 잠가(`UserQueryService.lockUser`, 계산 쓰기와 같은 잠금) 같은 사용자의 저장·재계산을 직렬화한 뒤, 사용자가 고른 DRAFT가 본인 것인지 확인한다. 없음·남의 것·DRAFT가 아님(이미 ACTIVE·ARCHIVED, 재계산으로 삭제)은 모두 404 `PLAN_DRAFT_NOT_FOUND`다(DRAFT 행 자체는 잠그지 않는다). 저장이 끝나면 같은 사용자의 나머지 DRAFT를 벌크 삭제한다(PRD 11절 35번).
2. `data_as_of`(TIMESTAMPTZ)가 최신 수집 완료 시각(수집 Job의 마지막 COMPLETED 종료 시각, `BATCH_JOB_EXECUTION` 조회, 도출. 검색·상세·찜 목록 응답의 `dataAsOf`도 같은 시각을 한국 날짜로 바꾼 값이다, Task 032 D9)보다 이르면 **409 `PLAN_DRAFT_STALE`**로 막는다. 판정 기준(Task 066 구현): `plan.data_as_of` < 최신 수집 완료 시각이면 409, 같으면 통과, 완료된 수집이 없으면 비교할 기준이 없어 통과한다.
   - 이 기준은 수집이 매일 돌기 때문에 대부분의 DRAFT가 다음 날이면 막힌다.
   - MVP 대응: 프론트가 409 `PLAN_DRAFT_STALE`을 받으면 자동으로 재계산을 요청해 새 결과를 보여준다(도출).
   - 2단계 개선 후보: 판정 기준을 좁히는 안은 T-9(결정 필요).
3. **함정: 기존 ACTIVE를 ARCHIVED로 바꾸고 명시적으로 flush한 뒤** DRAFT를 ACTIVE로 바꾸고 `previous_plan_id`를 연결한다. 부분 유니크 인덱스 `UNIQUE(user_id) WHERE status='ACTIVE'`는 문장마다 검사되므로, Hibernate의 UPDATE 순서에 맡기면 ACTIVE가 잠시 두 개가 되어 위반이 난다.
4. SUBSCRIBE_GUIDE outbox 행 생성은 **MVP에서 하지 않고 Task 073에서 추가한다**(R-6 결정, 발송기 없이 쌓인 행이 2단계 배포 때 한꺼번에 나가는 것을 막기 위함). 073(2~3단계) 구현: 저장 트랜잭션 마지막에 `PlanActivatedEvent`를 발행하고, `SubscribeGuideListener`(`@Async` + `@TransactionalEventListener(AFTER_COMMIT)`, 메서드에 `@Transactional` 없음)가 커밋 뒤 별도 스레드에서 플랜을 다시 읽어 **이번 달(첫 달이 이번 달 KST) 새로 가입할 상품(가격 출처 ADMIN·USER_OVERRIDE)이 1개 이상**일 때만 `SUBSCRIBE_GUIDE:{userId}:{YYYY-MM}` 행을 `REQUIRES_NEW`로 만들고(사용자·달마다 1회) 즉시 발송을 시도한다. 알림 설정이 꺼져 있으면 만들지 않는다. 1회 판정 조건의 최종 확정은 R11-17이다.

**대상 범위.** 매월 재계산, 변경 알림, 월초 알림은 `status = ACTIVE`만 읽는다. DRAFT는 어떤 배치도 읽지 않는다(R FR-14). 매월 재계산은 이전 ACTIVE를 ARCHIVED로 바꾸고 flush → 새 ACTIVE 생성 → `previous_plan_id` 연결 → `change_summary` 기록을 한 트랜잭션으로 하며, 3번의 flush 순서를 그대로 지킨다(새 ACTIVE를 먼저 만들면 ACTIVE가 잠시 둘이 되어 부분 유니크 인덱스 위반이 난다).

**매월 재계산 구현(Task 069, 2026-10-17).**
- 흐름: 트랜잭션 없는 `PlanRecalcService.recalcOne(planId)` → 읽기 조립(`PlanInputService`) → 엔진(`PlanSolveService`, 트랜잭션 밖, 세 유형을 풀고 이전 ACTIVE와 같은 유형만 사용) → 쓰기(`PlanRecalcWriter`, 쓰기 트랜잭션). 쓰기 트랜잭션은 `users` 행 잠금 → 읽을 때 본 ACTIVE가 그대로인지 확인(아니면 건너뜀: 그 사이 사용자가 직접 저장한 플랜이 더 최신이다) → 이전 ACTIVE `archive()` 후 명시 flush → `Plan.createRecalculated`(DRAFT 없이 ACTIVE, `activated_at`=재계산 시각, `previous_plan_id`=보관한 플랜) → 하위 행 저장(`PlanResultWriter`, DRAFT 저장과 공용) → 변경 판정 → 알림 행 생성(Task 073, 아래) → ARCHIVED 정리 순서다. DRAFT는 건드리지 않는다.
- 알림 행 생성(Task 073): 월이 바뀐 재계산(이전 첫 달 < 새 첫 달)이면 MONTHLY(`MONTHLY:{userId}:{YYYY-MM}`), 월이 그대로이고 변경 요약이 있으며 `PlanChangeAlertRule`이 "이번 달 확정 달에 끝나도록 배정된 작품이 그 서비스에서 빠짐"으로 판정하면 PLAN_CHANGE(`PLAN_CHANGE:{userId}:{새 planId}`)를 **재계산 쓰기 단계에서 같은 트랜잭션으로 이어서 만든다**. ROADMAP·R-21의 "수집 Job 완료 리스너/재계산 완료 뒤 이어 실행"과 다르게 한 것은, 플랜 단위로 재계산 결과와 알림 행이 함께 커밋되거나 함께 되돌아가야 "재계산은 됐는데 알림이 없다/알림만 있다"가 생기지 않고, 이미 가진 이전·새 스냅샷과 근거(`PlanChangeEvidence`)를 다시 읽지 않고 쓸 수 있기 때문이다(알림 생성이 예외를 던지면 그 플랜의 재계산도 되돌아간다). 삽입은 `INSERT ... ON CONFLICT (dedupe_key) DO NOTHING`이다(exists 확인 뒤 save는 쓰지 않는다: PostgreSQL 유니크 위반은 그 트랜잭션 전체를 실패시킨다).
- 지난 달 배정을 자동으로 시청 완료 처리하지 않는다(결정 1). "다 봤음"으로 체크하지 않은 작품은 다음 재계산에 다시 들어간다. 월 중간 재계산도 엔진을 바꾸지 않고 그대로 다시 계산한다(결정 6). 다 보지 않은 찜이 0개라 입력 조립이 `VALIDATION_FAILED`를 내는 플랜은 건너뛰고 info 로그만 남긴다(결정 9).
- 영향 플랜 선정(R-19 해소, 결정 5): `status=ACTIVE`이면서 (`start_month` < 이번 달 KST 1일) 이거나 (그 플랜의 `plan_item` 시청 단위 중 `availability_change.changed_at` > `plan.data_as_of`가 하나라도 있음)이다. 시청 단위별 최근 변경 시각을 `AvailabilityChangeQueryService`에서 받아 Java에서 비교한다(다른 도메인 리포지토리 직접 사용 금지).
- 변경 요약(결정 3·4): 이전·새 플랜을 `PlanChangeDetector`(순수 Java, `plan/domain/rule`)로 비교한다. 두 플랜이 함께 다루는 달에서 구독 상품 집합이나 같은 상품의 적용 가격이 다르거나, 작품 자리(시청 완료 달, 그 달의 서비스)가 바뀌었고, 이유 4종(가격 변경·작품이 서비스에서 빠짐·들어옴·시청 체크) 중 하나 이상이 있을 때만 `plan.change_summary`(TEXT 안 JSON, ERD 참고)를 기록한다. 이유가 없으면 플랜은 갱신하되 요약은 기록하지 않는다. 새 달만 생긴 재계산도 기록하지 않는다. 마이그레이션은 없다(V8 없음).
- ARCHIVED 정리(결정 2): 같은 트랜잭션 끝에서 변경 기록이 있는 플랜(ACTIVE 포함) 최근 6개와 바로 이전 플랜 1개만 남기고 나머지 ARCHIVED를 벌크 JPQL로 지운다. 하위 행은 FK CASCADE가, `calc_run.plan_id`와 `plan.previous_plan_id`는 FK `ON DELETE SET NULL`이 처리한다. 이 벌크 삭제는 영속성 컨텍스트를 비우므로 가장 마지막에 한다.
- 한 플랜의 재계산이 예외로 실패해도 Tasklet이 error 로그(스택 포함)만 남기고 다음 플랜으로 넘어간다. 플랜마다 쓰기 트랜잭션이 따로 커밋된다.

신규 오류 코드(`PLAN_DRAFT_*`는 Task 066에서 `error-codes.md`·`ErrorCode`에 등록됨): `PLAN_DRAFT_STALE`(409), `PLAN_DRAFT_NOT_FOUND`(404), `BATCH_ALREADY_RUNNING`(409), `BATCH_ALREADY_COMPLETED`(409).

---

## 3. 배치 (FR-18·20)

**비동기 202와 중복 실행 409.**
- 관리자 실행 API는 `TaskExecutor`를 가진 `JobOperator`로 Job을 비동기 시작하고 즉시 **202 + `jobExecutionId`**를 반환한다(c7 Batch 6). Cloudtype HTTP 타임아웃(프리티어 1분, 하비 5분)과 무관하게 동작한다(T-6 종결).
- 식별 파라미터는 `targetDate`(LocalDate) + `tier`(`DAILY`/`WEEKLY`/`ALL`)다. 같은 날짜·tier가 실행 중이면 **409 `BATCH_ALREADY_RUNNING`**, 이미 완료면 **409 `BATCH_ALREADY_COMPLETED`**다. 실패한 실행은 같은 파라미터로 restart하고, 완료된 날짜를 다시 돌리려고 파라미터를 바꾸지 않는다(도출).
- **`tier`란(R-16 확정, 2026-10-09 — 나중에 헷갈리지 않도록 기록).** 갱신 주기는 두 종류다. 사용자가 **찜한 작품**은 정보가 바뀌면 바로 반영돼야 해서 **매일(`DAILY`)**, 아무도 찜하지 않은 **나머지 후보 작품**은 TMDB 호출을 아끼려고 **주 1회(`WEEKLY`)** 갱신한다. 이 등급이 tier이고 작품마다 `title.refresh_tier`로 붙는다(ERD). 수집 Job은 "이번에 어느 등급을 수집하나"를 Job 파라미터 `tier`로 받고, `날짜 + tier`가 같은 실행인지(중복인지)를 가르는 키다. 예를 들어 "10월 9일의 DAILY 수집"과 "10월 9일의 WEEKLY 수집"은 서로 다른 실행이다. **전체를 한 번에 일괄 수집하는 수동 실행은 새 값 `ALL`을 쓴다**(`DAILY`·`WEEKLY`로 표기하면 이름과 실제가 달라 헷갈리기 때문). Task 077(2026-10-19)에서 `DAILY`·`WEEKLY` 실행을 열었다. `DAILY`는 제공처 목록·후보 발견을 건너뛰고 `refresh_tier=DAILY` 작품의 상세·제공 상태 판정만 돌고, `WEEKLY`는 전체 흐름을 돌되 상세·판정 대상이 `refresh_tier=WEEKLY` 작품이며, `ALL`은 지금처럼 전부 돈다. 모든 tier는 첫 Step(`refreshTierStep`)에서 찜 행(`wishlist_item`)이 하나라도 있는 작품은 DAILY, 없으면 WEEKLY로 벌크 SQL 두 개로 재맞춤한다(찜 추가·삭제 훅이 없어 탈퇴로 찜이 벌크 삭제돼도 다음 수집에 WEEKLY로 돌아오고, "다 봤음"은 보지 않는다). Job 파라미터 `tier`(`CollectTier`)와 `title.refresh_tier`(`RefreshTier`)는 enum을 공유하지 않는다(`ALL`은 Job 파라미터에만 있다). 상세 Reader의 대상 범위는 Step 시작 때 `TierReaderParameterListener`가 `:refreshTiers` 파라미터로 채운다(@StepScope 없이). 영향: 관리자 수집 API(Task 045)의 `tier` 파라미터 enum에 `ALL`을 넣고(계약), 확인할 것은 Job 파라미터 `tier`와 `title.refresh_tier`가 같은 enum을 공유하는지다(별개 개념으로 보이며 Task 043 구현 때 정한다. 공유하지 않으면 `ALL`은 Job 파라미터에만 있다).
- **TMDB는 언제 호출하나(요청 제한 버킷을 두 개로 나눈 이유 — 기록).** 평소 사용자 요청은 **우리 DB를 읽을 뿐 TMDB를 호출하지 않는다.** TMDB 호출은 두 경우뿐이다. ① **수집 배치**(서버가 정한 시간에 자동, 속도를 서버가 조절) ② **단건 수집**(사용자가 검색했는데 DB에 없는 작품이면 그 순간 TMDB에서 가져와 저장, FR-01). ②는 익명 사용자가 일으킬 수 있는 TMDB 호출이라 TMDB 한도(초당 약 40회)를 배치와 나눠 쓰는 문제가 생기므로, 공개 요청 제한에 **단건 수집 검색 버킷을 일반 버킷보다 낮게** 따로 둔다(R11-12 확정: 일반 IP당 분당 60회, 단건 수집 IP당 분당 10회). 일반 버킷은 서버·Redis를 보호하는 용도다. 한 번 저장된 작품은 이후 DB에서 바로 나오므로 다시 단건 수집하지 않는다.
- GitHub Actions 워크플로는 202를 성공으로 보고, 409는 서버가 응답에 실은 `errorCode`로 나눈다(2026-11-05 변경, 예전에는 409를 모두 성공으로 처리해 복구가 필요한 상태가 알려지지 않았다). 수집(`collect.yml`): `BATCH_ALREADY_COMPLETED`는 성공(안내), `BATCH_ALREADY_RUNNING`(같은 수집 또는 다른 수집·재계산·정리·인기 수집 실행 중)은 성공이지만 `::warning::` 경고를 남기고, `BATCH_RECOVERY_REQUIRED`(서버 재기동으로 끊긴 실행이 남아 복구가 먼저 필요)와 알 수 없는 409(코드가 없거나 JSON이 아님)는 실패로 끝내 GitHub Actions 실패 알림이 가게 한다. 인기 순위 수집(`popularity.yml`)·데이터 정리(`retention.yml`)는 `BATCH_ALREADY_RUNNING`만 경고로 성공 처리하고 그 외 409는 실패다. 그 밖의 상태 코드는 모두 실패다. 오류 코드는 `jq -r '.errorCode // empty'`로 읽는다(GitHub의 ubuntu 러너에 `jq`가 기본으로 들어 있는 것으로 알고 있으나 확인하지 못해, `jq`가 없으면 409 분기 안에서 `apt-get install`로 설치한다. 항상 설치하지 않는 이유는 패키지 저장소 장애가 정상 요청까지 실패시킬 수 있기 때문이다. 설치에 실패해 코드가 빈 값으로 읽히면 409는 실패로 처리된다. 실제 러너에서는 아직 실행하지 않았고 로컬에서는 가짜 `curl` 응답 13가지로 종료 코드만 확인했으므로 첫 예약 실행 결과를 확인한다).
- **수집 진행 표시(2026-11-05).** 관리자 수집 이력 응답 `CollectExecution.progress`(`CollectProgress`: 총 단계 수·끝낸 단계 수·지금 단계·단계별 `CollectStepProgress`)와 서버 로그 `[진행]`이 같은 진행 정보에서 나온다. 단계 판정은 Spring Batch가 `BATCH_STEP_EXECUTION`에 남기는 Step 기록(없음=대기, `COMPLETED`=완료, 실행 중 상태이고 수집이 `RUNNING`=진행 중, 서버가 꺼졌거나 복구됨=중단됨, 그 밖=실패)으로 한다. 표시 단계는 시간이 오래 걸리는 5개(영화 후보·드라마 후보·영화 상세·드라마 상세·제공 상태 판정)이고 `refreshTierStep`·`providerListStep`은 세지 않는다. DAILY는 3개, scope `AVAILABILITY_TV`는 1개다. 진행 중 단계의 처리 수·전체 수는 DB에 없어서 **서버 메모리 장부**(`CollectProgressRegistry`)에 둔다: `StepProgressListener`가 상세·판정 Step 시작 때 Reader와 같은 조건으로 전체 대상 수를 한 번 세고, 청크 시작마다 읽는 수를 더하며(Batch의 `READ_COUNT`는 `afterChunk` 시점에 한 청크 늦어 쓰지 않는다), 약 5%마다 로그를 남기고, Step이 끝나면 비운다. 퍼센트는 처리 수 ÷ 전체 수(버림, 100에서 멈춤, 전체 0건이면 100)이고 후보 단계는 전체를 모르므로 "서비스 7곳을 1/7씩 + 지금 서비스의 쪽 비율"로 근사한다(서비스마다 쪽 수가 달라 시간과 비례하지 않는다). 후보 Reader의 `ExecutionContext`에는 아무것도 쓰지 않는다(재시작 시 처음부터 읽는 규칙 유지). 끝난 실행은 DB 값만으로 만들어 서버가 다시 떠도 깨지지 않는다. **한계**: 서버 한 대 전제(`RUNNING` 판정도 같은 전제), 전체 수는 Step 시작 때 센 값이라 도중에 늘면 100에서 멈춘다, 건수 세기가 실패하면 수집은 계속하고 퍼센트 없이 "처리 n건"만 보인다, 청크마다 장부가 바뀌는 동작은 자동 테스트가 없고 운영 수집에서 확인한다.

**중단 Job 복구.** 무료 플랜 매일 1회 중지(R11-4)나 재배포로 JVM이 갑자기 끝나면 실행이 `STARTED`로 남아 restart가 거부된다. `JobOperator.recover(...)`로 실패 상태로 바꾼 뒤 `restart(...)`한다(c7 Batch 6). 관리자 API에 복구 동작을 둔다(`POST /api/admin/collect/executions/{executionId}/recover`, 계약 `recoverCollectExecution`. 재시작은 `POST …/{executionId}/restart`로 새 실행을 만든다). `recover`는 `END_TIME`을 복구 시각으로 채우고 STOPPED 여부를 확인하지 않으므로(Spring Batch 6.0.5 소스), API가 먼저 STOPPED 판정을 하고 응답 `endedAt`은 계약대로 null로 내린다. 구현(Task 045, `collect/job/CollectJobLauncher`)은 다음과 같다.
- **중단됨 판정은 서버 기동 시각 비교다.** DB 상태가 `STARTING`·`STARTED`·`STOPPING`이고 `CREATE_TIME`이 이번 서버 기동 시각(`ServerBootTime`)보다 이르면 `STOPPED`로 본다. 요청 때마다 계산하고 저장하지 않는다.
- **복구한 실행은 종료 코드 `RECOVERED`로 구분한다.** `operator.recover` 뒤 `setExitStatus(RECOVERED)`를 `jobRepository.update`로 저장한다(버전 충돌이면 다시 읽어 한 번 더 시도). 응답은 `endedAt` null, `failureReason`은 고정 문구 "중단된 실행을 관리자가 실패로 복구함"이다.
- **`batch.recovered` 컨텍스트 표시는 쓰지 않는다.** `recover`는 이 표시를 메모리의 실행 컨텍스트에만 넣고, `update`는 컨텍스트를 저장하지 않는다. 억지로 컨텍스트까지 저장하면 재시작이 이전 실행의 컨텍스트를 복사해 두 번째 `recover`가 아무 일도 하지 않게 된다(Spring Batch 6.0.5 소스 확인).

**전체 동시 실행 금지(Task 045).** 수집 Job은 전체에서 한 번에 하나만 돈다. `CandidateReader` 같은 Step 단위 빈이 읽는 위치를 필드로 들고 있어 날짜가 다른 두 Job이 동시에 돌면 서로의 상태를 덮어쓰기 때문이다(Task 043 이월). `@StepScope`로 실행마다 새로 만드는 대신 동시 실행 자체를 막는다.
- 판정 순서: 같은 `targetDate`+`tier`의 최신 실행 상태를 먼저 본다(실행 중 `BATCH_ALREADY_RUNNING`, 중단됨 `BATCH_RECOVERY_REQUIRED`, 완료 `BATCH_ALREADY_COMPLETED`). 그 뒤 다른 날짜·범위가 실행 중이면 `BATCH_ALREADY_RUNNING`(상세 메시지에 실행 중인 날짜)이다.
- `CollectExecutionService`가 락 안에서 "사전 검사 → 시작"을 직렬화한다(서버 한 대 전제). 수집 전용 비동기 실행기의 동시 한도 1은 보조 장치다.
- **실행·복구 서비스에는 `@Transactional`을 붙이지 않는다.** `JobRepository`는 이미 열린 트랜잭션 안에서 실행 기록을 만드는 것을 거부하고, 바깥 트랜잭션이 커밋되기 전에는 비동기 스레드가 방금 만든 실행 행을 읽지 못한다.

**수집 전용 비동기 `JobOperator`(Task 045).** `CollectLaunchConfig`가 `@Bean(defaultCandidate = false)`로 등록한다. `SimpleAsyncTaskExecutor`(동시 한도 1)와 수집 Job만 담은 `MapJobRegistry`를 `JobOperatorFactoryBean`에 넣은 것이다. Boot가 만드는 기본 동기 `JobOperator`는 그대로 두어 기존 수집 테스트가 타입으로 주입받는다. 비동기 operator를 쓰는 곳은 `@Qualifier("collectJobOperator")`로 이름을 지정한다.

**수집 기준일 규칙(Task 045).** 운영은 시작·재시작 모두 오늘(KST)만 받는다(오늘이 아니면 400 `VALIDATION_FAILED`, `fieldErrors.targetDate`). 설정 키 `app.collect.allow-target-date-override`가 true인 환경(local만)에서는 미래 날짜만 거절하고 과거 날짜를 받는다.

**Reader 페이지 밀림.** `JpaPagingItemReader`로 읽는 중 같은 Step이 갱신하는 컬럼(예: `fetched_at`)으로 필터하면 행을 건너뛴다. 필터는 Job 파라미터의 고정 기준 시각을 쓰고 정렬은 `id` 순으로 한다(도출).

**TMDB 호출 제한.**
- Bucket4j **로컬(인메모리) 버킷** 하나를 TMDB 클라이언트 앞에 두고, 한도는 TMDB 안내 "초당 약 40회 범위"(web) 아래로 `app.tmdb.rate-limit.*`에 둔다. Redis 분산 버킷을 쓰지 않는 이유: 단일 인스턴스이고, TMDB 호출마다 Redis 연산을 쓰면 Redis Cloud 무료 초당 100 ops(2차 자료)를 수집이 다 써 버린다(도출). 다중 인스턴스가 되면 Redis 버킷으로 바꾼다.
- 429·5xx는 Feign `ErrorDecoder`에서 재시도 가능 예외로 바꾸고 `Retryer`로 지수 백오프하며, `Retry-After`가 있으면 우선한다(도출). 타임아웃은 `spring.cloud.openfeign.client.config.tmdb.*`로 클라이언트별 설정한다(c7).
- 공개 검색의 TMDB 단건 수집도 같은 버킷을 지나므로, 공개 요청 제한의 단건 수집 버킷(R FR-05, 한도 R11-12)이 먼저 걸리게 둔다. 이 버킷은 Redis 장애 시 fail-closed, 일반 공개 버킷은 fail-open이다(도출). 구현(Task 049): 일반 버킷 용량 20·분당 60, 단건 수집 버킷 용량 3·분당 10, Bucket4j `LettuceBasedProxyManager`(키 `rl:public:{ip}`·`rl:fetch:{ip}`), 저장소 오류 뒤 5초간 Redis 호출을 건너뛴다. fail-closed 거부도 기존 `RATE_LIMIT_EXCEEDED`(429)로 낸다.

**GitHub Actions cron 제약(web).** cron은 UTC 기준, 최소 간격 5분, 매시 정각에는 지연될 수 있고, 공개 저장소는 60일 무활동 시 예약 워크플로가 꺼진다. 대응: 정각을 피한 분(예: `17 18 * * *` = KST 03:17, 도출), KST로 환산한 월초 cron, `workflow_dispatch` 수동 실행 병행. 실측(2026-10-31): 정각을 피한 분(17·47)으로 잡아도 일간·인기 순위 예약 실행이 매일 약 4시간(3시간 41분~4시간 32분) 늦게 시작했다. 원인은 미확인이고 그대로 둔다(FIRST_DEPLOY_RECORD 6절).

**무료 기간과 Hobby 전환 이후(도출).**
- 무료 기간(B1 ~ MVP 배포 전): Cloudtype 무료 플랜은 매일 아침 중지되고 HTTP 요청으로 다시 켜지지 않는다(사용자 실사용 확인). 그래서 GitHub Actions cron은 끈다. `main` 병합은 배포 때만 하므로 MVP 배포 전 Cloudtype에는 수집 코드가 없고, 첫 전체 수집과 성능 실측은 로컬 환경에서 하며 운영 DB 적재는 MVP 배포 때 한다. Supabase가 1주 비활성으로 일시정지되면 대시보드에서 재개한다.
- 수집 → 재계산 → 월초 알림 생성의 연결(도출): GitHub Actions는 수집 시작만 호출하고(202), 백엔드가 수집 Job 완료 시점(Spring Batch Job 리스너)에 재계산을 이어 붙이고 월초 알림 생성은 재계산 완료 뒤에 이어 붙인다. 워크플로가 비동기 수집의 완료 시점을 알 필요가 없다.
- **재계산 Job과 수집 afterJob 연결(Task 069 구현, R-21).** 수집 Job의 `CollectCompletionListener.afterJob`이 상태가 COMPLETED일 때만 `CollectCompletedEvent`를 발행하고, `plan/batch`의 `PlanRecalcTrigger`가 받아 재계산 Job(`planRecalcJob`, Step `planRecalcStep` 하나)을 비동기로 시작한다. 수집이 실패하면 재계산하지 않는다. 자동 시작은 `app.plan-recalc.auto-start`(기본 true, 테스트 기본 false)로 끈다. `collect.yml`은 바꾸지 않는다. `scope=AVAILABILITY_TV` 수집은 COMPLETED여도 재계산을 시작하지 않는다(사용자 결정 2026-10-17, 리스너가 Job 파라미터의 scope를 보고 이벤트를 내지 않는다).
  - 재계산 전용 비동기 `JobOperator`(`planRecalcJobOperator`, `defaultCandidate=false`, `SimpleAsyncTaskExecutor("recalc-")` 동시 한도 1, 레지스트리에는 재계산 Job만)를 쓰고, 쓰는 곳은 `@Qualifier`로 이름을 지정한다. Tasklet은 트랜잭션 관리자를 주지 않아 Batch 기본(Resourceless) 관리자를 쓰고, 플랜마다 `PlanRecalcWriter`가 자기 JPA 트랜잭션을 연다(통합 테스트로 커밋 확인).
  - Job 파라미터: `collectExecutionId`(Long, 식별, 수동은 0), `trigger`(COLLECT/MANUAL, 비식별), `requestedAt`(ISO-8601 문자열, 식별. Batch가 Instant 파라미터를 다시 읽는 변환이 없어 문자열로 둔다).
  - **afterJob 시점에는 그 수집 실행이 DB에 아직 COMPLETED로 저장되기 전이다.** 그래서 시작 판정의 "수집 실행 중" 검사에서 그 수집은 빼고, Tasklet이 그 수집의 COMPLETED 저장을 최대 60초 기다린 뒤 대상을 고른다(데이터 기준 시각이 이번 수집 종료 시각이 되게 한다).
  - 실행 중 판정(양방향): 재계산 시작은 재계산이나 수집이 실행 중이면, 수집 시작·재시작은 재계산이 실행 중이면 `BATCH_ALREADY_RUNNING`(409)이다(사용자 결정 2026-10-17). 수집 쪽 검사는 `collect`가 `plan`을 부르면 순환 의존이라 `admin/service/CollectExecutionService`에서 `PlanRecalcExecutionQuery`로 한다. 수집을 시작하는 경로는 이 서비스뿐이다(cron도 같은 관리자 API). 서버 기동 전에 만들어진 STARTED는 실행 중으로 보지 않는다(수집의 `ServerBootTime` 규칙 재사용). 대상 플랜 수는 Step의 READ_COUNT에 남기고 수집 이력 응답의 `recalcTargetCount`가 읽는다(재계산이 없었거나 COMPLETED 전이면 null).
  - 수동 재실행 API: `POST /api/admin/plans/monthly/executions`(`createPlanRecalcExecution`, 202 `{executionId}`, 409 `BATCH_ALREADY_RUNNING`). ADMIN JWT 또는 배치 토큰으로 호출한다(4절).
- **데이터 정리 Job(Task 083, `retentionJob`).** 현재는 수동 시작(`POST /api/admin/retention/executions`·`retention.yml`의 `workflow_dispatch`)만이고 schedule은 주석이다(Hobby 전환 뒤 켠다). 삭제는 되돌리지 않고 영향 ACTIVE 재계산만 다음 실행으로 미룬다. 정리·재계산·수집·인기 수집 중 하나라도 실행 중이면 서로 시작을 막는다(`BATCH_ALREADY_RUNNING` 409). Step 3개(작품 점검 → `BATCH_*` 정리 → `calc_run` 정리)는 앞 Step이 실패해도 다음으로 넘어간다. 이때 Spring Batch가 실패한 Step의 상태를 ABANDONED로 바꾸지만 종료 코드는 FAILED로 남고 Job은 COMPLETED로 끝난다(알려진 동작, 실패는 error 로그로 본다).
  - 작품 삭제 순서(FK에 ON DELETE가 없어 순서가 틀리면 실패한다): 영향 ACTIVE 플랜 ID 수집 → DRAFT 삭제 → 찜 삭제 → 영향 ACTIVE 재계산(`recalcOne`, 일시 오류면 그 작품은 보류) → 남은 플랜 통째 삭제(ARCHIVED, 재계산하지 못한 ACTIVE) → `availability_change`·`availability`·`watch_unit`·`title_genre`·`title_cast`·`title`. 삭제 근거는 작품 단위 상세 조회의 404뿐이며 429·5xx·연결 실패는 보류한다. 삭제 중 FK 위반(그 사이 찜 추가 등)은 그 작품만 건너뛰고 다음 실행이 이어서 처리한다.
- **인기 순위 수집 Job(Task 107, `popularityJob`).** `POST /api/admin/popularity/executions`(`popularity.yml`의 `workflow_dispatch`, schedule은 주석이고 Task 093에서 켠다)가 시작한다. 서비스 7곳 × 영화·드라마별로 TMDB `discover`(`watch_region=KR`, `with_watch_providers`=서비스의 MAPPED 제공처를 `|`로 묶음, `flatrate`, `sort_by=popularity.desc`) 첫 쪽의 상위 20개를 오늘(KST) 날짜로 `popularity_snapshot`(V9)에 저장한다(약 14호출). Step 3개: 수집 → 인기 상위 작품 상세 채우기 → 14일 지난 스냅샷 삭제(앞 Step이 실패해도 다음 Step은 돈다). 같은 날 재실행은 그 날짜·서비스·매체 행을 한 트랜잭션에서 지우고 다시 넣어 중복이 쌓이지 않는다(TMDB 호출은 트랜잭션 밖). 한 자리(서비스×매체) 호출 실패는 warn 후 건너뛰고 이전 스냅샷은 남으며, 모든 호출이 실패하면 Step을 실패시킨다. 수집·재계산·정리·인기 수집은 서로 시작을 막는다(409). 수집 직후 자동 재계산이 인기 수집과 겹치면 재계산은 warn만 남기고 건너뛰므로(수동 재실행으로 복구) cron 시각을 수집·재계산 뒤로 잡는다.
  - 조회: `GET /api/public/popularity-rankings`. TODAY는 가장 최근 스냅샷 날짜, WEEK는 그 날짜까지 7일 범위에서 스냅샷이 있는 날 수로 나눈 평균이고 없던 날은 0이다(`PopularityRankingRules` 한 곳, 동률은 가장 최근 날 인기도 → TMDB ID). 서비스를 지정하면 최신 날짜와 분모(`daysCounted`)도 그 서비스의 기록이 있는 날로 구한다(한 서비스만 호출이 실패한 날이 다른 서비스 순위를 비우거나 낮추지 않게). 우리 DB에 없는 작품도 순위에 나오며 그 카드는 `availabilities`가 빈 배열이다.
  - 홈 규칙 값: `app.home.min-wishlist-users`(3), `arrival-days`(14), `release-days`(30). TMDB 데이터 6개월 보관 제한(`docs/TASK003_POLICY_PRICING.md` 1절)에 비해 스냅샷 14일은 안쪽이라 어긋나지 않는다.
  - **홈·탐색 응답 캐시(Task 107).** 공개 조회는 모두에게 같은 목록이라 서비스 메서드에 `@Cacheable`을 둔다(키에 사용자 정보 없음, `HomeQueryService`·`PopularityRankingService`). Redis 캐시 5개이고 TTL은 `app.home.cache.*`다: `homePopularity`(키 `기간:서비스|all:개수`, 60분), `homeNewArrivals`(`서비스|all:개수`, 30분), `homeWishlisted`(`개수`, 10분), `homeGenres`(고정 키, 24시간), `homeGenreTitles`(`장르:페이지:크기`, 30분). 출연자별 작품은 검색어마다 키가 생겨 캐시하지 않는다. 값 직렬화는 기존 방식대로 캐시마다 `JacksonJsonRedisSerializer<값 타입>`을 지정하고, 장르 목록(`List<GenreInfo>`)만 `JavaType`으로 지정한다. 빈 결과도 캐시한다. Redis 장애는 `CacheErrorHandlingConfig`가 무시해 DB로 응답한다(기존 `titleDetail`과 같다).
    - 비우는 시점(`HomeCacheEvictor`): 수집 Job 종료(완료·실패·중단, `HomeCacheEvictListener`) → 5개 모두, 인기 수집 Job 종료(`PopularityCacheEvictListener`) → 5개 모두(상세 채우기로 작품이 늘 수 있어서), 정리 Job의 작품 점검이 작품을 갱신·삭제한 뒤(`RetentionService`) → 5개 모두. 찜이 바뀔 때는 비우지 않고 TTL(10분)에 맡긴다. 그래서 TTL이 지나기 전에는 이전 값이 나갈 수 있다.
    - 브라우저 캐시: 위 5개 응답에만 `Cache-Control: public, max-age=60`(`app.home.cache.browser-seconds`)을 컨트롤러가 직접 붙인다. 앱이 넣은 `Cache-Control`은 Spring Security가 덮어쓰지 않으므로 다른 API와 오류 응답의 `no-store`는 그대로이고, MockMvc 테스트(`HomeCacheApiTest`)로 확인했다. 이 헤더는 **브라우저용**이다. Vercel 엣지(CDN) 캐시는 확인하지 않았고(`s-maxage`는 넣지 않았다) rewrite 캐시는 T-8 설정대로 꺼 둔 상태다.
  - **서비스별 독점 목록 캐시(Task 078).** 테이블 없이 Redis `exclusiveTitlesV2`에 서비스 한 곳의 목록 전체(`ExclusiveTitleList`)를 서비스 ID 키로 둔다(TTL `app.exclusive.cache.ttl` 24시간). 수집 Job이 COMPLETED로 끝나면 `ExclusiveTitlesRefreshListener`가 7개를 한 번에 새로 계산해 채우고, 실패·중단과 정리 Job의 작품 갱신·삭제 뒤에는 비운다. 조회 API(`GET /api/public/ott-services/{ottServiceId}/exclusive-titles`)는 캐시를 읽고 비어 있으면(재시작·TTL 만료·비운 뒤) 그 자리에서 7개를 계산해 채운다(캐시 미스 폴백). `@Cacheable`이 아니라 `Cache`를 직접 쓰므로 `CacheErrorHandler`가 적용되지 않아 `ExclusiveTitleCacheService`가 Redis 읽기·쓰기 실패를 직접 막고 DB 계산 결과로 응답한다. 판정 규칙은 `catalog/domain/rule/ExclusiveRules`다.
  - `BATCH_*` 보존: 종료 상태이면서 `END_TIME`이 180일 이전인 실행으로만 이뤄진 Job 인스턴스를 지운다. 끝나지 않은 실행과, 마지막 COMPLETED 수집 실행(플랜의 데이터 기준 시각이 읽는다)은 나이와 무관하게 남긴다.
- 로컬 프로필(`local`)에서만 수집 실행 API의 `targetDate`를 직접 지정할 수 있다(같은 날 재실행 409를 피해 재계산 흐름을 재현하는 용도). 설정 키는 `app.collect.allow-target-date-override`이고 local만 `true`다. 운영 프로필에서는 허용하지 않는다.
- Hobby 전환 이후: cron을 켠다. 매일 수집이 Supabase 1주 비활성 일시정지를 막는 효과는 이 시기부터만 있다.
- Actions는 수집 → 재계산 → 월초 알림 **생성**만 트리거하고 발송은 앱 스케줄러가 한다(R11-5).
- **cron은 Vercel을 거치지 않고 Cloudtype 주소로 직접 호출한다(도출).** 백엔드가 Vercel 경유 요청만 받도록 오리진 비밀 헤더를 검사하므로(T-8), 워크플로가 `x-origin-secret`(저장소 시크릿 `ORIGIN_SECRET`)과 `Authorization: Bearer`(`ADMIN_BATCH_TOKEN`)를 함께 보낸다. 그래서 Vercel의 응답 시간 제한이나 캐시와 무관하다.

---

## 4. 인증 (FR-06·17)

```mermaid
sequenceDiagram
  participant B as 브라우저
  participant V as Vercel /api
  participant S as Spring Security
  participant G as Google
  B->>V: GET /api/oauth2/authorization/google
  V->>S: 전달(x-forwarded-host = Vercel 도메인)
  S-->>B: 302 Google(redirect_uri = https://{프론트}/api/login/oauth2/code/google)
  B->>G: 로그인·동의
  G-->>B: 302 redirect_uri?code=...
  B->>V: GET /api/login/oauth2/code/google
  V->>S: 전달 → code 교환, users 조회·생성
  S-->>B: Set-Cookie RT(HttpOnly, Secure, SameSite=Lax, Path=/api/auth) + 302 /auth/callback
  B->>V: POST /api/auth/refresh(쿠키)
  S-->>B: 200 { accessToken, role } (회전 시 새 RT 쿠키)
```

- 인가 시작·콜백 경로를 `/api` 아래로 옮긴다: `authorizationEndpoint.baseUri("/api/oauth2/authorization")`, `redirectionEndpoint.baseUri("/api/login/oauth2/code/*")`. `redirect-uri`는 `{baseUrl}/api/login/oauth2/code/{registrationId}` 템플릿(X-Forwarded로 펼쳐짐, c7) 또는 `OAUTH2_REDIRECT_BASE_URL`(R11-3)로 고정한다. Cloudtype이 `X-Forwarded-Host`를 통과시키는 것으로 관찰됐으므로(Task 020 실험, 1회) 템플릿 대신 **`OAUTH2_REDIRECT_BASE_URL` 고정**을 쓴다(도출).
- **쿠키 기반 인가 요청 저장소.** 기본 `HttpSessionOAuth2AuthorizationRequestRepository`는 세션에 저장한다(c7). API가 `STATELESS`이므로 쿠키 기반 `AuthorizationRequestRepository`를 구현해 `oauth2Login.authorizationEndpoint`에 등록한다(도출: 재시작·매일 중지에도 진행 중 로그인이 깨지지 않게). 구현(Task 053): `CookieOAuth2AuthorizationRequestRepository`가 인가 요청을 Jackson 3 모듈로 직렬화해 HMAC 서명한 쿠키 `oauth2_auth_request`(`Path=/api`, Max-Age 180초)에 담고, 콜백에서 읽는 즉시 삭제한다(위조·만료는 로그인 실패). Google 토큰(access/refresh)은 저장하지 않는다(No-op `OAuth2AuthorizedClientRepository`, STATELESS). `loginPage`를 지정해 Spring 기본 로그인 페이지 생성을 막았다.
- **로그인 실패는 오류 코드가 아니라 리다이렉트**다: `/auth/callback?error=login_failed`(이메일 미검증 `email_verified`≠true, 이메일이 이미 다른 계정 소유, 쿠키 위조·만료, 로그인 중 Redis 장애 포함). 재발급(`/api/auth/refresh`) 중 Redis 장애는 500이다(401로 바꾸면 정상 사용자가 로그아웃된다).
- **RT 서버 측 저장(R11-21 확정, 2026-10-09)**: **Redis(TTL)에 해시로 저장**하고 재발급 때 **회전**(새 RT 발급, 이전 RT 폐기), 이미 쓴 RT가 다시 쓰이면(**재사용 감지**) 해당 계열을 무효화한다. 서명 검증만 하는 방식은 한 번 발급한 RT를 만료 전에 무효화할 수 없고 회전의 재사용 감지도 못 하므로 택하지 않았다(Auth0 등 refresh token rotation 문서, 2차 자료). `RefreshTokenStore` 인터페이스는 유지해 저장소를 교체할 수 있게 둔다(예: PostgreSQL 구현). **알려진 한계**: ① Redis Cloud 무료는 영속성이 없다. 메모리가 차서 `allkeys-lru`가 키를 지우면 **그 키의 사용자만** 다시 로그인하고, 14일 동안 접속이 없어 DB가 삭제되거나 Redis가 통째로 사라지면(Task 003·020 기록) **모든 사용자**가 다시 로그인해야 한다. ② 무료 플랜은 TLS를 쓸 수 없어(Task 003 기록, 2026-10-06 사용자 확인) Cloudtype → Redis Cloud 구간이 **평문**이다. 그래서 RT 상태가 평문 구간을 지나는데, 저장하는 값은 RT의 **해시**라 중간에서 엿봐도 쿠키로 재생할 수 없고 RT 원문은 이 구간을 지나지 않는다(원문은 브라우저 쿠키와 서버 메모리에서만 다룸). TLS는 TLS를 지원하는 유료 플랜으로 옮기거나 PostgreSQL 구현으로 교체할 때 해결한다(유료 전환 시점에 결정). 규모가 작아 수용하고, 사용자가 늘어 불편해지면 PostgreSQL 구현으로 바꾼다. AT 30분·RT 14일, RT는 재발급 때 회전한다(T-7 확정). 값은 `app.jwt.access-ttl`·`app.jwt.refresh-ttl`에 둔다. **구현(Task 054)**: RT는 `{familyId}.{secret}` 불투명 토큰이고 Redis에는 SHA-256 해시만 둔다. 키는 `rt:fam:{familyId}`(HASH: userId, currentHash, previousHash, rotatedAt, createdAt)와 `rt:user:{userId}`(SET)이고, 회전 때마다 TTL을 14일로 갱신한다. 직전 토큰은 10초 유예(`app.jwt.refresh-reuse-grace`, GRACE)이고 그 밖의 재사용이면 계열을 삭제한다. 판정은 Lua 한 번으로 원자적으로 한다. 재발급 응답에는 `role`이 포함된다. 쿠키 Secure 속성은 `app.auth.cookie-secure`, 로그인 후 이동·Origin 기준은 `app.frontend-origin`이다. **알려진 한계**: 역할 변경은 다음 재발급(최대 30분)에 반영되고, 로그아웃 직후의 AT는 만료까지 유효하다. **탈퇴한 사용자의 남은 AT도 만료(최대 30분)까지 필터를 통과한다(Access Token 블랙리스트를 두지 않기로 결정, 2026-10-18 사용자)**: `JwtAuthenticationFilter`는 서명·만료만 보고 DB·Redis를 보지 않는다. 탈퇴한 사용자 ID를 Redis에 30분 넣고 요청마다 조회하는 방식(fail-open)을 검토했으나, **인증된 모든 요청에 Redis 조회가 붙는 비용**이 탈퇴 후 30분 동안 일부 요청의 응답을 통일하는 이득보다 크다고 보아 택하지 않았다. 대신 데이터는 사용자 행 잠금(`UserQueryService.lockUser`)과 FK(`ON DELETE CASCADE`)가 지킨다: 찜 추가·"다 봤음" 되돌리기·설정 저장·요금 저장·플랜 저장은 401, 찜 우선순위 변경·"다 봤음" 표시는 404, 찜 삭제는 오류 없이 끝나고, 설정 조회처럼 읽기는 온보딩 전 상태의 200 빈 응답이다(Task 081 설계 대화에서 코드로 확인, Task 082 `UserWithdrawApiTest`가 설정 저장·찜 추가 401, 설정 조회 200, 재발급 401, 탈퇴·찜 추가 동시 실행을 고정했고 404·삭제 동작은 코드 확인만 했다). 탈퇴 API는 DB 삭제를 커밋한 뒤 Redis 계열을 사용자 ID로 지운다(`rt` 쿠키 Path가 `/api/auth`라 탈퇴 요청에는 쿠키가 오지 않는다). 탈퇴 뒤 재발급은 사용자 행이 없어 `AuthTokenService.refresh`가 401로 거부하고 그 사용자의 Redis 계열을 모두 지운다. 나중에 즉시 차단이 필요해지면 `JwtAuthenticationFilter`에서 탈퇴한 사용자 ID(TTL = AT 수명)를 조회하는 방식으로 추가한다.
- 쿠키를 쓰는 `/api/auth/refresh`·`/api/auth/logout`(그리고 Task 109의 `/api/auth/demo-login`)만 `SameSite=Lax` + `Origin`이 `APP_FRONTEND_ORIGIN`과 같은지 검사해 CSRF를 막는다(도출).
- 관리자 배치 토큰(`ADMIN_BATCH_TOKEN`)은 별도 필터가 상수 시간 비교로 검사하고, 배치 실행 경로(`/api/admin/collect/**`, `/api/admin/plans/monthly/**`)에만 유효하다(도출). 구현(Task 054): Task 045의 서블릿 필터 `AdminBatchTokenFilter`는 `BatchTokenAuthenticationFilter`로 바뀌어 Security 체인 안에서 동작한다. 배치 경로의 토큰이 맞으면 `ROLE_BATCH`를 붙이고, 인가 규칙은 `hasAnyRole(ADMIN, BATCH)`라 ADMIN JWT와 OR 관계다. 토큰이 틀리거나 없으면 인증이 붙지 않아 401·403 ProblemDetail로 거부된다. 설정은 `app.admin-batch-token`이며 local은 `${ADMIN_BATCH_TOKEN:local-admin-batch-token}`, prod는 기본값 없이 값이 없으면 기동이 실패한다. Task 069에서 재계산 수동 실행 API(`POST /api/admin/plans/monthly/executions`)가 이 범위에 들어옴을 통합 테스트로 확인했다(ADMIN JWT·배치 토큰 202, 일반 사용자 403).
- **준비된 화면 데모(Task 111, 2026-12-28 사용자 확정).** 방문자에게 보여 주는 데모는 로그인 없는 `/demo`다. 실제 화면 부품에 예시 데이터를 넣어 보여 줄 뿐 서버에 요청하지 않는다.
  - 요청 차단: 장면은 `inert`로 눌리지 않고, 조회는 `features/demo/offlineQueryClient.ts`의 전용 `QueryClient`가 모두 끈다(`enabled: false`). 새 장면을 더하면 `DemoPage.test.tsx`가 요청 0건과 강조 대상을 함께 검사한다.
  - 로그인 복원: `/demo`로 바로 들어오면 `main.tsx`가 `/api/auth/refresh`를 부르지 않는다. 그래서 서비스와 데모를 오가는 링크는 라우터의 `Link`가 아니라 `<a href>`로 앱을 새로 불러온다. `Link`로 바꾸면 로그인 확인이 끝나지 않은 채 남을 수 있다.
  - 예전 링크 `/login?demo=1`은 `main.tsx`가 세션 복원보다 먼저 `/demo`로 보낸다.
  - 아래의 데모 계정 로그인은 화면에서 빠졌고 서버 코드만 남아 있다. 새 데모를 배포한 뒤 환경 변수를 지워 끈다.
- **데모 계정 로그인(Task 109, 2026-10-28 사용자 확정).** 포트폴리오를 보는 사람이 구글 계정 없이 회원 기능과 관리자 화면을 둘러볼 수 있게, 서버 설정(`DEMO_LOGIN_ID`·`DEMO_LOGIN_PASSWORD` → `app.demo-login.*`)에 둔 아이디·비밀번호 한 쌍만 통과시키는 공용 계정을 둔다. 일반 회원용 아이디·비밀번호 로그인은 만들지 않는다.
  - 흐름: 화면 → `POST /api/auth/demo-login { loginId, password }` → (1) 설정이 비어 있으면 404 `RESOURCE_NOT_FOUND`(경로가 없는 것처럼) → (2) `Origin`이 `APP_FRONTEND_ORIGIN`과 다르면 403(로그인 CSRF 방지, 재발급과 같은 `AuthTokenService.verifyOrigin`) → (3) 데모 버킷(`DemoLoginRateLimiter`, Redis 키 `rl:demo:{ip}`, IP당 15분 5회, 성공·실패 모두 셈, 계정 잠금 없음, Redis 장애면 거부) 초과면 429 → (4) 아이디·비밀번호를 SHA-256 해시끼리 `MessageDigest.isEqual`로 **둘 다** 비교한 뒤 합쳐 틀리면 401 `DEMO_LOGIN_FAILED` → (5) `UserLoginService.findOrCreateDemo`가 `users` 행(`role=DEMO`, `oauth_provider=DEMO`, `oauth_subject=demo`, 이메일 `demo@ottnavi.invalid`)을 찾거나 첫 로그인 때 만든다(동시 첫 로그인의 유니크 위반은 새 트랜잭션으로 다시 읽음) → (6) 트랜잭션 밖에서 RT 발급·쿠키(구글 로그인과 같은 속성) + **응답 본문에 AT**(`AccessTokenResponse`, 화면이 직접 부르는 API라 `/auth/refresh`를 따로 부르지 않는다). 이후 재발급·로그아웃은 회원과 같고 `refresh`가 role을 DB에서 다시 읽어 DEMO가 유지된다. 고정값(이름·이메일·subject)은 `DemoAccount` 한 곳에 둔다.
  - 권한(`SecurityConfig`, 처음 맞는 규칙이 적용되므로 순서가 중요): `DELETE /api/me`·`PUT /api/me/notification-setting`은 `USER`·`ADMIN`만(데모 403), 관리자 경로는 **GET만** `ADMIN`·`DEMO`(배치 경로 GET은 `BATCH`도), 그 밖의 관리자 쓰기·실행(비교 측정 `POST /api/admin/plan-benchmarks` 포함)은 기존 규칙이라 데모 403. 회원 기능(`/api/me/**`의 설정·찜·요금·플랜 계산·저장)은 그대로 쓴다. 알림은 이중으로 막는다: 설정 변경 API 403 + `UserQueryService.isNotificationEnabled`가 DEMO면 항상 false(알림 생성 관문 `NotificationCreateService`와 가입 안내가 이 값을 본다).
  - 설정 검증(`DemoLoginProperties`): 둘 다 비면 꺼짐, 하나만 있거나 비밀번호가 16자 미만이면 기동 실패(메시지·`toString`에 값 없음). 요청 본문 `DemoLoginRequest`는 Bean Validation을 쓰지 않는다(꺼진 상태에서 400이 나가 경로가 드러나지 않게, 빈 값은 401). 단 본문이 아예 없거나 JSON이 깨지면 꺼진 상태에서도 400 `INVALID_REQUEST`다(본문 해석이 서비스보다 먼저라서, 수용). 입력값은 어떤 로그에도 남기지 않는다(실패 warn은 사유 문구만, 성공 info는 userId만).
  - 끄는 법: Cloudtype 환경 변수 두 개를 지우고 재배포한다. 남은 데모 세션은 다음 재발급에서 `AuthTokenService.refresh`가 계열을 모두 지우고 401로 끝낸다(남은 AT는 만료까지 최대 30분 유효). 공용 데이터 초기화 기능은 두지 않고(사용자 결정), 필요하면 `DELETE FROM users WHERE oauth_provider = 'DEMO'`로 지운다(하위 행은 `ON DELETE CASCADE`, 다음 로그인 때 새로 만들어진다).
  - 기능 스위치 공통 원칙(데모 로그인·번역 도구 `GEMINI_API_KEY`·메일 발송): 켜짐/꺼짐은 환경 변수 유무(또는 스위치 값)로 정하고, 끄면 그 기능만 멈출 뿐 이미 저장된 데이터(데모 계정 행, 반영된 번역 줄거리, 알림 이력)는 지우지 않는다.
  - **알려진 한계**: 공용 계정이라 여러 사람이 같은 설정·찜·플랜을 함께 바꾼다. 관리자 GET 응답(수집 이력, 제공처 매핑, 상품·가격, 알림 요약)은 데모 사용자에게 그대로 보인다(운영 데이터지만 개인정보는 없다. 알림 요약은 상태별 건수와 마지막 발송 시각뿐이다).

**IP 헤더 신뢰 문제.**
- `server.forward-headers-strategy=framework`를 쓴다. Cloudtype은 Boot가 인식하는 클라우드가 아니라 기본값이 `NONE`이다(c7). `native`는 컨테이너가 신뢰 프록시를 판정해 Vercel 같은 공인 IP 프록시 헤더를 무시할 수 있어 기각했다(도출, 배포 스모크로 확인).
- FRAMEWORK는 헤더를 조건 없이 신뢰한다. Cloudtype 주소로 직접 들어와 `X-Forwarded-For`를 위조하면 요청 제한을 우회한다 → 오리진 비밀 헤더 검사로 막는다(T-8 확정).
- **방문자 IP는 `request.getRemoteAddr()`(= `ForwardedHeaderFilter`가 반영한 `X-Forwarded-For` 첫 값)로 본다. `x-real-ip`는 방문자 IP가 아니다.** Vercel 경유 실측(Task 021, 2026-10-06)에서 `x-real-ip`는 Vercel의 IP(AWS 서울 대역으로 보이는 값, 호출마다 바뀜)였고 방문자 IP는 `remoteAddr`에 있었다. 이전 문구("x-real-ip 1순위, Vercel이 둘 다 방문자 IP로 채움")는 틀렸다. IP별 요청 제한(Bucket4j)은 `x-real-ip`를 쓰면 모든 방문자가 Vercel의 몇 개 IP로 뭉쳐 한도를 공유하게 되므로 **반드시 `remoteAddr`를 쓴다.** 이 신뢰는 오리진 비밀 헤더로 Vercel 경유만 받고 Vercel이 `X-Forwarded-For`를 덮어쓰기 때문에 성립한다(아래 실측).
- **Vercel 경유 위조 헤더 실험(Task 021, 2026-10-06, 1회)**: `x-forwarded-for: 1.2.3.4, 5.6.7.8`, `x-real-ip: 9.9.9.9`, `x-forwarded-host: spoof.example`, `x-origin-secret: fake`를 실어 `https://ottnavi.vercel.app/api/public/ott-services`를 호출했다. 응답은 200(가짜 `x-origin-secret`은 Vercel `set`이 덮어씀)이고 백엔드 로그의 `remoteAddr`는 실제 방문자 IP, `x-real-ip`는 Vercel IP, `serverName`은 Cloudtype 호스트였다. 즉 위조 값이 어느 것도 백엔드에 닿지 않았다. 한 번의 관찰이라 일반화하지 않는다.
- **Cloudtype 직접 호출 실험(Task 020, 2026-10-06, 1회)**: `x-real-ip: 9.9.9.9`, `x-forwarded-for: 1.2.3.4, 5.6.7.8`을 실었을 때 로그의 `x-real-ip`·`remoteAddr`는 모두 실제 클라이언트 IP였다(Cloudtype이 덮어씀). `x-forwarded-host: spoof.example`은 `serverName`에 그대로 반영됐다(통과). 한 번의 관찰이라 일반화하지 않는다. Vercel 경유 값은 바로 위 실험으로 확인했다.

---

## 5. 알림 outbox (FR-15·16, R11-5 확정)

- **`next_attempt_at` 임대.** 상태는 ERD의 PENDING / SENT / FAILED만 쓴다. "처리 중" 상태 대신 점유 시 `next_attempt_at = now + 임대 시간`, `attempt_count + 1`로 기록한다(도출). 발송 중 앱이 죽어도 임대가 끝나면 다시 집힌다. 실패 시 `next_attempt_at`을 백오프 시각으로, 최대 시도 도달 시 FAILED. 최대 횟수·간격은 `app.notification.*` 설정 키이고 **값은 Task 072에서 확정했다(2026-10-21)**: 최대 시도 5회(점유 횟수), 재시도 간격 1분 → 5분 → 30분 → 2시간(n번째 실패 뒤 n번째 간격, 5회째 실패는 간격 없이 FAILED), 임대 5분, 배치 크기 10건, 스케줄러 간격 1분(fixedDelay). 값의 관계는 `ShedLock lockAtMostFor(4분) < 임대(5분)`이고, 배치 크기 × 한 통 발송 시간이 lockAtMostFor 안에 들어와야 한다. SMTP `timeout`은 소켓 읽기 한 번(응답마다)에 5초를 거는 제한이라 한 통의 상한이 아니다(타임아웃 3종 합 15초도 상한이 아니다). 정상 SMTP 기준 한 통은 수 초이고, 배치 크기와 lockAtMostFor는 이 가정이 느슨하다는 점을 감안해 잡은 값이다: 한 번의 실행이 락 시간 안에 끝나야 다른 서버가 같은 행을 중복 점유하지 않고, 임대는 락보다 길어야 실행 중인 행이 다시 집히지 않는다. 임대가 만료됐는데 최대 시도에 닿은 PENDING 행(결과 기록이 유실된 경우)은 발송하지 않고 FAILED로 끝낸다. 설정 검증(`@Validated`)이 `max-attempts >= 1`, `retry-delays 개수 >= max-attempts - 1`을 기동 때 막는다.
- **처리 3단계.** ① 짧은 트랜잭션: `status=PENDING and next_attempt_at <= now`를 `id` 순 N건 `@Lock(PESSIMISTIC_WRITE)` + `jakarta.persistence.lock.timeout = -2`로 조회해 임대 기록 ② 트랜잭션 밖 발송 ③ 짧은 트랜잭션: 결과 기록.
- **SKIP LOCKED.** lock timeout `-2`는 Hibernate에서 `UPGRADE_SKIPLOCKED` → PostgreSQL `SKIP LOCKED`가 된다(c7). PostgreSQL 방언은 `PESSIMISTIC_WRITE`를 `for no key update`로 그린다는 근거가 main 브랜치 기준이라, 7.4의 실제 SQL을 통합 테스트 로그로 확인한다. **확인 결과(Task 072, Hibernate 7 + PostgreSQL 17):** `... order by id fetch first ? rows only for no key update of no1_0 skip locked`. 즉 `PESSIMISTIC_WRITE`는 `for no key update`로, 락 타임아웃 -2는 `skip locked`로 나간다.
- 기본 발송은 `@Scheduled` 1분 + ShedLock(`usingDbTime()`), 가입 안내는 `@TransactionalEventListener(AFTER_COMMIT)` + `@Async`로 같은 ①~③을 행 하나에 적용한다. AFTER_COMMIT 리스너 안의 DB 쓰기는 새 트랜잭션이 필요하므로 ①·③을 `REQUIRES_NEW`로 둔다(도출). 즉시 발송이 실패해도 PENDING이 남아 스케줄러가 재시도한다.
- **알림 생성 관문과 즉시 발송 구현(Task 073).** 모든 알림은 `NotificationCreateService` 한 곳을 지난다: `notification_enabled` 확인(설정 행이 없으면 꺼짐) → payload record를 Jackson 3으로 직렬화 → `INSERT ... ON CONFLICT (dedupe_key) DO NOTHING`(네이티브, `CAST(:payload AS jsonb)`) → 만들었으면 ID, 아니면 빈 값. `create`는 호출한 트랜잭션에 합류(재계산의 MONTHLY·PLAN_CHANGE), `createInNewTransaction`은 `REQUIRES_NEW`(AFTER_COMMIT의 가입 안내). 알림을 끈 사용자에게 이미 만든 PENDING 행은 그대로 발송되고, 다시 켜도 지난 알림을 소급해 만들지 않는다. 즉시 발송(`NotificationDispatcher.dispatchNow`)은 `claimOne`(`REQUIRES_NEW`, `findOneDueForUpdate`: 그 행의 PENDING·`next_attempt_at <= now`를 SKIP LOCKED로 잠금)으로 한 건만 점유하고, 스케줄러가 먼저 점유했으면 빈 값이라 아무것도 하지 않으므로 같은 행이 두 번 나가지 않는다. 결과 기록(`NotificationResultRecorder`)도 `REQUIRES_NEW`다. `app.notification.immediate-send-enabled: false`이면 행만 만들고 스케줄러에 맡긴다(테스트 기본값). 비동기는 `@EnableAsync`(`AsyncConfig`)와 Boot 자동 구성 실행기(`spring.task.execution.pool.core-size: 2`, 큐 무제한)다. 알림 도메인은 플랜을 모르며, 플랜을 아는 `plan/service`의 `PlanNotificationComposer`가 payload record를 만들어 넘긴다. 가입으로 안내하는 상품은 첫 달에 가격 출처가 ADMIN·USER_OVERRIDE인 상품이고(ALREADY_PAID·FREE 제외), 해지 예약을 권하는 상품은 첫 달에 있고(FREE 제외) 둘째 달에 없는 상품이다.
- **가입 안내 경로는 users 행을 잠그지 않는다(Task 073).** `notification_outbox.user_id` FK가 `ON DELETE CASCADE`이고 INSERT가 FK를 확인하므로 탈퇴 삭제와 줄이 서며, 탈퇴 뒤에는 설정 행이 없어 `isNotificationEnabled`가 false라 고아 행이 생기지 않는다. 재계산 경로는 `PlanRecalcWriter.write`가 이미 users 행을 잠가 호출한다. `@Async` 실행기는 `spring.task.execution.shutdown.await-termination: true`(30초)로 종료 때 큐에 남은 가입 안내 생성 작업을 마저 처리한다.
- 전달 보장은 최소 1회다. `dedupe_key`는 중복 **생성**을 막고, 발송 성공 직후 ③ 전 종료 시의 중복 **발송**은 허용 범위로 본다(도출). 탈퇴와 점유가 겹치면 메일 1건이 나갈 수 있어 발송 직전 행 존재를 재확인한다(도출).
- 메일은 발송 포트 하나 + SMTP·HTTPS 메일 API 구현체 둘로 두고 `app.mail.provider`로 고른다(R11-11 수용). SMTP는 `mail.smtp.connectiontimeout`·`timeout`·`writetimeout`을 반드시 설정한다(c7: 미설정 시 무기한 대기). Task 072는 SMTP 구현체(`SmtpMailClient`)와 로그 구현체(`LogMailClient`, local 기본)만 만들었고 HTTPS 메일 API 구현체는 필요할 때 `MailClient`의 구현체로 추가한다. 메일 설정이 있으면 Boot가 메일 헬스 체크를 켜 헬스 체크마다 SMTP에 접속하므로 `management.health.mail.enabled: false`로 껐다.

---

## 6. 호환성 함정

| 함정 | 대응 | 근거 |
|---|---|---|
| Boot 4는 `spring-boot-starter-flyway`가 없으면 Flyway가 돌지 않는다. PostgreSQL은 `flyway-database-postgresql`도 필요 | 의존성 체크리스트에 명시 | web, c7 |
| Boot 4의 `spring-boot-starter-batch`는 메모리(resourceless) 모드다. DB 이력은 `spring-boot-starter-batch-jdbc` 필요 | 위와 같음. `spring.batch.jdbc.initialize-schema=never`, `spring.batch.job.enabled=false` | web, c7 |
| orval v8 기본 HTTP 클라이언트가 fetch라 axios mutator·인터셉터가 동작하지 않음 | `output.httpClient: 'axios'` 명시 | c7 |
| Vercel external rewrite는 2026-04-06 이후 프로젝트에서 upstream `Cache-Control`을 따라 CDN 캐시 | 백엔드 `/api/**` 기본 `no-store` + `x-vercel-enable-rewrite-caching: 0`, 스모크로 응답 헤더 확인(T-8 확정) | web |
| 오리진 비밀 헤더는 `vercel.json`에 비밀 값을 적을 수 없고(저장소에 커밋됨), `routes`와 `rewrites`·`headers`는 함께 쓸 수 없는 것으로 보임(Vercel CLI 소스: 함께 정의하면 스키마 검증 실패, 배포 실측은 아님) | `routes` 단일 형식으로 작성하고 `transforms`(`type: request.headers`, `op: set`, `target.key`, `args: "$ORIGIN_SECRET"`, `env: ["ORIGIN_SECRET"]`)로 주입. 공식 `@vercel/config`가 만든 JSON과 같고 `routesSchema` 검증 통과. 캐시 비활성화는 `respectOriginCacheControl: false`. 실제 동작은 Task 021에서 확인(ROADMAP R-17) | c7, 실측(Task 009) |
| `vercel.json` rewrite 순서: SPA 대체를 먼저 두면 API가 `index.html`을 받음 | `/api/:path*` → SPA 대체 순서 | 도출 |
| Jackson 2·3 혼재: Boot 4는 `tools.jackson.*`, jjwt-jackson은 Jackson 2(`com.fasterxml`) 의존 | jjwt-jackson은 런타임 스코프, 앱 직렬화는 Jackson 3만. 어노테이션은 `com.fasterxml.jackson.annotation` 유지 | web, c7 |
| Redis 캐시 기본 값 직렬화가 JDK 직렬화 | JSON 직렬화기로 교체(Jackson 3용 클래스명은 구현 시 확인) | c7 |
| `@Modifying`의 `flushAutomatically`·`clearAutomatically` 기본 `false`, 벌크 연산은 1차 캐시를 갱신하지 않음 | 두 값 `true`, 벌크를 트랜잭션 첫 동작으로 | c7 |
| 부분 유니크 인덱스와 UPDATE 순서 | ARCHIVED 전환 후 명시 flush(2절) | 도출 |
| 같은 트랜잭션에서 `delete` 뒤 `save`로 같은 유니크 키를 넣으면 Hibernate가 INSERT를 먼저 실행해 위반 | 벌크 JPQL 삭제를 트랜잭션 첫 동작으로 먼저 하거나, 기존 행과 비교해 갱신(대상: `user_subscription` 전체 교체, 출연진·장르 재수집) | 도출(Task 032 db-reviewer) |
| Batch chunk 안 TMDB 호출이 DB 연결을 점유해 풀(약 5) 고갈 | T-2 확정: 배치 예외 인정, 작은 chunk | rules 충돌 |
| `@MockBean` 제거 | `@MockitoBean` | web |
| Testcontainers 2 아티팩트·패키지 변경 | `testcontainers-postgresql`, `org.testcontainers.postgresql.*` | c7 |
| WireMock 기본 아티팩트가 Jetty 11. Boot BOM은 Jetty를 12.1로 강제하고 `wiremock-jetty12` 3.13.2는 12.0 기준으로 빌드됨 | Task 016에서 셰이딩된 `wiremock-standalone` 3.13.2를 선택. `wiremock-jetty12`를 쓰면 기동 테스트로 확인. **2026-10-11 Task 041 단계 0에서 실측: `wiremock-standalone` 3.13.2가 Spring Boot 4.1.1·JDK 17에서 동적 포트로 기동하고 스텁에 응답하며 종료까지 정상(`WireMockSmokeTest` 1건 통과, Jetty 충돌 없음). 아티팩트를 바꿀 필요 없음** | c7, 실측(2026-10-11) |
| springdoc 3.x는 기본으로 `openapi 3.1.0`을 출력해 계약(`openapi.yaml`, 3.0.3)과 `nullable` 표현 등이 달라질 수 있음 | `springdoc.api-docs.version: openapi_3_0`(Task 023). 이 설정은 `3.0.1`을 출력하므로 계약 대조는 버전 문자열을 비교하지 않고 `3.0` 접두사만 검사한다 | c7, 실측(Task 016·023, `/v3/api-docs.yaml`) |
| springdoc은 produces를 지정하지 않은 operation의 응답 media type을 `*/*`로 낼 수 있고, `@RestControllerAdvice` 핸들러의 응답을 모든 operation의 오류 응답으로 자동으로 붙임 | `springdoc.default-produces-media-type: application/json`. Task 019에서 첫 operation의 200 응답이 `application/json`으로 나오는 것을 확인했다. 계약 대조는 2xx 응답만 비교한다 | c7, 실측(Task 023·019) |
| springdoc이 record 응답 필드를 `required`로 표시하는지 | 필드마다 `@Schema(requiredMode = REQUIRED)`를 붙이면 `required`에 들어간다(primitive도 자동으로 들어가지 않으므로 명시). Java enum 필드는 인라인 `enum` 목록으로 나온다 | 실측(Task 019, `/v3/api-docs.yaml`) |
| springdoc 제네릭 응답 스키마 이름(`CommonResponseListOttServiceResponse` 등)이 계약의 이름(`CommonResponseOttServiceList`)과 다름 | 계약 대조는 스키마 이름이 아니라 `$ref`를 풀어 구조(type·format·nullable·enum·required·properties·items, `allOf`는 병합)로 비교한다 | 도출(Task 023) |
| 계약 대조 테스트(`OpenApiContractComparator`)는 `minLength`·`pattern` 같은 값 제약을 비교하지 않는다 | 백엔드가 어노테이션이 아니라 서비스 코드로 검증해 springdoc도 제약을 만들지 않기 때문이다. 제약을 바꾸는 PR(예: 검색어 `minLength` 1→2)은 테스트가 잡아 주지 않으므로 `contract-checker`와 해당 서비스 테스트로 확인한다 | 확인(Task 100, 2026-11-03) |
| 계약 path는 `servers: /api` 기준 상대 경로(orval·axios `baseURL: /api`)이고 springdoc은 `/api/...` 전체 경로를 냄 | 비교기가 계약 `servers[0].url` 접두사를 생성 쪽 path에서 떼고 비교한다(api-contract.md 경로 절) | 도출(Task 023) |
| 테스트 소스의 `@RestController`도 `com.ottnavi` 아래면 `@SpringBootTest` 스캔에 잡혀 `/v3/api-docs`에 섞일 수 있음 | 테스트 전용 컨트롤러는 테스트 클래스 안의 중첩 static 클래스로 두고 `@Import`한다. 이렇게 하면 스캔에서 빠지는 것을 계약 대조 차이 0건으로 확인했다 | 실측(Task 023) |
| Spring 7 `ProblemDetail`은 `type`이 `about:blank`이면 JSON에서 `type`을 생략함 | 계약에서 `type`은 required가 아니므로 그대로 둔다. 프론트는 `type`이 없을 수 있다고 본다 | 실측(Task 023) |
| 보안 필터는 DispatcherServlet 앞이라 `@RestControllerAdvice`가 401·403을 직접 받지 못함 | 엔트리포인트·거부 핸들러가 `@Qualifier("handlerExceptionResolver") HandlerExceptionResolver`에 handler 없이(null) 위임한다. advice 적용과 `instance` 설정을 테스트로 확인했다. Lombok 생성자는 `@Qualifier`를 옮기지 않아 생성자를 직접 쓴다 | 실측(Task 023) |
| Hibernate는 `Instant`를 기본으로 `TIMESTAMP`(TZ 없음)로 매핑한다는 문서 설명이 있음(문서가 Boot 4.1에 포함된 7.x와 같은 버전인지는 미확인) | `BaseTimeEntity`에 `@JdbcTypeCode(SqlTypes.TIMESTAMP_WITH_TIMEZONE)`를 지정했다. 첫 엔티티(`OttService`, Task 019)에서 `TIMESTAMPTZ` 컬럼과 `ddl-auto=validate` 통과를 확인했다. `@Enumerated(STRING)` ↔ `VARCHAR`도 통과 | c7, 실측(Task 019) |
| Boot 4.1.1은 `server.forward-headers-strategy=framework`일 때 `ForwardedHeaderFilter`를 order `Integer.MIN_VALUE`로 등록하고, 이 필터는 `Forwarded`·`X-Forwarded-*` 원본을 요청 래퍼에서 숨긴다. 뒤의 필터·컨트롤러는 XFF 원본 체인을 볼 수 없다 | **방문자 IP는 반영된 `getRemoteAddr()`(XFF 첫 값)로 본다.** `x-real-ip`(숨김 대상이 아니라 원본)는 Vercel 경유에서 **Vercel의 IP**라 방문자 IP로 쓰면 안 된다(4절, Task 021 실측). 호스트는 `getServerName()`으로 본다. `RequestIpLoggingFilter`(Task 019)가 이 셋을 남긴다. XFF 원본 체인은 필요해지면 별도 방법이 필요하지만, 방문자 IP는 첫 값만으로 충분하다(Task 021 실측) | 실측(jar `javap`, Task 019 테스트) |
| Spring Security는 기본으로 `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0`을 붙이고, 앱이 `Cache-Control`을 직접 넣으면 덮어쓰지 않는다 | T-8 ②(`/api/**` 기본 no-store)를 이 기본 헤더로 충족한다. `SecurityConfig`에 `headers.cacheControl(withDefaults())`를 명시하고 `OttServiceApiTest`가 검사한다. 공개 조회 CDN 캐시를 열 때는 해당 응답에서만 `Cache-Control`을 넣는다. 오리진 비밀 헤더 거부(403)는 Security 체인 앞에서 끝나므로 구조상 이 헤더가 붙지 않는다(직접 호출에만 생기는 응답이라 허용) | c7, 실측(Task 019) |
| Cloudtype 설정의 환경 변수가 `Environment variables`(런타임)와 `Build Variables`(빌드 전용, "더 많은 옵션" 아래)로 나뉜다. 빌드 쪽에만 넣으면 실행 중인 앱은 값을 받지 못한다(`SPRING_PROFILES_ACTIVE`를 빌드 쪽에만 넣어 `local` 프로필로 떴고, `ORIGIN_SECRET` 미전달로 기동이 실패했다) | 런타임에 필요한 변수는 `Environment variables`에 넣고 Build Variables는 비운다(비밀 값이 빌드 인자로 남는 노출을 줄임). 프로필은 Start Command의 `-Dspring.profiles.active=prod`로도 고정한다. 문서(docs.cloudtype.io 환경 변수)에는 이 구분 설명이 없고 화면 문구("applied only at build time")로 확인했다 | 실측(Task 020, 설정 화면·로그) |
| Cloudtype 빌드는 저장소 루트를 컨텍스트로 쓰므로 `backend/` 아래 프로젝트는 서브 디렉토리(`backend`)를 지정해야 한다(빠지면 `gradlew`를 찾지 못함). Dockerfile은 Cloudtype이 자동 생성하고(`Build type is dockerfile`) `gradlew` 실행 권한과 실행 jar 탐색(`-plain.jar` 제외)도 자동이다 | 서브 디렉토리 `backend`, Build `./gradlew bootJar`(테스트는 Docker가 없어 제외), Start `java -Dspring.profiles.active=prod -jar build/libs/backend-0.0.1-SNAPSHOT.jar` | 실측(Task 020 빌드 로그), web(docs.cloudtype.io 배포·Spring Boot 가이드) |
| 프리티어 기동이 느리다: `Started` 201초(웹 컨텍스트 약 60초), Redis 헬스 첫 호출 11.5초(이후 0.3~0.5초), 매일 1회 정지 후 재기동도 3분 이상. Cloudtype 헬스체크(경로·Initial Delay)는 기본이 비어 있다 | 헬스체크를 쓰려면 경로 `/actuator/health`에 Initial Delay를 300초 이상으로 잡는다(짧으면 정상 기동 중에 재시작될 수 있음, 미검증). 첫 요청 지연과 Vercel 타임아웃은 Task 021 스모크에서 본다 | 실측(Task 020) |
| Vercel `routes[].transforms`의 `"args": "$VAR"` + `"env": ["VAR"]`는 프로젝트(해당 환경)에 그 환경 변수가 **없으면 조용히 글자 그대로**(`$VAR`) 헤더로 나간다. 그래서 `ORIGIN_SECRET`이 없거나 값이 Cloudtype과 다르면 백엔드가 403을 낸다(Task 021 첫 시도에서 발생, 값을 다시 입력하고 Vercel에서 재배포해 해결) | 환경 변수를 추가·수정한 뒤에는 **Vercel에서 재배포**한다(새 배포부터 반영). 확인은 Vercel 운영 도메인으로 `/api/public/ott-services`가 200인지로 한다(값을 볼 수 없어도 동작으로 일치 여부가 검증됨) | 실측(Task 021), web(vercel.com/docs/project-configuration/vercel-json "Using environment variables in routes") |
| Vercel의 개별 배포 주소(`ottnavi-<해시>-team-msw.vercel.app`)는 기본으로 Vercel Authentication 보호(로그인 302)가 걸려 있다. 운영 도메인(`ottnavi.vercel.app`)은 보호되지 않아 공개로 접근된다 | 스모크는 운영 도메인으로 한다. 개별 주소로는 외부에서 호출할 수 없다 | 실측(Task 021) |
| JDBC URL의 옵션은 `?`로 잇는다. 공백이면 DB 이름이 `postgres sslmode=require`로 해석돼 `FATAL: database ... does not exist`가 난다 | `jdbc:postgresql://<호스트>:5432/postgres?sslmode=require` | 실측(Task 020) |
| Redis `GenericContainer`는 `@ServiceConnection(name = "redis")`로 이름을 지정해야 연결 정보가 만들어짐. `@Bean` 컨테이너의 수명은 Spring이 관리하므로 IDE의 try-with-resources 경고는 `@SuppressWarnings("resource")`로 둔다 | `TestcontainersConfig`에 적용. Redis 연결을 쓰는 테스트는 아직 없다 | c7, 컨텍스트 로드 실측(Task 016) |
| `spring.profiles.default: local`이면 테스트도 local 프로필(compose DB·Redis)을 가리켜서, `IntegrationTestSupport`를 상속하지 않은 통합 테스트는 로컬에서만 통과하고 CI에서 실패함 | 모든 통합 테스트는 `IntegrationTestSupport`를 상속. 컨테이너를 끈 상태로 테스트해 확인 | 실측(Task 016) |
| Boot 4는 테스트 스타터가 기능별로 분리됨(`@DataJpaTest`는 `starter-data-jpa-test`, `@WithMockUser`는 `starter-security-test`) | 필요한 테스트 스타터를 추가(Task 016에서 두 개 추가). 해당 어노테이션을 실제로 쓰는 Task에서 확인 | Central POM(미검증) |
| MSW `worker.start()` 전 렌더링 시 경쟁 상태 | await 후 렌더링 | c7 |
| Vite 8·Vitest 4는 Node 20.19+ 또는 22.12+ | CI Node 버전 고정 | c7 |
| Spring Cloud OpenFeign은 feature-complete | T-3 확정: 유지 | c7 |
| Redis Cloud 무료 30MB·초당 100 ops | TMDB 버킷 로컬화, 요청 한도(R11-12) 산정 시 반영, `INFO commandstats`로 실측 | 2차 자료 |
| Supabase 무료 500MB에 `BATCH_*` 누적. Transaction 풀러 6543은 prepared statement 미지원 | Session 5432 사용, 배치 이력 정리 기준은 2단계 O4 | web |
| Cloudtype 무료 플랜은 매일 아침 중지되고 HTTP 요청으로 다시 켜지지 않아 대시보드에서 수동으로 켜야 함(초기 기획의 "요청이 서버를 깨운다" 전제는 틀림) | 무료 기간에는 cron을 끄고 수집은 로컬에서 실측, 운영 적재는 MVP 배포 때(3절), 배포는 Hobby(R11-4) | 사용자 실사용 확인 |
| Loki4j 2.1은 Logback 1.6을 요구하는데 Boot 4.1이 관리하는 Logback은 1.5.x | Loki4j **2.0.3**(Logback 1.5.38과 맞음) 사용, 2.1 이상은 Boot가 Logback 1.6으로 올린 뒤(2026-10-31 대조) | c7 + 로컬 기동 확인 |
| 설치된 lettuce-core 7.5.2는 TCP keepalive가 기본 켜짐(유휴 13초·간격 13초·3회, Java 17 NIO 확장 옵션)이다. 6.x 문서의 "기본 keepalive 없음"과 다르다 | 설정 불필요. 커스터마이저로 `socketOptions()`를 넣으면 Boot가 넣은 `connect-timeout`이 통째로 교체돼 사라지니 주의 | 소스(lettuce-core 7.5.2, spring-boot-data-redis 4.1.1) |
| Gemini 무료 등급 입력은 제품 개선에 사용됨 | 개인정보를 프롬프트에 넣지 않음 | web |
| `msw` 3에서 `worker.start()`·`server.listen()`의 `onUnhandledRequest`가 `onUnhandledFrame`으로 바뀜(설치된 타입 정의로 확인). `orval` 8.39와는 생성·타입 검사·런타임 모두 호환 확인 | `onUnhandledFrame: 'bypass'`(브라우저), 테스트 서버는 `'error'` | 실측(Task 017) |
| TypeScript 6에서 `baseUrl` 없이 `paths`만으로 `@/*` 별칭이 동작함(`baseUrl`을 넣어 본 적은 없고 deprecated 여부는 문서로 확인하지 못함) | `tsconfig.json`·`tsconfig.app.json` 양쪽에 `paths`, `vite.config.ts`에 같은 별칭 | 실측(Task 017) |
| Vite 8의 설정 로더(`configLoader: native`)는 `vite.config.ts`의 `__dirname`을 경고함 | `import.meta.dirname` 사용(Node 20.11+) | 실측(Task 017) |
| shadcn Nova 프리셋은 `clsx`·`tailwind-merge` 대신 `cn` 패키지(`shadcn-ui/cn`)를 `utils.ts`·컴포넌트가 import함. `shadcn` CLI는 `package.json`에 Tailwind가 없으면 "Tailwind 미설치"로 중단됨 | `cn`을 그대로 사용, Tailwind를 `dependencies`에 둔 뒤 `init` | 실측(Task 017) |
| `shadcn` 패키지의 하위 의존성(`braces` 등)에 `npm audit` 높음 7건이 나오지만 CLI 개발 도구 쪽이라 번들에는 들어가지 않음. `npm audit fix --force`는 `shadcn@1.0.0`으로 내려 `index.css`의 `shadcn/tailwind.css` import가 깨질 수 있음 | 강제 수정하지 않고 `shadcn` 새 버전을 기다림 | 실측(Task 017) |
| 설치된 Vitest는 5.0.3이고 이 문서의 위 줄은 "Vitest 4"로 적혀 있음. Vitest 5의 Node 요구 버전은 확인하지 못함 | Vite 8 기준(Node 20.19+/22.12+)을 유지 | 실측(Task 017) |
| `docker compose -f infra/docker-compose.yml`은 `.env`를 compose 파일이 있는 `infra/` 기준으로 찾아 루트 `.env`를 읽지 않음 | compose에 로컬 전용 기본값을 두고, 루트 `.env`가 필요하면 `--env-file .env`. DB·Redis 포트는 `127.0.0.1`에만 공개 | 도출(Task 008) |
| CodeRabbit은 기본값으로 기본 브랜치(`main`) 대상 PR만 자동 리뷰해 `develop` 대상 PR은 건너뜀. 코멘트 틀(제목·안내문)은 `language: ko-KR`에서도 영어로 나옴 | `.coderabbit.yaml`의 `reviews.auto_review.base_branches`에 `develop` 추가. Autopilot·Autofix 체크박스는 누르지 않음 | c7, 실측 |
| DB `DEFAULT`는 Hibernate가 INSERT에 쓰지 않아 필드가 null이면 `NOT NULL` 위반이 난다 | 엔티티 정적 팩토리 `create`가 기본값(`WEEKLY`, `STANDARD`, `active=true` 등)을 직접 채운다 | Task 035 테스트 |
| 복합 키 **키 클래스**(`@Embeddable`)에 리포지토리를 만들면 `The given domain class does not contain an id attribute`로 앱 기동이 실패한다 | 리포지토리는 엔티티에만 만들고 키 클래스는 `JpaRepository<엔티티, 키 클래스>`의 키 타입 칸에만 쓴다 | Task 035 실측 |
| `NUMERIC` 컬럼을 `Double`로 매핑하면 `validate`가 `found [numeric], but expecting [float(53)]`로 기동에 실패한다 | `BigDecimal`로 매핑한다 | Task 035 실측 |
| 복합 키 엔티티의 `create`에 저장 전 부모(id가 null)를 넘기면 `null value in column "name"` 같은 헷갈리는 NOT NULL 오류가 난다 | 부모를 먼저 저장한 뒤 넘긴다 | Task 035 실측 |
| `Instant`에 `@JdbcTypeCode(TIMESTAMP_WITH_TIMEZONE)`가 없어도 `validate`가 통과한다(Hibernate 7, PostgreSQL 17.6). `BaseTimeEntity` 주석("기본 매핑은 TIMESTAMP")과 다르다 | 어노테이션은 일관성을 위해 유지하고, 주석 정정은 별도로 확인한다 | Task 035 실측(`backend-dev` 검증) |
| Jackson 3에서 본문 변환 실패(`MismatchedInputException`)의 필드 경로는 `tools.jackson.core.JacksonException#getPath()`가 주는 `JacksonException.Reference` 목록(`getPropertyName()`·`getIndex()`)으로 읽는다. 경로가 비면 필드를 특정할 수 없다 | `GlobalExceptionHandler`가 원인 사슬에서 경로가 있는 `MismatchedInputException`을 찾아 `fieldErrors`로 낸다. 없으면(깨진 JSON) `INVALID_REQUEST`다 | 실측(Task 045) |
| `JobRepository`는 이미 열린 트랜잭션 안에서 실행 기록을 만드는 것을 거부한다 | 실행·복구를 부르는 서비스와 `CollectJobLauncher`에 `@Transactional`을 붙이지 않는다 | 실측(Task 045) |
| `@Bean(defaultCandidate = false)`로 둔 두 번째 `JobOperator`가 Boot의 Batch 자동 구성과 충돌하지 않는다. Boot 기본 동기 operator도 그대로 주입된다 | 비동기 operator는 `@Qualifier("collectJobOperator")`로만 받는다 | 실측(Task 045) |
| `BATCH_JOB_EXECUTION_PARAMS`의 `LocalDate` 파라미터는 `PARAMETER_VALUE`에 ISO 문자열(`2026-10-15`)로 저장된다 | 날짜 조회는 문자열 비교·`CAST(... AS DATE)`로 한다(`CollectExecutionQuery`) | 실측(Task 045) |
| 방문자 통계(Task 097 확장)용 `com.google.auth:google-auth-library-oauth2-http:1.33.0`은 `google-genai`(Spring AI Gemini 스타터)가 이미 끌고 와 있어 새 라이브러리가 아니다 | 직접 import하므로 `build.gradle`에 같은 버전으로 명시해 전이 의존에 기대지 않는다. 새 의존성 추가 없음 | 실측(`gradlew dependencies`) |
| GA Data API `runReport`에 `dateRanges`를 여럿 보내면 응답에 `dateRange` 차원이 자동으로 붙고 행의 값이 `date_range_0`, `date_range_1`…(요청 순서의 0부터 번호)로 온다. 값이 없는 범위의 행은 빠질 수 있고, 범위가 겹치면 겹친 날의 데이터가 양쪽 행에 모두 들어간다. `today`·`yesterday`·`NdaysAgo`는 속성의 시간대 기준으로 풀린다 | `GaDataClient`가 오늘·어제·`6daysAgo~today`·`29daysAgo~today` 4개를 요청 한 번에 보내고 행이 없는 범위는 0으로 읽는다. 서버가 날짜를 계산하지 않는다. 표준 속성은 하루 20만 토큰·시간당 4만 토큰이라 1회 호출 + 15분 캐시로 쓴다 | 공식 문서(Data API basics·runReport·quotas, context7) |
| GA 접근 토큰 발급·갱신(약 1시간마다)은 Feign이 아니라 google-auth 라이브러리 자체 HTTP로 나가서 `spring.cloud.openfeign.client.config.ga`의 연결 3초·응답 5초 제한이 닿지 않는다. 라이브러리 기본 제한(약 20초대 추정)은 문서로 확인하지 못했다 | 한계로 받아들인다: 토큰은 약 1시간 재사용하고 관리자 화면 한 곳만 쓰므로 발급이 느려도 방문자 카드 응답만 늦어진다(`GoogleGaAccessTokenProvider`가 `synchronized`라 그 사이 다른 관리자 요청도 같은 잠금에서 기다림). 줄이려면 `HttpTransportFactory`로 짧은 제한을 지정하는 후속 작업이 필요하다 | PR #128 검수 지적 1, 코드 확인 |
| 테스트 소스의 `@Configuration`(중첩 클래스 포함)은 앱 전체 컴포넌트 스캔에 잡혀 다른 통합 테스트 컨텍스트에 섞일 수 있다(가짜 빈 충돌 `BeanDefinitionOverrideException`). `@TestConfiguration`은 `@SpringBootTest(classes=…)`에 넘기면 Boot가 `OttnaviApplication`까지 올린다 | GA 클라이언트 테스트는 `AnnotationConfigApplicationContext`에 `@Configuration`이 아닌 클래스(`@EnableFeignClients`·`@Import`만 붙임)를 직접 `register`해 가벼운 컨텍스트를 만든다(`GaTestSupport`) | 실측(Task 097 확장) |
| 같은 클래스 안에서 `@Cacheable` 메서드를 부르면 프록시를 거치지 않아 캐시가 적용되지 않고, 다른 빈이 부르면 캐시된 옛 값을 받는다 | `PopularityRankingService`는 순위 계산(`loadRanked`)을 private으로 빼 `rank`(캐시 적용)와 `findFillCandidates`(인기 수집 직후 후보, 캐시 우회)가 함께 쓴다. 자동 테스트로 확인(`PopularityRankingServiceTest`) | 코드, 테스트 |
| `AvailabilityProcessor`는 직전 시리즈의 작품 단위 제공처를 필드에 들고 있다(수집 Step의 싱글턴) | 인기 상위 작품 채우기(`SingleTitleFetcher`)는 작품마다 새로 만들어 상태가 섞이지 않게 하고, 시즌→작품 대체 규칙은 `fetchProviders` 한 곳에만 둔다 | 코드, 통합 테스트 |

---

## 7. 결정 필요 (단일 출처)

T-1~T-8은 확정(2026-10-03), T-9는 결정 필요다. PRD 11절 항목은 PRD가 단일 출처다.

- [x] **T-1. DRAFT 덮어쓰기·탈퇴 시 하위 행 삭제 방식** (E "FK ON DELETE CASCADE 또는 서비스 로직", R FR-07·12) — **확정(2026-10-03)**: 권장안 채택. FK `ON DELETE CASCADE` + JPA cascade 삭제 미사용 + 벌크 JPQL 삭제.
  - **채택안: PostgreSQL FK `ON DELETE CASCADE`. JPA 엔티티에는 cascade 삭제(`CascadeType.REMOVE`, `orphanRemoval`)를 걸지 않고, plan 삭제는 벌크 JPQL 한 문장으로 한다.**
  - 적용 범위: `plan_month`·`plan_item` → plan, `plan_month_product` → plan_month, `plan_assignment` → plan_item·plan_month(두 경로 모두)는 CASCADE. `calc_run.plan_id`는 SET NULL(E). `plan.previous_plan_id`는 SET NULL(제안: 자기참조 삭제 순서 문제 방지). 사용자 소유 테이블(`user_setting`, `user_subscription`, `user_price_override`, `wishlist_item`, `plan`, `notification_outbox`)의 `user_id`는 CASCADE(탈퇴). 마스터 데이터를 가리키는 FK는 NO ACTION 유지.
  - 근거: ① 파생 삭제·JPA cascade는 엔티티를 모두 읽어 한 건씩 지운다(c7 Spring Data JPA). ② 벌크 JPQL·`deleteAllInBatch`는 JPA cascade와 콜백을 따르지 않으므로(c7) DB cascade가 없으면 벌크 삭제가 FK 위반으로 실패한다. 즉 "JPA cascade 없음 + 벌크 삭제" 전제에서는 DB cascade나 자식 선삭제 중 하나가 반드시 필요하다. ③ 로컬·Testcontainers·Supabase 모두 PostgreSQL이라 동작 차이가 없다. ④ 탈퇴도 `users` 행 하나 삭제로 정리되고 `calc_run`은 `plan_id`만 NULL이 된다.
  - 리스크와 대응: **1차 캐시 불일치** → `@Modifying(flushAutomatically = true, clearAutomatically = true)`, 삭제를 트랜잭션 첫 동작으로. **보이지 않는 삭제** → 자식 `@ManyToOne`에 `@OnDelete(action = OnDeleteAction.CASCADE)` 표기(Hibernate가 자식 DELETE를 내지 않음, c7), Flyway 주석, Testcontainers 테스트("재계산 후 이전 DRAFT 하위 4개 테이블 0행", "탈퇴 후 `calc_run.plan_id` NULL")로 고정. `ddl-auto=validate`가 FK 동작을 검사한다는 근거는 없다. **참조 컬럼 인덱스** → PostgreSQL은 자동 생성하지 않으므로(c7) 유니크 선두가 아닌 `plan_month_product.plan_month_id`, `plan_assignment.plan_month_id`, `calc_run.plan_id`, `plan.previous_plan_id`, 탈퇴용 각 `user_id`에 인덱스 추가. **outbox 점유와 탈퇴 경합** → 5절 재확인. Redis(RT·캐시)는 탈퇴 서비스가 별도 삭제. `watch_unit` 6개월 삭제가 ARCHIVED 플랜 참조에 막히는 문제는 별개로 2단계 O4에서 정한다.
  - 대안 B(애플리케이션 벌크 삭제): FK는 NO ACTION, 자식부터 JPQL 벌크 삭제(`plan_assignment` → `plan_month_product` → `plan_item` → `plan_month` → `plan`, 서브쿼리 조건). 삭제가 코드에 드러나지만 DRAFT 교체 5문장·탈퇴 10문장 이상이고 자식 테이블이 늘 때마다 수정해야 한다(빠뜨리면 FK 위반으로 실패하므로 조용한 잔존은 없음).
  - 대안 C(JPA `CascadeType.REMOVE` + 양방향 `@OneToMany`): 기각 권장. 한 건씩 삭제되고 rules의 "단방향 기본"과 맞지 않는다.
  - 깨지는 조건: PostgreSQL 외 DB로 이전, 행 단위 감사 로그·생명주기 콜백 필요. ERD 삭제 정책 문구 확정과 위 인덱스 추가는 ERD v0.3에 반영했다.
- [x] **T-2. 수집 chunk 안 TMDB 호출과 "외부 호출은 트랜잭션 밖"(rules) 충돌.** — **확정(2026-10-03)**: 수집 배치에 한해 예외 인정, 작은 chunk, 짧은 Feign 타임아웃, 풀 사용량 지표. `spring.datasource.connection-fetch=lazy`(web)는 측정 후 검토. 대안(기각): Tasklet이 트랜잭션 밖에서 응답을 모아 임시 저장하고 chunk는 DB만 쓰기(구현량 증가).
- [x] **T-3. OpenFeign.** — **확정(2026-10-03)**: 유지. feature-complete이며 새 프로젝트는 HTTP Service Clients를 고려하라는 안내가 있으나(c7), 스택 확정 사항이고 Boot 4.1 호환이 확인됐다. 깨지는 조건: 이후 Boot 버전에서 호환 단절.
- [x] **T-4. 운영 경로 알고리즘.** — **확정(2026-10-03)**: 완전탐색 기본 + 후보 수 상한 초과 시 그리디(1절). 상한 값은 R11-30 측정 후 정한다. 운영 계산은 선택된 알고리즘 하나만 돌리고 `plan.algorithm`에 남긴다. 두 알고리즘을 같은 `input_hash`로 비교하는 `calc_run` 기록은 FR-13 측정 경로(테스트 세트, 관리자 측정)에서만 만든다. 구현은 `plan/service/benchmark`와 `POST /api/admin/plan-benchmarks`(Task 065)다.
- [x] **T-5. CI 명세 대조 방식.** — **확정(2026-10-03)**: 새 도구 없이 테스트 코드에서 `/v3/api-docs.yaml`을 받아 `docs/api/openapi.yaml`과 YAML 파싱으로 경로·operationId·스키마·required·enum을 비교(`servers`, `info.version`, `example` 제외). 아직 구현하지 않은 API는 `openapi.yaml`에 `x-planned: true`(이름은 제안)를 달아 두고 이 표시가 있는 operation은 대조에서 제외한다. 계약 초안을 별도 파일로 나누지 않으므로 orval 생성 원천은 `openapi.yaml` 하나다.
- [x] **T-6. Cloudtype Hobby HTTP 타임아웃.** — **종결(2026-10-03), 확정(2026-10-05)**: 영향 없음. `cloudtype.io/pricing`(`/ko/pricing` 요금제 비교, 사용자 제공 스크린샷 2026-10-05)에서 HTTP 타임아웃은 프리티어 1분, **하비 5분**, 프로 30분이다. 이전에 `cloudtype.io/pricing`은 1분, `cloudtype.co.kr/pricing`은 5분으로 불일치한다고 적었는데 하비는 5분으로 확인했다. 장시간 작업은 모두 202 비동기다. 동기 계산 API 시간은 R11-30 측정 때 확인한다.
- [x] **T-7. JWT 수명.** — **확정(2026-10-03)**: Access Token 30분, Refresh Token 14일, Refresh Token은 재발급 때 회전한다. 값은 `app.jwt.access-ttl`·`app.jwt.refresh-ttl` 설정 키로 두고, 직전 RT 유예는 `app.jwt.refresh-reuse-grace`(10초)다. `JWT_SECRET`은 256비트 이상(미달 시 `WeakKeyException`, c7).
- [x] **T-8. Vercel 경유 강제와 캐시 헤더.** — **확정(2026-10-03)**: ①②를 모두 채택해 함께 적용한다. ① Vercel이 `/api` 요청에 오리진 비밀 헤더 `x-origin-secret`(값은 `ORIGIN_SECRET`)을 붙이고 백엔드가 상수 시간 비교로 검사한다. 주입 방식은 `vercel.json`의 `routes[].transforms`(`type: request.headers`, `op: set`, `env: ["ORIGIN_SECRET"]`)이다(web: vercel.com/docs/project-configuration/vercel-json). `routes`는 `rewrites`와 함께 쓸 수 있지만 둘의 적용 순서는 문서로 확정되지 않아 얇은 배포 Task에서 실측한다(ROADMAP R-17). cron은 이 검사를 Cloudtype 직접 호출로 통과한다(3절) ② `/api/**` 기본 `Cache-Control: no-store` + Vercel rewrite 캐시 비활성화(`x-vercel-enable-rewrite-caching: 0`). 공개 조회 CDN 캐시는 필요해질 때 별도로 연다.
- [ ] **T-9. 오래된 DRAFT 판정 기준 (2단계 개선).** 현재 기준(2절 저장 규칙 2번: `data_as_of`가 마지막 수집 완료 시각보다 이르면 409)은 수집이 매일 돌아 대부분의 DRAFT가 다음 날 막힌다. MVP는 프론트가 409를 받으면 자동 재계산한다(2절). 개선 후보: DRAFT에 포함된 시청 단위의 `availability_change` 또는 사용한 상품의 가격 변경이 `data_as_of` 이후에 있을 때만 차단. 판단 필요: 판정 쿼리 비용, 변경 이력 보존 범위(`availability_change`가 판정 기간 동안 남아 있는지), 놓친 변경이 결과를 틀리게 만드는 경우의 허용 여부.

### ERD 반영 (T-1 확정에 따름, ERD v0.3에 반영 완료)

- [x] 삭제 정책 문구 확정: "FK `ON DELETE CASCADE` 또는 서비스 로직" → FK `ON DELETE CASCADE`. 적용 범위는 T-1의 목록을 따른다(`calc_run.plan_id`·`plan.previous_plan_id`는 SET NULL, 마스터 FK는 NO ACTION).
- [x] 참조 컬럼 인덱스 추가: `plan_month_product.plan_month_id`, `plan_assignment.plan_month_id`, `calc_run.plan_id`, `plan.previous_plan_id`, 탈퇴 대상 테이블(`user_setting`, `user_subscription`, `user_price_override`, `wishlist_item`, `plan`, `notification_outbox`) 중 유니크 선두가 아닌 `user_id`.

## 8. 비밀 값 보관 규칙 (Task 002·015·020 공통)

> Phase 1 사람 작업 체크리스트(`PHASE1_HUMAN_TASKS.md`, 정리로 삭제)에서 옮겼다. 변수 이름만 적고 값은 어디에도 적지 않는다.

### 8.1 원칙
1. **원본은 비밀번호 관리자에만 둔다.** 발급받은 키·토큰·비밀번호는 먼저 비밀번호 관리자(예: Bitwarden, 1Password)에 항목별로 저장한다. 서비스 화면에서 한 번만 보여 주는 값(Google OAuth 클라이언트 보안 비밀, 일부 토큰, Supabase 데이터베이스 비밀번호 등)은 화면을 닫기 전에 저장한다.
2. **서비스가 값을 읽는 곳에만 복사해 넣는다.** 아래 "등록 위치"에 적힌 곳 외에는 값을 두지 않는다.
3. **채팅(Claude 포함)·커밋·PR·이슈·스크린샷·문서에 값을 적지 않는다.** Claude에게 질문할 때도 **변수 이름만** 말한다. 값이 화면에 보이는 스크린샷은 가리고 올린다.
4. **`VITE_` 변수에는 비밀 값을 넣지 않는다.** `VITE_`로 시작하는 변수는 빌드 결과(브라우저)에 그대로 들어간다.
5. **로컬 `.env`는 커밋하지 않는다.** `.gitignore`가 `.env`·`.env.*`를 막고 `.env.example`만 예외로 둔다. 새로 만든 파일이 `git status`에 보이면 커밋 전에 멈춘다.
6. **개발용과 운영용 값은 서로 다르게 만든다.** 특히 `JWT_SECRET`·`ADMIN_BATCH_TOKEN`은 로컬 `.env`(개발용)와 Cloudtype(운영용)에 같은 값을 쓰지 않는다. 운영 DB·Redis 접속 정보는 로컬 `.env`에 넣지 않는다(로컬은 docker compose 기본값을 쓴다).

### 8.2 비밀 값별 발급처와 등록 위치

| 이름 | 발급·생성 | 등록 위치 | 비고 |
|---|---|---|---|
| `TMDB_API_KEY` | TMDB 계정 설정 → API | 로컬 `.env`, Cloudtype 환경 변수(Task 020 또는 092) | v3 API 키와 읽기 액세스 토큰이 함께 발급된다. 어느 쪽을 쓸지는 수집 구현 때 정하므로 둘 다 비밀번호 관리자에 보관 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud 콘솔 → OAuth 클라이언트 | 로컬 `.env`, Cloudtype(Task 092 최종 점검 때) | 클라이언트 보안 비밀은 생성 직후에 저장 |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`(운영) | Supabase 프로젝트(Session Pooler 5432) | **Cloudtype 환경 변수만** | 로컬 `.env`에는 넣지 않는다 |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`(운영) | Redis Cloud 데이터베이스 | **Cloudtype 환경 변수만** | 로컬 `.env`에는 넣지 않는다 |
| `JWT_SECRET` | 직접 생성(아래 명령) | 로컬 `.env`(개발용), Cloudtype(운영용) | 256비트 이상, 두 값은 서로 다르게 |
| `ADMIN_BATCH_TOKEN` | 직접 생성 | **GitHub Actions secrets**, Cloudtype, 로컬 `.env`(개발용) | cron이 `Authorization: Bearer`로 보냄. GitHub·Cloudtype 값은 같아야 함 |
| `BACKEND_BASE_URL` | Cloudtype 공개 주소(`https://`로 시작, 끝에 `/` 없이) | **GitHub Actions secrets** | `collect.yml`이 Vercel을 거치지 않고 직접 호출할 주소(Task 047). 비밀은 아니지만 워크플로가 읽도록 시크릿으로 둔다 |
| `ORIGIN_SECRET` | 직접 생성 | **GitHub Actions secrets**, **Vercel(Production·Preview 둘 다)**, Cloudtype | 세 곳의 값이 같아야 한다. 로컬에서는 오리진 검사를 끈다(`app.origin-secret.enabled=false`)라서 `.env`에 불필요 |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` | Gmail 앱 비밀번호 | 로컬 `.env`, 일회성 Cloudtype 서비스(Task 022), 운영 Cloudtype(Task 092) | 일반 로그인 비밀번호가 아니라 앱 비밀번호 16자리 |
| Cloudtype 배포 토큰, 백엔드 주소 | Cloudtype(Task 020) | GitHub Actions secrets | 이름은 R-12 결정으로 정한다 |
| `APP_FRONTEND_ORIGIN`, `OAUTH2_REDIRECT_BASE_URL` | 비밀 아님(주소) | Cloudtype, 로컬 `.env` | |
| `VITE_USE_MOCK` | 비밀 아님(`true`/`false`) | `frontend/.env.local` | 공개 값만 |

### 8.3 난수 만드는 법 (PowerShell)
화면에 출력하지 않고 클립보드로 복사한 뒤 비밀번호 관리자에 붙여 넣는다. 아래 명령은 Windows PowerShell 5.1과 PowerShell 7 모두에서 동작한다.
```powershell
# 32바이트(256비트) 난수를 Base64로 만들어 클립보드에 복사. 변수마다 한 번씩 실행해 값을 따로 만든다.
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) | Set-Clipboard
```
- `JWT_SECRET`: 위 명령으로 32바이트(Base64 44자). 길게 하려면 `byte[] 48`로 바꾼다.
- `ADMIN_BATCH_TOKEN`, `ORIGIN_SECRET`: 같은 명령으로 각각 따로 만든다. HTTP 헤더에 쓰이는 값이라 Base64의 `+`, `/`, `=`가 문제가 되면 `byte[] 32`를 16진수로 바꿔서 쓴다(`($b | ForEach-Object { $_.ToString('x2') }) -join ''`).
- 클립보드 기록 관리 도구를 쓰고 있다면 붙여 넣은 뒤 해당 기록을 지운다.

### 8.4 노출됐을 때 (한 줄 절차)
| 값 | 재발급 |
|---|---|
| 아무 키나 커밋·채팅에 노출 | 즉시 해당 서비스에서 폐기·재발급 → 등록 위치 전부 교체. git 이력에서 지우는 것은 이미 늦다(공개 저장소). |
| `ORIGIN_SECRET` | 새 값 생성 → Cloudtype → Vercel(Production·Preview) → GitHub secrets 순으로 교체 → 재배포. 교체하는 동안 Cloudtype과 Vercel 값이 어긋나는 구간에는 `/api` 요청이 403이 된다(재배포가 끝날 때까지 수 분). 노출 사고 대응이라 수용한다 |
| `ADMIN_BATCH_TOKEN` | 새 값 생성 → Cloudtype → GitHub secrets 교체 |
| `JWT_SECRET` | 새 값 생성 → Cloudtype 교체 → 재시작(모든 사용자 로그아웃됨) |
| DB·Redis 비밀번호 | 각 서비스 콘솔에서 비밀번호 재설정 → Cloudtype 교체 |
| TMDB·Google·Gmail 앱 비밀번호 | 각 콘솔에서 폐기 후 재발급 → 등록 위치 교체 |
| Cloudtype 배포 토큰 | Cloudtype에서 폐기·재발급 → GitHub secrets 교체 |
