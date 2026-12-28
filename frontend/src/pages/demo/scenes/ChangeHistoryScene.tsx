import { useState } from 'react'
import { DEMO_SERVICE_NAMES } from '@/features/demo/data/persona'
import { buildDemoChange } from '@/features/demo/data/story'
import { PlanChangeEntry } from '@/features/plan/components/PlanChangeEntry'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

/**
 * 11번 장면: 변경 내역. 실제 화면의 기록 카드 한 건이다. 1번 지점은 접힌 모습, 2번부터는 눌러서 펼친 모습이다.
 * 펼침 여부는 카드가 처음 그려질 때만 정해지므로 바뀔 때 key로 새로 그린다.
 */
export function ChangeHistoryScene({ point }: SceneViewProps) {
  const [change] = useState(() => buildDemoChange())
  const isExpanded = point >= 2
  return (
    // 접힌 카드는 장면 맨 위에 있어 "여기를 눌러요"가 아래로 붙는다. 잘리지 않게 자리(40px)를 남긴다
    <div data-demo-focus="change" className={isExpanded ? undefined : 'pb-10'}>
      <PlanChangeEntry
        key={String(isExpanded)}
        entry={change}
        serviceNames={DEMO_SERVICE_NAMES}
        defaultExpanded={isExpanded}
      />
    </div>
  )
}
