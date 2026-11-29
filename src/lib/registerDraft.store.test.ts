// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { REGISTER_DRAFT_KEY } from './registerDraft'

// 가입 입력 store 의 복원·지우기 흐름(새로고침 = 모듈을 다시 불러옴)
const b64 = (o: object) =>
    btoa(JSON.stringify(o))
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
const jwt = (sub: string) =>
    `${b64({ alg: 'HS256' })}.${b64({ sub, exp: 4e9 })}.sig`

async function load() {
    const { useAuthStore } = await import('@/store/authStore')
    const { useRegisterStore } = await import('@/store/registerStore')
    return { auth: useAuthStore, reg: useRegisterStore }
}
async function reload() {
    vi.resetModules()
    return load()
}
const raw = () => sessionStorage.getItem(REGISTER_DRAFT_KEY)

describe('가입 입력 store 초안', () => {
    beforeEach(() => {
        sessionStorage.clear()
        localStorage.clear()
        vi.resetModules()
    })

    it('쓴 이름·고른 메뉴는 새로고침 뒤 돌아오고 알레르기는 돌아오지 않는다', async () => {
        let { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민')
        reg.getState().setProfileDraft({
            userName: '김민준',
            file: null,
            previewUrl: null
        })
        reg.getState().setLikes(['90010001'], [])
        reg.getState().setCantEat(['90020004'], ['땅콩'])
        expect(raw()).not.toContain('90020004')
        ;({ auth, reg } = await reload())
        const s = reg.getState()
        expect([s.nameInput, s.userName, s.likedCodes]).toEqual([
            '김민준',
            '김민준',
            ['90010001']
        ])
        expect(s.cantEatCodes).toEqual([])
        expect(s.customCantEatLabels).toEqual([])
    })

    it('사진을 고른 뒤 새로고침하면 다시 고르라는 표시, 다음을 누르면 표시가 끝난다', async () => {
        let { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민준')
        reg.getState().setPhoto(
            new File(['x'], 'me.png', { type: 'image/png' })
        )
        ;({ auth, reg } = await reload())
        expect(reg.getState().photoLost).toBe(true)
        expect(reg.getState().file).toBeNull()
        reg.getState().setProfileDraft({
            userName: '김민준',
            file: null,
            previewUrl: null
        })
        expect(reg.getState().photoLost).toBe(false)
        ;({ reg } = await reload())
        expect(reg.getState().photoLost).toBe(false)
    })

    it('로그아웃하면 메모리와 초안을 모두 지운다', async () => {
        const { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민준')
        auth.getState().logout()
        expect(raw()).toBeNull()
        expect(reg.getState().nameInput).toBe('')
    })

    it('다른 계정으로 바뀌면 이전 계정 입력이 보이지 않는다', async () => {
        const { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민준')
        auth.getState().switchAccount(jwt('8'))
        expect(reg.getState().nameInput).toBe('')
        expect(raw()).toBeNull()
    })

    it('같은 회원 토큰 갱신은 초안을 그대로 둔다', async () => {
        const { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민준')
        auth.getState().setTokens({ accessToken: jwt('7') + 'x' })
        expect(reg.getState().nameInput).toBe('김민준')
        expect(raw()).toContain('김민준')
    })

    it('토큰이 오기 전에 쓴 이름은 토큰이 오면 그 회원 초안으로 저장된다', async () => {
        const { auth, reg } = await load()
        reg.getState().setNameInput('김민준')
        expect(raw()).toBeNull()
        auth.getState().setTokens({ accessToken: jwt('7') })
        expect(JSON.parse(raw()!).owner).toBe('7')
    })

    it('가입을 마친 뒤 바꾼 값은 초안으로 남지 않는다', async () => {
        const { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민준')
        reg.getState().complete()
        expect(raw()).toBeNull()
        reg.getState().setLikes(['90010001'], [])
        expect(raw()).toBeNull()
    })
    it('가입 화면을 열지 않은 탭에서 다른 회원으로 로그인해도 이전 초안이 지워진다', async () => {
        const { useAuthStore } = await import('@/store/authStore')
        useAuthStore.getState().setTokens({ accessToken: jwt('2') })
        sessionStorage.setItem(
            REGISTER_DRAFT_KEY,
            JSON.stringify({
                v: 1,
                owner: '2',
                savedAt: Date.now(),
                nameInput: '이전'
            })
        )
        useAuthStore.getState().setTokens({ accessToken: jwt('2') })
        expect(raw()).not.toBeNull()
        useAuthStore.getState().setTokens({ accessToken: jwt('3') })
        expect(raw()).toBeNull()
    })

    it('사진 없이 계속을 누르면 새로고침 뒤에도 사진 안내가 나오지 않는다', async () => {
        let { auth, reg } = await load()
        auth.getState().setTokens({ accessToken: jwt('7') })
        reg.getState().setNameInput('김민준')
        reg.getState().setPhoto(
            new File(['x'], 'me.png', { type: 'image/png' })
        )
        ;({ auth, reg } = await reload())
        expect(reg.getState().photoLost).toBe(true)
        reg.getState().dismissPhotoLost()
        ;({ auth, reg } = await reload())
        expect(reg.getState().photoLost).toBe(false)
        expect(reg.getState().nameInput).toBe('김민준')
    })
})
