import { describe, expect, it } from 'vitest'
import {
    REGISTER_DRAFT_KEY,
    REGISTER_DRAFT_TTL_MS,
    loadRegisterDraft,
    saveRegisterDraft,
    type RegisterDraft
} from './registerDraft'

function memory() {
    const m = new Map<string, string>()
    return {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => void m.set(k, v),
        removeItem: (k: string) => void m.delete(k),
        raw: m
    }
}

const draft: RegisterDraft = {
    nameInput: '김민',
    userName: '김민준',
    likedCodes: ['KOREAN', 'JAPANESE'],
    customLikedLabels: [],
    hadPhoto: true
}

describe('가입 초안', () => {
    it('같은 회원이면 새로고침 뒤 그대로 돌려준다', () => {
        const s = memory()
        saveRegisterDraft('7', draft, 1000, s)
        expect(loadRegisterDraft('7', 2000, s)).toEqual(draft)
    })

    it('알레르기·못 먹는 음식·사진 파일은 저장하지 않는다', () => {
        const s = memory()
        saveRegisterDraft(
            '7',
            {
                ...draft,
                // 화면 상태가 섞여 들어와도 저장 모양에는 없다
                ...({ cantEatCodes: ['PEANUT'], file: 'x' } as object)
            } as RegisterDraft,
            1000,
            s
        )
        const raw = s.raw.get(REGISTER_DRAFT_KEY)!
        expect(raw).not.toContain('PEANUT')
        expect(Object.keys(JSON.parse(raw)).sort()).toEqual(
            [
                'customLikedLabels',
                'hadPhoto',
                'likedCodes',
                'nameInput',
                'owner',
                'savedAt',
                'userName',
                'v'
            ].sort()
        )
    })

    it('다른 회원이면 버리고 지운다', () => {
        const s = memory()
        saveRegisterDraft('7', draft, 1000, s)
        expect(loadRegisterDraft('8', 2000, s)).toBeNull()
        expect(s.raw.has(REGISTER_DRAFT_KEY)).toBe(false)
    })

    it('하루가 지나면 버린다', () => {
        const s = memory()
        saveRegisterDraft('7', draft, 1000, s)
        expect(
            loadRegisterDraft('7', 1000 + REGISTER_DRAFT_TTL_MS, s)
        ).toBeNull()
    })

    it('로그인 전이거나 빈 초안이면 남기지 않는다', () => {
        const s = memory()
        saveRegisterDraft(null, draft, 1000, s)
        expect(s.raw.size).toBe(0)
        saveRegisterDraft('7', draft, 1000, s)
        saveRegisterDraft(
            '7',
            {
                nameInput: '',
                userName: '',
                likedCodes: [],
                customLikedLabels: [],
                hadPhoto: false
            },
            1000,
            s
        )
        expect(s.raw.size).toBe(0)
    })

    it('모양이 틀린 값은 버리고, 긴 값은 자른다', () => {
        const s = memory()
        s.setItem(REGISTER_DRAFT_KEY, '{not json')
        expect(loadRegisterDraft('7', 0, s)).toBeNull()
        s.setItem(
            REGISTER_DRAFT_KEY,
            JSON.stringify({
                v: 1,
                owner: '7',
                savedAt: 0,
                nameInput: '아주아주긴이름입니다',
                userName: 3,
                likedCodes: ['A', 1, null],
                customLikedLabels: 'x',
                hadPhoto: 'yes'
            })
        )
        expect(loadRegisterDraft('7', 10, s)).toEqual({
            nameInput: '아주아주긴이',
            userName: '',
            likedCodes: ['A'],
            customLikedLabels: [],
            hadPhoto: false
        })
    })

    it('저장소가 막혀 있어도 오류 없이 넘어간다', () => {
        const broken = {
            getItem: () => {
                throw new Error('blocked')
            },
            setItem: () => {
                throw new Error('quota')
            },
            removeItem: () => {
                throw new Error('blocked')
            }
        }
        expect(() => saveRegisterDraft('7', draft, 0, broken)).not.toThrow()
        expect(loadRegisterDraft('7', 0, broken)).toBeNull()
    })
})
