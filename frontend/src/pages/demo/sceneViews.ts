import type { ComponentType } from 'react'
import { ChangeHistoryScene } from '@/pages/demo/scenes/ChangeHistoryScene'
import { CollectScene } from '@/pages/demo/scenes/CollectScene'
import { HomeScene } from '@/pages/demo/scenes/HomeScene'
import { IntroScene } from '@/pages/demo/scenes/IntroScene'
import { MailScene } from '@/pages/demo/scenes/MailScene'
import { MonitoringScene } from '@/pages/demo/scenes/MonitoringScene'
import { MonthlyPlanScene } from '@/pages/demo/scenes/MonthlyPlanScene'
import { OutroScene } from '@/pages/demo/scenes/OutroScene'
import { PlanCompareScene } from '@/pages/demo/scenes/PlanCompareScene'
import { PricingScene } from '@/pages/demo/scenes/PricingScene'
import { ProductScene } from '@/pages/demo/scenes/ProductScene'
import { ProviderScene } from '@/pages/demo/scenes/ProviderScene'
import { SearchScene } from '@/pages/demo/scenes/SearchScene'
import { SettingsScene } from '@/pages/demo/scenes/SettingsScene'
import { TitleDetailScene } from '@/pages/demo/scenes/TitleDetailScene'
import { TranslationScene } from '@/pages/demo/scenes/TranslationScene'
import { WishlistScene } from '@/pages/demo/scenes/WishlistScene'

/** 장면 그림이 받는 값. 지점이 바뀌면 그 행동의 결과가 보이도록 장면도 함께 바뀐다. */
export interface SceneViewProps {
  point: number // 이 장면에서 지금 설명하는 지점(1부터). 지점의 뜻은 features/demo/scenes.ts에 있다
}

/*
 * 장면 번호 → 장면 그림. 여기 없는 번호는 틀(DemoShell)이 "준비 중"으로 보인다.
 * features/demo가 아니라 pages에 두는 이유: 장면은 plan·wishlist·admin 등 여러 기능의 부품을 조립하는데, 기능 폴더끼리는 import하지 않는다.
 */
export const SCENE_VIEWS: Partial<Record<number, ComponentType<SceneViewProps>>> = {
  1: IntroScene,
  2: HomeScene,
  3: SearchScene,
  4: TitleDetailScene,
  5: SettingsScene,
  6: WishlistScene,
  7: PricingScene,
  8: PlanCompareScene,
  9: MonthlyPlanScene,
  10: MailScene,
  11: ChangeHistoryScene,
  12: CollectScene,
  13: ProviderScene,
  14: ProductScene,
  15: TranslationScene,
  16: MonitoringScene,
  17: OutroScene,
}
