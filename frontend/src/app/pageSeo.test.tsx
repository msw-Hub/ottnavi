import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, waitFor } from '@testing-library/react'
import { http as mswHttp, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Providers } from '@/app/providers'
import { routes } from '@/app/router'
import { DEFAULT_DESCRIPTION, SITE_ORIGIN } from '@/components/common/PageSeo'
import { handlers } from '@/mocks/handlers'
import { resetMockSession } from '@/mocks/mockSession'
import { TitleDetailPage } from '@/pages/TitleDetailPage'

/*
 * 화면별 정식 주소(canonical)·설명문(description)·검색 제외(noindex) 테스트.
 * 막으려는 사고: 여러 화면이 같은 정식 주소를 가리킴, 화면을 옮긴 뒤 이전 화면의 태그가 남음, 사이트맵과 정식 주소가 어긋남.
 */

const server = setupServer(...handlers)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  resetMockSession()
})
afterAll(() => server.close())

beforeEach(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true')
  // 테스트 문서에는 index.html이 없으므로 원래 있는 설명문 태그를 만들어 둔다
  document.head.innerHTML = `<meta name="description" content="${DEFAULT_DESCRIPTION}">`
})
afterEach(() => vi.unstubAllEnvs())

const indexHtml = readFileSync(resolve(import.meta.dirname, '../../index.html'), 'utf8')
const sitemap = readFileSync(resolve(import.meta.dirname, '../../public/sitemap.xml'), 'utf8')
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])

// 색인을 막지 않는 공개 화면. 방침·약관은 사이트맵에는 없지만 정식 주소는 있어야 한다
const publicUrls = [...sitemapUrls, `${SITE_ORIGIN}/privacy`, `${SITE_ORIGIN}/terms`]

const getCanonicals = () =>
  [...document.querySelectorAll('link[rel="canonical"]')].map((el) => el.getAttribute('href'))
const getDescriptions = () =>
  [...document.querySelectorAll('meta[name="description"]')].map((el) => el.getAttribute('content'))
const hasNoIndex = () => document.querySelector('meta[name="robots"][content="noindex"]') !== null

function renderRouter(router: ReturnType<typeof createMemoryRouter>) {
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  )
  return router
}

describe('PageSeo', () => {
  it('화면을 옮기면 정식 주소와 설명문이 그 화면 것 하나로 바뀌고, 검색 제외 표시는 남지 않는다', async () => {
    const router = renderRouter(createMemoryRouter(routes, { initialEntries: ['/?utm_source=x'] }))

    // 1. 공개 화면 전부: 정식 주소가 사이트맵과 글자까지 같고, 설명문은 서로 다르다
    const descriptions = new Set<string | null>()
    for (const url of publicUrls) {
      const path = url.slice(SITE_ORIGIN.length)
      // 검색 조건이 붙은 주소로 들어와도 정식 주소에는 붙지 않아야 한다
      await act(() => router.navigate(`${path}?utm_source=x`))
      await waitFor(() => expect(getCanonicals()).toEqual([url]))
      expect(getDescriptions()).toHaveLength(1)
      descriptions.add(getDescriptions()[0])
      expect(hasNoIndex(), url).toBe(false)
    }
    expect(descriptions.size).toBe(publicUrls.length)

    // 2. 검색 결과: 검색에서 빼고, 이전 화면의 정식 주소·설명문은 남기지 않는다
    await act(() => router.navigate('/search?q=기생충'))
    await waitFor(() => expect(hasNoIndex()).toBe(true))
    expect(getCanonicals()).toEqual([])
    expect(getDescriptions()).toEqual([DEFAULT_DESCRIPTION])

    // 3. 다시 공개 화면으로 가면 검색 제외 표시가 사라진다
    await act(() => router.navigate('/about'))
    await waitFor(() => expect(getCanonicals()).toEqual([`${SITE_ORIGIN}/about`]))
    expect(hasNoIndex()).toBe(false)

    // 4. 없는 주소
    await act(() => router.navigate('/no-such-page'))
    await waitFor(() => expect(hasNoIndex()).toBe(true))
    expect(getCanonicals()).toEqual([])
  })

  it.each([
    { status: 200, isExcluded: false, name: '있는 작품은 자기 주소를 정식 주소로 쓴다' },
    { status: 404, isExcluded: true, name: '없는 작품은 검색에서 뺀다' },
    { status: 500, isExcluded: false, name: '일시적인 서버 오류로는 검색에서 빼지 않는다' },
  ])('작품 상세: $name', async ({ status, isExcluded }) => {
    if (status !== 200) {
      server.use(
        mswHttp.get('/api/public/titles/:mediaType/:tmdbId', () =>
          HttpResponse.json(
            { type: 'about:blank', title: 'Error', status, errorCode: 'TEST' },
            { status, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      )
    }
    const { findByRole } = render(
      <Providers>
        <RouterProvider
          router={createMemoryRouter(
            [{ path: '/titles/:mediaType/:tmdbId', element: <TitleDetailPage /> }],
            { initialEntries: ['/titles/tv/93405'] },
          )}
        />
      </Providers>,
    )
    if (status === 200) {
      await waitFor(() => expect(getCanonicals()).toEqual([`${SITE_ORIGIN}/titles/tv/93405`]))
      expect(getDescriptions()).toEqual([expect.stringContaining('– 국내 OTT 7곳 중')])
    } else {
      await findByRole('alert', {}, { timeout: 10_000 })
      expect(getCanonicals()).toEqual([])
    }
    expect(hasNoIndex()).toBe(isExcluded)
  })
})

describe('index.html', () => {
  // 주석에는 canonical이라는 말이 있으므로 주석을 뺀 태그만 본다
  const markup = indexHtml.replace(/<!--[\s\S]*?-->/g, '')

  it('모든 화면이 함께 쓰는 파일이라 정식 주소와 검색 제외 표시를 두지 않는다', () => {
    expect(markup).not.toMatch(/rel="canonical"/)
    expect(markup).not.toMatch(/name="robots"/)
  })

  it('설명문은 코드의 기본 설명문과 같다', () => {
    const content = /<meta\s+name="description"\s+content="([^"]*)"/.exec(markup)?.[1]
    expect(content).toBe(DEFAULT_DESCRIPTION)
  })
})
