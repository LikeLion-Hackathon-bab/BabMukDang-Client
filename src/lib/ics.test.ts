import { describe, expect, it } from 'vitest'

import { buildIcs, escapeIcsText, foldIcsLine, formatIcsUtc } from './ics'

const bytes = (s: string) => new TextEncoder().encode(s).length

describe('escapeIcsText', () => {
    it('탭은 두고 다른 제어 문자는 지운다', () => {
        expect(escapeIcsText('밥\u0000약\u0007\t점심\u001b\u007f')).toBe(
            '밥약\t점심'
        )
    })

    it('역슬래시·세미콜론·쉼표·줄바꿈을 이스케이프한다', () => {
        expect(escapeIcsText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf')
    })
})

describe('foldIcsLine', () => {
    it('75바이트 이하면 그대로 둔다', () => {
        const line = 'S'.repeat(75)
        expect(foldIcsLine(line)).toBe(line)
    })

    it('한글을 반으로 자르지 않고 줄마다 75바이트를 넘지 않게 접는다', () => {
        const line = `SUMMARY:${'밥약'.repeat(40)}`
        const folded = foldIcsLine(line)
        const parts = folded.split('\r\n')
        expect(parts.length).toBeGreaterThan(1)
        for (const p of parts) expect(bytes(p)).toBeLessThanOrEqual(75)
        for (const p of parts.slice(1)) expect(p.startsWith(' ')).toBe(true)
        // 다시 펴면 원래 줄
        expect(folded.replace(/\r\n /g, '')).toBe(line)
    })
})

describe('formatIcsUtc', () => {
    it('UTC 기본형으로 적는다', () => {
        expect(formatIcsUtc(new Date(Date.UTC(2026, 11, 13, 3, 5, 0)))).toBe(
            '20261213T030500Z'
        )
    })
})

describe('buildIcs', () => {
    const ics = buildIcs(
        {
            uid: 'meeting-announcement-12@babmukdang',
            start: new Date(Date.UTC(2026, 11, 13, 3, 0)),
            end: new Date(Date.UTC(2026, 11, 13, 4, 30)),
            summary: '밥약: 김밥, 떡볶이',
            location: '분식집; 강남역',
            url: 'https://example.com/meeting?type=ANNOUNCEMENT&id=12',
            alarmMinutesBefore: 60
        },
        new Date(Date.UTC(2026, 11, 12, 0, 0))
    )

    it('CRLF 로 끝나는 VCALENDAR 한 개, VEVENT 한 개', () => {
        expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
        expect(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true)
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
        expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/)
    })

    it('시각·이스케이프·알림', () => {
        const flat = ics.replace(/\r\n /g, '')
        expect(flat).toContain('DTSTART:20261213T030000Z')
        expect(flat).toContain('DTEND:20261213T043000Z')
        expect(flat).toContain('DTSTAMP:20261212T000000Z')
        expect(flat).toContain('SUMMARY:밥약: 김밥\\, 떡볶이')
        expect(flat).toContain('LOCATION:분식집\\; 강남역')
        expect(flat).toContain(
            'URL:https://example.com/meeting?type=ANNOUNCEMENT&id=12'
        )
        expect(flat).toContain('BEGIN:VALARM\r\nACTION:DISPLAY')
        expect(flat).toContain('TRIGGER:-PT60M')
    })
})
