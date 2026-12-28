/** 데모 화면의 주소인지 본다. 끝 슬래시는 같은 화면이고, /demolition처럼 앞부분만 같은 주소는 아니다. */
export function isDemoPath(pathname: string): boolean {
  return /^\/demo\/?$/i.test(pathname)
}

/**
 * 예전에 제출 문서로 전달한 데모 로그인 링크(/login?demo=1)인지 본다. 아이디·비밀번호 없이 보는 /demo로 바뀌어,
 * 이 링크로 들어온 사람을 그쪽으로 보내는 데 쓴다(main.tsx).
 */
export function isOldDemoLoginLink({ pathname, search }: Pick<Location, 'pathname' | 'search'>) {
  return /^\/login\/?$/i.test(pathname) && new URLSearchParams(search).get('demo') === '1'
}
