import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { parseServerTime } from '@/lib/serverTime'
import { MeetingTimeSelect } from './MeetingTimeSelect'

function Harness({
    initial,
    onChange
}: {
    initial: string
    onChange: (v: string) => void
}) {
    const [value, setValue] = useState(initial)
    return (
        <>
            <span id="t">시간</span>
            <MeetingTimeSelect
                value={value}
                labelledBy="t"
                onChange={v => {
                    setValue(v)
                    onChange(v)
                }}
            />
        </>
    )
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 한국 시각 2026-11-28 14:07
    vi.setSystemTime(parseServerTime('2026-11-28T14:07:00'))
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
})

describe('공고 시간 오늘/내일 고르기(N-B2·N-B3)', () => {
    it('오늘·내일 버튼에 날짜를 보이고 모집 마감 시각을 알려 준다', () => {
        render(
            <Harness
                initial="2026-11-28T15:30"
                onChange={() => {}}
            />
        )
        const today = screen.getByRole('radio', { name: /오늘/ })
        expect(today.getAttribute('aria-checked')).toBe('true')
        expect(today.textContent).toContain('11월 28일')
        expect(
            screen.getByRole('radio', { name: /내일/ }).textContent
        ).toContain('11월 29일')
        expect(
            screen.getByText('모집은 오후 3:00에 끝나요(만나기 30분 전)')
        ).toBeTruthy()
    })

    it('내일을 누르면 같은 시각의 내일 날짜로 바뀌고, 모집은 2시간 뒤 끝난다', () => {
        const onChange = vi.fn()
        render(
            <Harness
                initial="2026-11-28T15:30"
                onChange={onChange}
            />
        )
        fireEvent.click(screen.getByRole('radio', { name: /내일/ }))
        expect(onChange).toHaveBeenLastCalledWith('2026-11-29T15:30')
        expect(screen.getByText('모집은 오후 4:07에 끝나요')).toBeTruthy()
    })

    it('내일 오전을 골랐다가 오늘로 오면 오늘 고를 수 있는 가장 이른 시각으로', () => {
        const onChange = vi.fn()
        render(
            <Harness
                initial="2026-11-29T09:00"
                onChange={onChange}
            />
        )
        fireEvent.click(screen.getByRole('radio', { name: /오늘/ }))
        expect(onChange).toHaveBeenLastCalledWith('2026-11-28T14:50')
    })

    it('40분이 안 남은 분은 고를 수 없다', () => {
        render(
            <Harness
                initial="2026-11-28T14:50"
                onChange={() => {}}
            />
        )
        const minute = screen.getByRole('combobox', { name: '분' })
        const option = (v: string) =>
            minute.querySelector(`option[value="${v}"]`) as HTMLOptionElement
        expect(option('45').disabled).toBe(true)
        expect(option('50').disabled).toBe(false)
    })
})
