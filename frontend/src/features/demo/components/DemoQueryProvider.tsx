import { useState, type ReactNode } from 'react'
import { QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { createOfflineQueryClient } from '@/features/demo/offlineQueryClient'

interface DemoQueryProviderProps {
  getEntries: () => [QueryKey, unknown][] // 미리 넣을 응답. 처음 한 번만 부른다. 값이 바뀌어야 하면 key를 바꿔 새로 만든다
  children: ReactNode
}

/** 장면 안의 부품이 서버 대신 예시 응답을 읽게 한다(offlineQueryClient.ts 참고). */
export function DemoQueryProvider({ getEntries, children }: DemoQueryProviderProps) {
  const [client] = useState(() => createOfflineQueryClient(getEntries()))
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
