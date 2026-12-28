import { useState } from 'react'
import { CollectRunTable } from '@/features/admin/components/collect/CollectRunTable'
import { buildDemoExecutions, type CollectStage } from '@/features/demo/data/admin'
import { DEMO_SERVICE_NAMES } from '@/features/demo/data/persona'
import { AdminSceneFrame } from '@/pages/demo/scenes/AdminSceneFrame'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

const STAGES: CollectStage[] = ['history', 'running', 'failed', 'recovered'] // 지점 1~4의 모습
const doNothing = () => {} // 장면은 눌리지 않는다(inert)

/**
 * 12번 장면: 수집. 실제 화면 전체가 아니라 실행 이력 표만 쓴다. 화면 전체에는 알림 상태와 수동 실행 양식이 앞에 있어 이야기가 흐려진다.
 */
export function CollectScene({ point }: SceneViewProps) {
  const [now] = useState(() => new Date()) // 지점을 넘기는 동안 시각이 바뀌지 않게 한 번만 정한다
  return (
    <AdminSceneFrame activePath="/admin/collect">
      <section data-demo-focus="history" className="grid gap-3">
        <h2 className="text-lg font-semibold">실행 이력</h2>
        <CollectRunTable
          executions={buildDemoExecutions(STAGES[point - 1], now)}
          serviceNames={DEMO_SERVICE_NAMES}
          focusRequest={null}
          restartingExecutionId={null}
          onRecover={doNothing}
          onRestart={doNothing}
        />
      </section>
    </AdminSceneFrame>
  )
}
