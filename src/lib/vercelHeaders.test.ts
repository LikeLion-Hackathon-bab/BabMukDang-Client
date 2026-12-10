import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// 운영 응답 헤더(vercel.json). 값을 실수로 지우거나 바꾸지 않게 묶어 둔다(C-SP4).
type Header = { key: string; value: string }
const config = JSON.parse(
    readFileSync(path.resolve(__dirname, '../../vercel.json'), 'utf8')
) as { headers: { source: string; headers: Header[] }[] }
const all = config.headers.find(h => h.source === '/(.*)')?.headers ?? []
const header = (key: string) => all.find(h => h.key === key)?.value

const directives = (policy: string | undefined) =>
    new Map(
        (policy ?? '')
            .split(';')
            .map(d => d.trim())
            .filter(Boolean)
            .map(d => {
                const [name, ...values] = d.split(/\s+/)
                return [name, values.join(' ')] as const
            })
    )

describe('vercel.json 보안 헤더', () => {
    it('제3자 SDK 와 상관없는 CSP 지시어 4개는 enforce 한다', () => {
        const csp = directives(header('Content-Security-Policy'))
        expect(Object.fromEntries(csp)).toEqual({
            'frame-ancestors': "'none'",
            'object-src': "'none'",
            'base-uri': "'self'",
            'form-action': "'self'"
        })
    })

    it('나머지 CSP 는 아직 Report-Only 다', () => {
        const ro = directives(header('Content-Security-Policy-Report-Only'))
        expect(ro.get('default-src')).toBe("'self'")
        expect(ro.get('script-src')).toContain("'self'")
    })

    it('COOP 는 same-origin', () => {
        expect(header('Cross-Origin-Opener-Policy')).toBe('same-origin')
    })

    it('카메라 권한은 끈다(사진 찍기는 <input capture> 라 해당 없음), 위치는 앱만', () => {
        const pp = new Map(
            (header('Permissions-Policy') ?? '')
                .split(',')
                .map(p => p.trim().split('=') as [string, string])
        )
        expect(pp.get('camera')).toBe('()')
        expect(pp.get('microphone')).toBe('()')
        expect(pp.get('geolocation')).toBe('(self)')
    })
})
