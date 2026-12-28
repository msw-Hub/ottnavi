import type { ReactNode } from 'react'
import { AdminNav } from '@/features/admin/components/AdminNav'

interface AdminSceneFrameProps {
  activePath: string // 지금 보는 관리자 화면의 주소. 주소가 /demo라 메뉴가 스스로 알 수 없어 알려 준다
  unmappedProviderCount?: number // 메뉴의 "제공처 매핑 (1)" 숫자
  children: ReactNode
}

/** 관리자 장면(12~16번)이 함께 쓰는 틀. 실제 AdminLayout과 같은 메뉴와 간격이고, 서버에서 읽는 부분만 뺐다. */
export function AdminSceneFrame({
  activePath,
  unmappedProviderCount,
  children,
}: AdminSceneFrameProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">관리자</p>
        <AdminNav unmappedProviderCount={unmappedProviderCount} activePath={activePath} />
      </div>
      {children}
    </div>
  )
}
