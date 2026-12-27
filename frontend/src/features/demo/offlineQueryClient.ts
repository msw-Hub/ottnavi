import { QueryClient, type QueryKey } from '@tanstack/react-query'

/**
 * 서버에 요청하지 않는 QueryClient를 만든다. 실제 기능 부품은 데이터 훅으로 값을 읽으므로, 응답을 미리 넣어 둔 이 클라이언트로 감싸
 * 부품을 고치지 않고 예시 데이터를 보여 준다. 앱 전체가 쓰는 클라이언트와 따로라 실제 서비스의 캐시에도 섞이지 않는다.
 *
 * 모든 조회를 enabled: false로 고정한다. 재시도·재요청만 끄면 빠뜨린 데이터의 "첫 요청"은 나가고, 기본값(defaultOptions)으로만 끄면
 * enabled를 직접 정한 훅이 이긴다. 그래서 훅의 옵션이 합쳐진 맨 마지막에 덮는다.
 * 이렇게 두면 빠뜨린 데이터는 요청 대신 "불러오는 중"으로 남아 테스트에서 드러난다. 저장·삭제는 장면이 inert라 눌리지 않는다.
 *
 * 응답은 [쿼리 키, 응답 본문의 data]로 받는다. 훅이 벗기는 CommonResponse 래퍼는 여기서 씌운다.
 */
export function createOfflineQueryClient(entries: [QueryKey, unknown][]): QueryClient {
  const client = new QueryClient()
  // 이 함수의 타입은 조회마다 달라지는 제네릭이라, 옵션 하나만 덮는 여기서는 단순한 객체로 다룬다
  const applyDefaults = client.defaultQueryOptions.bind(client) as (options: object) => object
  client.defaultQueryOptions = ((options: object) => ({
    ...applyDefaults(options),
    enabled: false,
  })) as QueryClient['defaultQueryOptions']

  for (const [key, data] of entries) client.setQueryData(key, { success: true, data })
  return client
}
