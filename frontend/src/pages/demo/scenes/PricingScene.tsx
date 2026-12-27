import {
  getListMyServicePricesQueryKey,
  getListOttServicesQueryKey,
} from '@/api/generated/product/product'
import { getGetMySettingsQueryKey } from '@/api/generated/user/user'
import { getListWishlistItemsQueryKey } from '@/api/generated/wishlist/wishlist'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import { buildDemoPrices, buildDemoSettings, buildDemoWishlist } from '@/features/demo/data/account'
import { DEMO_OTT_SERVICES } from '@/features/demo/data/catalog'
import { PricingScreen } from '@/features/pricing/components/PricingScreen'

/** 7번 장면: 요금 확인. 실제 화면 전체를 쓴다. 요금은 플랜 계산(8·9번)과 같은 값이다. */
export function PricingScene() {
  return (
    <DemoQueryProvider
      getEntries={() => [
        [getListOttServicesQueryKey(), DEMO_OTT_SERVICES],
        [getListMyServicePricesQueryKey(), { services: buildDemoPrices() }],
        [getGetMySettingsQueryKey(), buildDemoSettings()],
        [getListWishlistItemsQueryKey(), buildDemoWishlist()],
      ]}
    >
      <PricingScreen />
    </DemoQueryProvider>
  )
}
