import { useEffect } from 'react'

/** 운영 도메인. canonical은 상대 경로가 아니라 전체 주소로 적는다. 도메인이 바뀌면 sitemap.xml·robots.txt·index.html과 함께 고친다 */
export const SITE_ORIGIN = 'https://ottnavi.shop'

/** 기본 설명문. index.html의 description과 같은 값이다(JS를 실행하지 않는 크롤러가 보는 값과 어긋나지 않게 테스트로 비교한다) */
export const DEFAULT_DESCRIPTION =
  '찜한 작품과 월 예산·월 시청 시간으로 국내 OTT 7곳 중 어느 달에 어디를 구독할지 3개월 플랜을 계산합니다. 제공 여부는 TMDB(JustWatch) 기준으로 확인된 범위입니다.'

interface PageSeoProps {
  path: string // 이 화면의 정식 경로. "/"로 시작하고 끝 슬래시와 ?뒤 값은 넣지 않는다(홈만 "/")
  description?: string // 검색 결과에 보일 수 있는 화면 설명. 생략하면 기본 설명문
}

/**
 * 공개 화면의 정식 주소(canonical)와 설명문(description)을 문서에 넣는다. 화면에는 아무것도 그리지 않는다.
 *
 * 왜 필요한가: 이 앱은 어느 주소로 들어와도 같은 index.html을 받는다. 그래서 검색 엔진이 여러 화면을 같은 페이지로 보고
 * "사용자가 선택한 표준이 없는 중복 페이지"로 뺄 수 있다(2026-12-28 Search Console 보고서). 화면마다 정식 주소와 설명을 알려 준다.
 *
 * - canonical: index.html에 없는 태그라 React의 <link>로 그린다. React가 head에 넣고, 화면을 떠나면 지운다(React 19 문서).
 *   현재 주소가 아니라 path를 받는 이유: /ranking/, /ranking?sort=... 로 들어와도 정식 주소는 /ranking 하나여야 한다.
 * - description: index.html에 이미 있어 React의 <meta>로 그리면 두 개가 된다. 있는 태그의 내용만 바꾼다(PageTitle과 같은 이유).
 */
export function PageSeo({ path, description = DEFAULT_DESCRIPTION }: PageSeoProps) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (!meta) return
    meta.content = description
    // PageSeo가 없는 화면(로그인 등)으로 옮기면 이전 화면의 설명이 남으므로 기본값으로 되돌린다
    return () => {
      meta.content = DEFAULT_DESCRIPTION
    }
  }, [description])

  return <link rel="canonical" href={`${SITE_ORIGIN}${path}`} />
}

/**
 * 검색 결과에 넣지 말라고 알린다(404, 검색 결과 화면 등). 화면을 떠나면 React가 태그를 지운다.
 *
 * robots.txt로 막지 않는 이유: 막으면 크롤러가 화면을 열지 못해 이 표시도 읽지 못한다.
 * canonical과 함께 쓰지 않는다(정식 주소로 올려 달라는 말과 빼 달라는 말이 부딪친다).
 */
export function NoIndex() {
  return <meta name="robots" content="noindex" />
}
