import { useState, type ReactNode } from 'react'
import { OverviewApplyResult } from '@/features/admin/components/overview/OverviewApplyResult'
import { OverviewCandidateTable } from '@/features/admin/components/overview/OverviewCandidateTable'
import { OverviewDraftTable } from '@/features/admin/components/overview/OverviewDraftTable'
import {
  buildDemoDrafts,
  DEMO_APPLY_RESULT,
  DEMO_CANDIDATES,
  PASSED_DRAFT_ID,
} from '@/features/demo/data/admin'
import { AdminSceneFrame } from '@/pages/demo/scenes/AdminSceneFrame'
import type { SceneViewProps } from '@/pages/demo/sceneViews'

const doNothing = () => {} // 장면은 눌리지 않는다(inert)

// 실제 번역 화면(OverviewTranslateScreen)의 상자와 같은 모양
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      data-demo-focus={id}
      className="grid gap-3 rounded-xl border border-border bg-card p-4"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/**
 * 15번 장면: 줄거리 번역. 1번 지점은 후보, 2~3번은 검사를 마친 초안, 4번은 하나를 반영한 결과다.
 * 실제 화면은 초안을 검사 결과별 탭으로 나누지만, 세 결과를 한눈에 비교하도록 한 목록에 모았다.
 */
export function TranslationScene({ point }: SceneViewProps) {
  const [now] = useState(() => new Date())
  const drafts = buildDemoDrafts(now)
  const isApplied = point >= 4
  return (
    <AdminSceneFrame activePath="/admin/llm">
      {point === 1 ? (
        <Section id="candidates" title="번역 후보">
          <OverviewCandidateTable
            candidates={DEMO_CANDIDATES}
            pendingTitleId={null}
            blockedReason={null}
            cooldownTitleId={null}
            cooldownMessage=""
            onCreate={doNothing}
          />
        </Section>
      ) : (
        <>
          {isApplied && (
            <Section id="result" title="반영 결과">
              <OverviewApplyResult
                view={{
                  result: DEMO_APPLY_RESULT,
                  titlesByDraftId: new Map(drafts.map((draft) => [draft.draftId, draft.title])),
                }}
                onRequestRevert={doNothing}
              />
            </Section>
          )}
          <Section id="drafts" title="초안 검토">
            <OverviewDraftTable
              // 반영한 초안은 목록에서 빠진다
              drafts={drafts.filter((draft) => !isApplied || draft.draftId !== PASSED_DRAFT_ID)}
              isSelectable={false}
              selectedIds={new Set()}
              onToggle={doNothing}
              onToggleAll={doNothing}
              renderEditor={() => null}
              onEdit={doNothing}
              onApply={doNothing}
              onRetranslate={doNothing}
              onDelete={doNothing}
              getBusyAction={() => null}
              blockedReason={null}
              retranslateBlockedReason={null}
            />
          </Section>
        </>
      )}
    </AdminSceneFrame>
  )
}
