import { isAxiosError } from 'axios'

// 새로고침 뒤 로그인 복원(refresh)이 실패한 이유를 로그인 화면에 알린다(CE-34).
// 로그인이 정말 풀린 경우(400·401·403)나 처음 온 사람은 따로 알리지 않는다.
export function sessionRestoreNotice(error: unknown): string | undefined {
    if (!isAxiosError(error)) return undefined
    const status = error.response?.status
    if (status === undefined)
        return '인터넷 연결이 불안정해요. 연결을 확인하고 다시 로그인해 주세요.'
    if (status >= 500)
        return '지금 서버에 연결할 수 없어요. 잠시 후 다시 로그인해 주세요.'
    return undefined
}
