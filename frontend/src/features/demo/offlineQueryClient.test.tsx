import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createOfflineQueryClient } from '@/features/demo/offlineQueryClient'

// 막으려는 사고: 기능 훅이 enabled를 직접 켜거나 미리 넣은 값이 낡은 값으로 취급되어, 데모가 실제 서버로 요청한다
it('훅이 조회를 직접 켜도 요청하지 않고, 넣어 둔 값은 보여 준다', async () => {
  const queryFn = vi.fn().mockResolvedValue({ success: true, data: '서버 값' })
  function Probe() {
    const seeded = useQuery<{ data: string }>({
      queryKey: ['seeded'],
      queryFn,
      enabled: true,
      staleTime: 0,
      refetchOnMount: 'always',
    })
    const missing = useQuery({ queryKey: ['missing'], queryFn, enabled: true })
    return (
      <p>
        {seeded.data?.data} / {missing.status}
      </p>
    )
  }

  const client = createOfflineQueryClient([[['seeded'], '예시 값']])
  render(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  )
  await client.invalidateQueries()
  await new Promise((resolve) => setTimeout(resolve, 30))

  expect(screen.getByText('예시 값 / pending')).toBeInTheDocument()
  expect(queryFn).not.toHaveBeenCalled()
})
