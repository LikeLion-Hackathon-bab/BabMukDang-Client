import type { DefaultOptions } from '@tanstack/react-query'

// 앱 전체 react-query 기본값(App.tsx 의 QueryClient).
export const QUERY_DEFAULTS: DefaultOptions = {
    queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        // 탭을 오갈 때마다 모든 쿼리를 다시 받았다(두 바퀴에 GET 38건, C-SP3). 30초 안에 다시 오면 캐시를 쓴다.
        // 내가 바꾼 것은 invalidateQueries 로, 남이 바꾼 것은 폴링·당겨서 새로고침으로 맞춘다.
        // 들어오자마자 최신이어야 하는 쿼리(앱으로 돌아오면 다시 묻는 것들)는 staleTime: 0 을 따로 둔다.
        staleTime: 30_000
    }
}
