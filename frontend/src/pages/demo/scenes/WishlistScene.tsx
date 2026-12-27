import { getListOttServicesQueryKey } from '@/api/generated/product/product'
import { getListWishlistItemsQueryKey } from '@/api/generated/wishlist/wishlist'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import { buildDemoWishlist } from '@/features/demo/data/account'
import { DEMO_OTT_SERVICES } from '@/features/demo/data/catalog'
import { WishlistScreen } from '@/features/wishlist/components/WishlistScreen'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

/**
 * 6번 장면: 찜 목록. 실제 화면 전체를 쓴다. 3번 지점부터는 방금 찜한 작품이 "꼭 볼 작품"으로 바뀐 목록이다.
 */
export function WishlistScene({ point }: SceneViewProps) {
  const isPrioritySet = point >= 3
  return (
    <DemoQueryProvider
      key={String(isPrioritySet)}
      getEntries={() => [
        [getListOttServicesQueryKey(), DEMO_OTT_SERVICES],
        [getListWishlistItemsQueryKey(), buildDemoWishlist(isPrioritySet)],
      ]}
    >
      <WishlistScreen />
    </DemoQueryProvider>
  )
}
