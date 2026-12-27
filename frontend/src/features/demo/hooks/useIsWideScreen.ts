import { useSyncExternalStore } from 'react'

// Tailwind lg(1024px)와 같다. 이보다 좁으면 강조한 부분 옆에 말풍선(320px)을 놓을 자리가 거의 없다
const WIDE_QUERY = '(min-width: 64rem)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(WIDE_QUERY)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/**
 * 말풍선을 강조한 부분 옆에 띄울 만큼 넓은 화면인지. 좁으면 아래 이동 버튼 위에 붙인다.
 * CSS로 두 벌을 숨겼다 보이지 않는 이유: 말풍선은 낭독기가 바뀐 글을 읽는 자리라 화면에 하나만 있어야 한다.
 */
export function useIsWideScreen(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(WIDE_QUERY).matches ?? false)
}
