import { PriceHistoryPanel } from '@/features/admin/components/products/PriceHistoryPanel'
import { ProductTable } from '@/features/admin/components/products/ProductTable'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import { buildDemoProducts, PRICED_PRODUCT } from '@/features/demo/data/admin'
import { DEMO_OTT_SERVICES } from '@/features/demo/data/catalog'
import { getTodayDateString } from '@/lib/dateUtils'
import { AdminSceneFrame } from '@/pages/demo/scenes/AdminSceneFrame'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

const SERVICE_NAMES = new Map(
  DEMO_OTT_SERVICES.map((service) => [service.ottServiceId, service.name]),
)
const doNothing = () => {} // 장면은 눌리지 않는다(inert)

/** 14번 장면: 상품·요금. 3번 지점부터는 티빙 상품을 골라 요금 이력을 연 모습이다. */
export function ProductScene({ point }: SceneViewProps) {
  const products = buildDemoProducts()
  const today = getTodayDateString()
  const selected =
    point >= 3 ? products.find((product) => product.productId === PRICED_PRODUCT.productId) : null
  return (
    <DemoQueryProvider getEntries={() => []}>
      <AdminSceneFrame activePath="/admin/products">
        <section data-demo-focus="products" className="grid gap-3">
          <h2 className="text-lg font-semibold">OTT 구독상품</h2>
          <ProductTable
            products={products}
            serviceNames={SERVICE_NAMES}
            selectedProductId={selected?.productId ?? null}
            today={today}
            onSelect={doNothing}
            onEdit={doNothing}
          />
        </section>
        {selected && (
          <div data-demo-focus="price-history">
            <PriceHistoryPanel product={selected} serviceName={PRICED_PRODUCT.name} today={today} />
          </div>
        )}
      </AdminSceneFrame>
    </DemoQueryProvider>
  )
}
