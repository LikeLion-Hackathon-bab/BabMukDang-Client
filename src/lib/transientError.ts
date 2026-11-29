import { isAxiosError } from 'axios'

// 서버가 잠깐 응답하지 못한 오류인지. 배포로 서버가 바뀌는 몇 초 동안 앞단이 502를 돌려준다
// (운영 2026-11-30 06:08:21~23 KST, 홈 좋아요 5건). 응답 자체가 없는 연결 오류도 같다.
// 4xx 는 다시 보내도 같은 결과라 넣지 않는다.
export function isTransientServerError(error: unknown): boolean {
    if (!isAxiosError(error)) return false
    const status = error.response?.status
    // 응답이 없으면 연결 오류일 때만. 세션 종료(ERR_SESSION_ENDED)·취소 같은 앱 쪽 오류는 다시 보내지 않는다.
    if (status === undefined)
        return (
            error.code === 'ERR_NETWORK' ||
            error.code === 'ECONNABORTED' ||
            error.code === 'ETIMEDOUT'
        )
    return status === 502 || status === 503 || status === 504
}

// 같은 요청을 여러 번 보내도 결과가 같은 요청(PUT·DELETE)만 이 규칙으로 다시 보낸다.
// 1초, 2초 쉬고 최대 두 번. 배포 교체 창(약 3초)을 넘기고, 사용자는 그동안 버튼이 눌린 채 기다린다.
export const IDEMPOTENT_RETRY = {
    retry: (failureCount: number, error: unknown) =>
        failureCount < 2 && isTransientServerError(error),
    retryDelay: (attempt: number) => 1000 * 2 ** attempt
}
