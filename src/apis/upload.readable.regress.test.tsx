// BUG-G2a-04 회귀: 이름만 .jpg 인 다른 파일이나 깨진 사진은 고르는 순간 막는다.
// 예전에는 HEIC 일 때만 열어 봐서, 깨진 미리보기 그대로 게시되고 홈에 깨진 사진 카드가 생겼다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const decodable = vi.hoisted(() => ({ ok: true, calls: 0 }))
vi.mock('@/lib/compressImage', async orig => ({
    ...(await orig<typeof import('@/lib/compressImage')>()),
    canDecodeImage: async () => {
        decodable.calls += 1
        return decodable.ok
    }
}))
vi.mock('@/store', () => ({ useAuthStore: { getState: () => ({}) } }))
vi.mock('./client', () => ({
    isTokenExpiring: () => false,
    refreshTokens: async () => ({ data: { accessToken: '' } })
}))

import { checkPickedImageReadable, isUploadFileError } from './upload'

const file = (name: string, type: string) => new File(['x'], name, { type })

describe('checkPickedImageReadable', () => {
    beforeEach(() => {
        decodable.ok = true
        decodable.calls = 0
    })

    it('열 수 있는 사진은 통과한다', async () => {
        await expect(
            checkPickedImageReadable(file('a.jpg', 'image/jpeg'))
        ).resolves.toBeUndefined()
        expect(decodable.calls).toBe(1)
    })

    it('열 수 없는 JPG·PNG 도 막고 다른 사진을 고르라고 안내한다', async () => {
        decodable.ok = false
        for (const f of [
            file('memo.jpg', 'image/jpeg'),
            file('broken.png', 'image/png')
        ]) {
            const err = await checkPickedImageReadable(f).catch(e => e)
            expect(isUploadFileError(err)).toBe(true)
            expect(err.message).toBe(
                '사진 파일을 열 수 없어요. 다른 사진을 골라 주세요.'
            )
        }
    })

    it('열 수 없는 HEIC 는 JPG 를 고르라고 안내한다', async () => {
        decodable.ok = false
        const err = await checkPickedImageReadable(
            file('IMG_0001.HEIC', '')
        ).catch(e => e)
        expect(err.message).toBe(
            '이 브라우저에서는 HEIC 사진을 열 수 없어요. JPG 사진을 골라 주세요.'
        )
    })
})
