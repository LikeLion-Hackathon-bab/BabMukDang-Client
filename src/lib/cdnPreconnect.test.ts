import { describe, expect, it } from 'vitest'
import { cdnOriginFromEnv, cdnPreconnectTags } from './cdnPreconnect'

describe('cdnOriginFromEnv', () => {
    it('경로·끝 빗금을 떼고 출처만 남긴다', () => {
        expect(
            cdnOriginFromEnv({ VITE_CDN_URL: 'https://d1234.cloudfront.net/' })
        ).toBe('https://d1234.cloudfront.net')
        expect(
            cdnOriginFromEnv({ VITE_CDN_URL: ' https://cdn.example.com/menu ' })
        ).toBe('https://cdn.example.com')
    })
    it('비었거나 주소가 아니면 null', () => {
        expect(cdnOriginFromEnv({})).toBeNull()
        expect(cdnOriginFromEnv({ VITE_CDN_URL: '' })).toBeNull()
        expect(cdnOriginFromEnv({ VITE_CDN_URL: '/cdn' })).toBeNull()
        expect(
            cdnOriginFromEnv({ VITE_CDN_URL: 'javascript:alert(1)' })
        ).toBeNull()
    })
})

describe('cdnPreconnectTags', () => {
    it('사진이 쓰는 연결 하나만 만든다(crossorigin 없음)', () => {
        const tags = cdnPreconnectTags({
            VITE_CDN_URL: 'https://d1234.cloudfront.net/menu'
        })
        expect(tags.map(t => t.attrs)).toEqual([
            { rel: 'preconnect', href: 'https://d1234.cloudfront.net' }
        ])
    })
    it('CDN 주소가 없으면 아무것도 넣지 않는다', () => {
        expect(cdnPreconnectTags({})).toEqual([])
    })
})
