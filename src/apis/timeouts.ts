import type { AxiosError } from 'axios'

/**
 * 요청 시간 제한(FL-01). 망이 끊기지 않고 멈추면(지하철·엘리베이터) 응답이 영영 오지 않아
 * 화면이 '불러오는 중…'에 묶였다. 정해진 시간이 지나면 실패로 바꿔 각 화면의 다시 시도 안내가 뜨게 한다.
 * 업로드·내려받기처럼 오래 걸리는 요청은 요청마다 `timeout` 을 따로 준다(LONG).
 */
export const REQUEST_TIMEOUT_MS = {
    read: 10_000,
    write: 15_000,
    refresh: 8_000,
    long: 60_000
} as const

/** 요청이 시간 제한에 걸려 끝났으면 true */
export function isTimeoutError(error: unknown): boolean {
    const code = (error as AxiosError | undefined)?.code
    return code === 'ECONNABORTED' || code === 'ETIMEDOUT'
}
