import { describe, expect, it } from 'vitest'
import {
    canCompress,
    fitWithin,
    isCompressible,
    isHeicLike
} from './compressImage'

describe('fitWithin', () => {
    it('가로 사진은 가로를 1600으로 맞추고 비율을 지킨다', () => {
        expect(fitWithin({ width: 4032, height: 3024 })).toEqual({
            width: 1600,
            height: 1200
        })
    })
    it('세로 사진은 세로를 맞춘다', () => {
        expect(fitWithin({ width: 3024, height: 4032 })).toEqual({
            width: 1200,
            height: 1600
        })
    })
    it('작은 사진은 키우지 않는다', () => {
        expect(fitWithin({ width: 800, height: 600 })).toEqual({
            width: 800,
            height: 600
        })
    })
    it('아주 긴 사진도 1px 아래로 내려가지 않는다', () => {
        expect(fitWithin({ width: 100000, height: 10 }, 800)).toEqual({
            width: 800,
            height: 1
        })
    })
})

describe('isCompressible', () => {
    it('GIF는 움직임이 사라지므로 건드리지 않는다', () => {
        expect(isCompressible('image/gif')).toBe(false)
    })
    it('휴대폰 사진 형식은 줄인다', () => {
        for (const t of ['image/jpeg', 'image/png', 'image/webp', 'image/HEIC'])
            expect(isCompressible(t)).toBe(true)
    })
})

describe('canCompress', () => {
    it('type 이 비어 있으면 확장자로 본다', () => {
        expect(canCompress({ type: '', name: 'IMG_0001.JPG' })).toBe(true)
        expect(canCompress({ type: '', name: 'clip.gif' })).toBe(false)
        expect(canCompress({ type: '', name: 'noext' })).toBe(false)
    })
})

describe('isHeicLike', () => {
    it('HEIC·HEIF는 type이나 확장자로 알아본다', () => {
        expect(isHeicLike({ type: 'image/heif', name: 'a.heic' })).toBe(true)
        expect(isHeicLike({ type: 'image/HEIC', name: 'a' })).toBe(true)
        expect(isHeicLike({ type: '', name: 'IMG_0001.HEIC' })).toBe(true)
    })
    it('JPEG·PNG는 아니다', () => {
        expect(isHeicLike({ type: 'image/jpeg', name: 'a.jpg' })).toBe(false)
        expect(isHeicLike({ type: '', name: 'a.png' })).toBe(false)
    })
})
