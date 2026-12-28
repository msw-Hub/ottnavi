import { useState } from 'react'
import { buildDemoMails, type DemoMail } from '@/features/demo/data/story'
import { formatWon } from '@/lib/format'

/**
 * 메일 한 통. 제목 줄과, 실제 메일처럼 밝은 종이 위의 본문이다.
 * 실제 메일 본문은 서버가 만드는 HTML이고 미리보기 팝업(PlanMailPreviewDialog)은 그것을 서버에서 받아 온다.
 * 데모는 서버에 요청하지 않으므로 같은 구성(인사 → 구독할 서비스 → 버튼)으로 여기서 그린다.
 */
function MailCard({ mail }: { mail: DemoMail }) {
  return (
    <article className="grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-xl border bg-card">
      <header className="grid content-start gap-1 px-4 py-3">
        <p className="text-sm text-muted-foreground">{mail.when}</p>
        <h2 className="font-bold break-keep">{mail.subject}</h2>
      </header>
      <div className="bg-mail-canvas p-3 sm:p-4">
        <div className="grid gap-4 rounded-lg bg-mail-surface p-4 text-mail-fg sm:p-5">
          <h3 className="text-lg font-bold">{mail.heading}</h3>
          <p className="text-sm break-keep">{mail.intro}</p>
          <section className="grid gap-1.5">
            <h4 className="text-sm font-semibold text-mail-muted-fg">구독할 서비스</h4>
            <ul className="grid gap-1">
              {mail.products.map((product) => (
                <li key={product.productId} className="flex justify-between gap-3">
                  <span className="font-semibold">{product.name}</span>
                  <span className="tabular-nums">{formatWon(product.price)}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between gap-3 border-t border-mail-border pt-1.5 font-bold">
              <span>이달 비용</span>
              <span className="tabular-nums">{formatWon(mail.monthCost)}</span>
            </p>
          </section>
          <section className="grid gap-1.5">
            <h4 className="text-sm font-semibold text-mail-muted-fg">
              볼 작품 {mail.watches.length}개
            </h4>
            <ul className="grid gap-1 text-sm">
              {mail.watches.map((watch) => (
                <li key={watch.name} className="flex justify-between gap-3">
                  <span>{watch.name}</span>
                  <span className="shrink-0 text-mail-muted-fg tabular-nums">{watch.detail}</span>
                </li>
              ))}
            </ul>
          </section>
          <p className="w-fit rounded-md bg-mail-accent px-5 py-2.5 text-sm font-bold text-mail-surface">
            {mail.buttonLabel}
          </p>
          <p className="border-t border-mail-border pt-3 text-xs text-mail-muted-fg">
            이 알림은 OTT내비의 알림 설정에서 언제든 끌 수 있어요.
          </p>
        </div>
      </div>
    </article>
  )
}

/** 10번 장면: 알림 메일. 저장 직후 메일과 매월 1일 메일을 나란히 둔다. 금액과 작품은 9번 장면의 플랜과 같다. */
export function MailScene() {
  const [mails] = useState(() => buildDemoMails())
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {mails.map((mail) => (
        <div key={mail.id} data-demo-focus={`mail-${mail.id}`}>
          <MailCard mail={mail} />
        </div>
      ))}
    </div>
  )
}
