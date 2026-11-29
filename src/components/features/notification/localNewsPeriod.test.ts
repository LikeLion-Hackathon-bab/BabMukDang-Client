import { describe, expect, it } from 'vitest'

import { localNewsStatus } from './localNewsPeriod'

const at = (s: string) => new Date(s)

describe('localNewsStatus', () => {
    it('끝나는 날(한국 시각)까지는 진행중', () => {
        expect(
            localNewsStatus('~2025.8.31까지', at('2025-08-31T23:30:00+09:00'))
        ).toBe('진행중')
    })
    it('끝나는 날이 지나면 종료', () => {
        expect(
            localNewsStatus('~2025.8.31까지', at('2025-09-01T00:00:01+09:00'))
        ).toBe('종료')
    })
    it('기간이 둘이면 ~ 뒤 날짜 기준', () => {
        expect(
            localNewsStatus(
                '2025-08-01 ~ 2025-08-10',
                at('2025-08-05T12:00:00+09:00')
            )
        ).toBe('진행중')
        expect(
            localNewsStatus(
                '2025-08-01 ~ 2025-08-10',
                at('2025-08-11T12:00:00+09:00')
            )
        ).toBe('종료')
    })
    it('시작만 있거나 끝 날짜에 연도가 없으면 상태를 붙이지 않음', () => {
        expect(
            localNewsStatus('2025.9.1부터', at('2025-09-05T12:00:00+09:00'))
        ).toBeNull()
        expect(
            localNewsStatus(
                '2025.08.01 ~ 08.31',
                at('2025-08-05T12:00:00+09:00')
            )
        ).toBeNull()
    })
    it('달력에 없는 날짜는 무시', () => {
        expect(
            localNewsStatus('~2025.2.30까지', at('2025-03-05T12:00:00+09:00'))
        ).toBeNull()
        expect(localNewsStatus('~2025.13.1까지')).toBeNull()
    })
    it('날짜가 없거나 비면 상태를 붙이지 않음', () => {
        expect(
            localNewsStatus('매주 금요일', at('2025-08-05T12:00:00+09:00'))
        ).toBeNull()
        expect(localNewsStatus(null)).toBeNull()
        expect(localNewsStatus('')).toBeNull()
    })
})
