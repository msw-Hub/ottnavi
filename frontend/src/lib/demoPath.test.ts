import { expect, it } from 'vitest'
import { isDemoPath } from '@/lib/demoPath'

// 막으려는 사고: 다른 화면까지 데모로 보아 로그인 복원을 건너뛰면 새로고침할 때마다 로그아웃된 것처럼 보인다
it.each([
  ['/demo', true],
  ['/demo/', true],
  ['/', false],
  ['/demolition', false],
  ['/demo/other', false],
  ['/plan', false],
])('%s → %s', (pathname, expected) => {
  expect(isDemoPath(pathname)).toBe(expected)
})
