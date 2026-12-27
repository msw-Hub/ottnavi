/** 데모 화면의 주소인지 본다. 끝 슬래시는 같은 화면이고, /demolition처럼 앞부분만 같은 주소는 아니다. */
export function isDemoPath(pathname: string): boolean {
  return /^\/demo\/?$/i.test(pathname)
}
