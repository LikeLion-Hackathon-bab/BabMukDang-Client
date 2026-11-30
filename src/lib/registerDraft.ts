// 가입 입력 초안. 새로고침해도 이름·좋아하는 메뉴를 다시 채운다.
// - sessionStorage 에만 둔다. 탭을 닫으면 사라지고, 다른 탭·다른 사람이 같은 기기에서 열어도 보이지 않는다.
// - 알레르기·못 먹는 음식은 건강 정보라 넣지 않는다. 사진도 넣지 않는다(새로고침하면 다시 고른다).
// - 회원 id 로 주인을 적어 두고, 주인이 다르거나 하루가 지나면 버린다.

export const REGISTER_DRAFT_KEY = 'register-draft'
export const REGISTER_DRAFT_TTL_MS = 24 * 60 * 60 * 1000
const VERSION = 1

export interface RegisterDraft {
    /** 이름 칸에 쓰고 있던 글자(다음을 누르기 전) */
    nameInput: string
    /** 첫 화면에서 다음을 눌러 정한 이름. 빈 값이면 첫 화면을 마치지 않은 것 */
    userName: string
    likedCodes: string[]
    customLikedLabels: string[]
    /** 사진을 골랐었는지. 사진은 저장하지 않아서 복원 뒤 다시 고르라고 알린다 */
    hadPhoto: boolean
}

interface Stored extends RegisterDraft {
    v: number
    owner: string
    savedAt: number
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function storage(): StorageLike | null {
    try {
        return typeof window === 'undefined' ? null : window.sessionStorage
    } catch {
        return null // 사생활 보호 모드 등에서 막힘
    }
}

const strings = (v: unknown, max: number): string[] =>
    Array.isArray(v)
        ? v.filter((x): x is string => typeof x === 'string').slice(0, max)
        : []

const text = (v: unknown, max: number) =>
    typeof v === 'string' ? v.slice(0, max) : ''

export function isEmptyDraft(d: RegisterDraft) {
    return (
        !d.nameInput &&
        !d.userName &&
        d.likedCodes.length === 0 &&
        d.customLikedLabels.length === 0 &&
        !d.hadPhoto
    )
}

export function saveRegisterDraft(
    owner: string | null,
    draft: RegisterDraft,
    now = Date.now(),
    store: StorageLike | null = storage()
) {
    if (!store) return
    try {
        // 토큰을 아직 받기 전(로그인 직후 잠깐)이면 지우지도 쓰지도 않는다. 토큰이 오면 다시 저장한다
        if (!owner) return
        if (isEmptyDraft(draft)) {
            store.removeItem(REGISTER_DRAFT_KEY)
            return
        }
        // 넣을 칸만 골라 담는다. 화면 상태(알레르기·사진)가 섞여 와도 저장되지 않는다
        const value: Stored = {
            v: VERSION,
            owner,
            savedAt: now,
            nameInput: draft.nameInput,
            userName: draft.userName,
            likedCodes: draft.likedCodes,
            customLikedLabels: draft.customLikedLabels,
            hadPhoto: draft.hadPhoto
        }
        store.setItem(REGISTER_DRAFT_KEY, JSON.stringify(value))
    } catch {
        // 저장 공간이 꽉 찼거나 막혀 있으면 초안 없이 계속한다
    }
}

/** 이 회원의 초안. 없거나, 주인이 다르거나, 오래됐거나, 모양이 틀리면 지우고 null. 주인을 모르면 그냥 null. */
export function loadRegisterDraft(
    owner: string | null,
    now = Date.now(),
    store: StorageLike | null = storage()
): RegisterDraft | null {
    // 주인을 아직 모르면 지우지 않고 기다린다(토큰이 늦게 올 수 있다)
    if (!store || !owner) return null
    let raw: string | null
    try {
        raw = store.getItem(REGISTER_DRAFT_KEY)
    } catch {
        return null
    }
    if (!raw) return null
    let parsed: Partial<Stored> | null = null
    try {
        parsed = JSON.parse(raw)
    } catch {
        parsed = null
    }
    const ok =
        !!parsed &&
        parsed.v === VERSION &&
        parsed.owner === owner &&
        typeof parsed.savedAt === 'number' &&
        now - parsed.savedAt >= 0 &&
        now - parsed.savedAt < REGISTER_DRAFT_TTL_MS
    if (!ok || !parsed) {
        clearRegisterDraft(store)
        return null
    }
    return {
        nameInput: text(parsed.nameInput, 6),
        userName: text(parsed.userName, 6),
        likedCodes: strings(parsed.likedCodes, 50),
        customLikedLabels: strings(parsed.customLikedLabels, 20),
        hadPhoto: parsed.hadPhoto === true
    }
}

/** access 토큰의 회원 id(sub). 초안 주인을 가릴 때만 쓴다(검증하지 않음). */
export function draftOwnerOf(token: string | null | undefined): string | null {
    const part = token?.split('.')[1]
    if (!part) return null
    try {
        const b64 = part.replace(/-/g, '+').replace(/_/g, '/')
        const sub = JSON.parse(
            atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
        )?.sub
        return sub === undefined || sub === null ? null : String(sub)
    } catch {
        return null
    }
}

/** 다른 회원 토큰으로 바뀌었으면 초안을 지운다. 가입 화면을 연 적 없는 탭에서도 동작하도록 인증 store 가 부른다. */
export function forgetDraftOnOwnerChange(
    prevToken: string | null | undefined,
    nextToken: string | null | undefined
) {
    const before = draftOwnerOf(prevToken)
    const after = draftOwnerOf(nextToken)
    if (before !== null && after !== null && before !== after)
        clearRegisterDraft()
}

export function clearRegisterDraft(store: StorageLike | null = storage()) {
    try {
        store?.removeItem(REGISTER_DRAFT_KEY)
    } catch {
        // 무시
    }
}
