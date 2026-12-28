import { describe, expect, it } from 'vitest'
import { ownerWebUrl } from './ownerWeb'

describe('ownerWebUrl', () => {
    it('https 주소만 쓴다', () => {
        expect(ownerWebUrl('https://owner.example.app')).toBe(
            'https://owner.example.app/'
        )
        expect(ownerWebUrl(' https://owner.example.app/ ')).toBe(
            'https://owner.example.app/'
        )
    })
    it('비었거나 https 가 아니면 링크를 숨긴다', () => {
        expect(ownerWebUrl(undefined)).toBeNull()
        expect(ownerWebUrl('')).toBeNull()
        expect(ownerWebUrl('http://owner.example.app')).toBeNull()
        expect(ownerWebUrl('javascript:alert(1)')).toBeNull()
        expect(ownerWebUrl('not a url')).toBeNull()
    })
})
