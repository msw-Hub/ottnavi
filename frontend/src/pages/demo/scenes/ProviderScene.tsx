import { ProviderMappingTable } from '@/features/admin/components/providers/ProviderMappingTable'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import { buildDemoProviders } from '@/features/demo/data/admin'
import { DEMO_OTT_SERVICES } from '@/features/demo/data/catalog'
import { AdminSceneFrame } from '@/pages/demo/scenes/AdminSceneFrame'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

/** 13번 장면: 제공처 매핑. 마지막 지점에서 새 제공처가 티빙에 연결된 모습으로 바뀐다. */
export function ProviderScene({ point }: SceneViewProps) {
  const isMapped = point >= 4
  return (
    // 줄마다 저장 요청을 준비하는 훅이 있어 감싼다. 미리 넣을 응답은 없다
    <DemoQueryProvider getEntries={() => []}>
      <AdminSceneFrame activePath="/admin/providers" unmappedProviderCount={isMapped ? 0 : 1}>
        <section data-demo-focus="providers" className="grid gap-3">
          <h2 className="text-lg font-semibold">TMDB 제공처</h2>
          <ProviderMappingTable
            providers={buildDemoProviders(isMapped)}
            services={DEMO_OTT_SERVICES}
          />
        </section>
      </AdminSceneFrame>
    </DemoQueryProvider>
  )
}
