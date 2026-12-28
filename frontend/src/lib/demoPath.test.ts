import { expect, it } from 'vitest'
import { isDemoPath, isOldDemoLoginLink } from '@/lib/demoPath'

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

// 막으려는 사고: 이미 전달한 링크가 로그인 화면에서 멈추는 것, 평범한 로그인 화면까지 데모로 보내는 것
it.each([
  ['/login', '?demo=1', true],
  ['/login/', '?demo=1&utm_source=doc', true],
  ['/login', '', false],
  ['/login', '?demo=0', false],
  ['/', '?demo=1', false],
])('예전 데모 링크 %s%s → %s', (pathname, search, expected) => {
  expect(isOldDemoLoginLink({ pathname, search })).toBe(expected)
})
