import { useState } from 'react'
import { getGetAdminNotificationSummaryQueryKey } from '@/api/generated/admin/admin'
import { NotificationSummary } from '@/features/admin/components/collect/NotificationSummary'
import type { MonitoringLinkUrls } from '@/features/admin/components/monitoring/grafanaLink'
import { MonitoringScreenView } from '@/features/admin/components/monitoring/MonitoringScreenView'
import { DemoQueryProvider } from '@/features/demo/components/DemoQueryProvider'
import {
  buildDemoNotificationSummary,
  buildDemoUserStats,
  buildDemoVisitorStats,
} from '@/features/demo/data/admin'
import { AdminSceneFrame } from '@/pages/demo/scenes/AdminSceneFrame'

/*
 * 바깥 도구 주소 자리. 실제 주소(grafanaLink.ts의 값)는 비공개라 import하지 않는다. 화면 안의 글자뿐 아니라 받는 파일에도 남지 않는다.
 * 빈 글자로 두면 "준비 중"으로 보여서, 어디로도 가지 않는 '#'을 넣어 관리자가 보는 [열기] 모양을 만든다(장면은 눌리지 않는다).
 */
const HIDDEN_URLS: MonitoringLinkUrls = {
  grafanaDashboard: '#',
  grafanaExplore: '#',
  grafanaAlertRules: '#',
  cloudtypeConsole: '#',
}
const doNothing = () => {}

/** 16번 장면: 모니터링. 숫자는 모두 지어낸 예시다. */
export function MonitoringScene() {
  const [now] = useState(() => new Date())
  return (
    <DemoQueryProvider
      getEntries={() => [
        [getGetAdminNotificationSummaryQueryKey(), buildDemoNotificationSummary()],
      ]}
    >
      <AdminSceneFrame activePath="/admin/monitoring">
        <MonitoringScreenView
          urls={HIDDEN_URLS}
          overview={{
            userStats: {
              status: 'success',
              stats: buildDemoUserStats(now),
              error: null,
              onRetry: doNothing,
            },
            visitorStats: {
              status: 'success',
              stats: buildDemoVisitorStats(now),
              error: null,
              onRetry: doNothing,
            },
            notificationSummary: <NotificationSummary />,
          }}
        />
      </AdminSceneFrame>
    </DemoQueryProvider>
  )
}
