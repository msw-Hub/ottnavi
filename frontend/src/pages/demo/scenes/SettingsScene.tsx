import { getListMyServicePricesQueryKey } from '@/api/generated/product/product'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import { buildDemoPrices, buildDemoSettings } from '@/features/demo/data/account'
import { DEMO_OTT_SERVICES } from '@/features/demo/data/catalog'
import { SettingsForm } from '@/features/onboarding/components/SettingsForm'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

/**
 * 5번 장면: 내 설정. 실제 설정 폼이 지점마다 한 칸씩 채워진다(2번에서 시청 시간, 3번에서 예산).
 * 폼은 처음 그릴 때의 값만 읽으므로 지점이 바뀌면 key로 새로 그린다.
 */
export function SettingsScene({ point }: SceneViewProps) {
  return (
    <DemoQueryProvider
      getEntries={() => [[getListMyServicePricesQueryKey(), { services: buildDemoPrices() }]]}
    >
      {/* 폼(max-w-2xl)을 왼쪽에 붙여 오른쪽에 말풍선 자리를 남긴다 */}
      <div className="max-w-2xl">
        <SettingsForm
          key={point}
          settings={buildDemoSettings({ watchTime: point >= 2, budget: point >= 3 })}
          services={DEMO_OTT_SERVICES}
        />
      </div>
    </DemoQueryProvider>
  )
}
