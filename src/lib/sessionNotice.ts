import { isAxiosError } from 'axios'

// 운영 정책으로 정지된 계정(Spring 403 MEMBER_SUSPENDED). 모든 API 와 갱신이 403 이라 화면마다 실패만 보였다(A-API-1)
export const MEMBER_SUSPENDED_NOTICE =
    '운영 정책에 따라 이용이 제한된 계정이에요.'

// 새로고침 뒤 로그인 복원(refresh)이 실패한 이유를 로그인 화면에 알린다(CE-34).
// 로그인이 정말 풀린 경우(400·401·403)나 처음 온 사람은 따로 알리지 않는다.
export function sessionRestoreNotice(error: unknown): string | undefined {
    if (!isAxiosError(error)) return undefined
    // 이미 로그아웃 처리된 세션(client.ts sessionEndedError)도 응답이 없지만 연결 문제가 아니다.
    if (error.code === 'ERR_SESSION_ENDED') return undefined
    const status = error.response?.status
    // 정지 계정은 갱신도 403 이다. client.ts 가 고른 안내를 Layout 이 지우지 않게 같은 문구를 돌려준다
    if (
        status === 403 &&
        (error.response?.data as { code?: string } | undefined)?.code ===
            'MEMBER_SUSPENDED'
    )
        return MEMBER_SUSPENDED_NOTICE
    if (status === undefined)
        return '인터넷 연결이 불안정해요. 연결을 확인한 뒤 새로고침해 주세요.'
    if (status >= 500)
        return '지금 서버에 연결할 수 없어요. 잠시 후 새로고침해 주세요.'
    return undefined
}
