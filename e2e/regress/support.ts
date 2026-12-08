// 회귀 시험 공용: 가짜 API·CDN·소켓 주소를 page.route 로 대신한다(실제 서버·카카오·CDN 호출 없음).
// playwright.regress.config.ts 가 dev 서버를 아래 주소로 띄운다.
import type { BrowserContext, Route } from '@playwright/test'

export const API = 'http://api.regress.test'
export const API_V1 = `${API}/api/v1`

export type Handler = (
    route: Route,
    info: { method: string; path: string; token: string | null }
) => Promise<unknown> | unknown

export const ok = <T>(data: T) => ({ code: 200, message: 'OK', data })

/** 응답을 보내고 true 를 돌려준다(handler 가 처리했다는 표시) */
export async function json(route: Route, body: unknown, status = 200) {
    const origin = route.request().headers().origin || '*'
    await route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
            'access-control-allow-origin': origin,
            'access-control-allow-credentials': 'true'
        },
        body: JSON.stringify(body)
    })
    return true
}

/** KST 기준 n분 뒤 시각(오프셋 없는 문자열, Spring LocalDateTime 형식) */
export function kstAfter(minutes: number) {
    const d = new Date(Date.now() + 9 * 3600_000 + minutes * 60_000)
    return d.toISOString().slice(0, 19)
}

export function announcement(
    postId: number,
    authorId: number,
    name: string,
    opts: { targetCount?: number; participants?: string[] } = {}
) {
    return {
        postId,
        message: `${name}님과 점심 먹어요`,
        meetingAt: kstAfter(24 * 60),
        location: '공릉역 2번 출구',
        targetCount: opts.targetCount ?? 3,
        author: { authorId, name, profileImageUrl: '' },
        createdAt: kstAfter(-10),
        expiredAt: kstAfter(110),
        participants: (opts.participants ?? []).map(n => ({
            name: n,
            profileImageUrl: ''
        }))
    }
}

export const PEOPLE: Record<string, { memberId: number; userName: string }> = {
    'token-1': { memberId: 1, userName: '김민준' },
    'token-2': { memberId: 2, userName: '최서연' },
    'token-3': { memberId: 3, userName: '박지윤' }
}

function profileOf(token: string | null) {
    const p = PEOPLE[token ?? ''] ?? PEOPLE['token-1']
    return {
        memberId: p.memberId,
        userName: p.userName,
        profileImageUrl: null,
        bio: null,
        meetingCount: 0
    }
}

export const TERMS_VERSION = '2026-11-29'
const TERMS_DEF: [string, string, boolean, boolean][] = [
    ['AGE_14', '만 14세 이상이에요', true, true],
    ['SERVICE', '서비스 이용약관', true, true],
    ['PRIVACY', '개인정보 수집·이용 동의', true, true],
    ['ALLERGY', '알레르기 정보 수집·이용 동의', false, true],
    ['MARKETING', '광고성 정보 수신 동의', false, true],
    ['PRIVACY_POLICY', '개인정보 처리방침', false, false]
]
export const TERMS = TERMS_DEF.map(([type, title, required, consent]) => ({
    type,
    title,
    required,
    consent,
    version: TERMS_VERSION,
    content: `${title} 본문`
}))

/** 동의 상태 응답. agreed 가 true 면 모든 항목 동의, 배열이면 그 항목만 동의 */
export function agreementStatus(agreed: boolean | string[]) {
    const items = TERMS.filter(t => t.consent).map(t => {
        const yes =
            agreed === true ||
            (Array.isArray(agreed) && agreed.includes(t.type))
        return {
            type: t.type,
            title: t.title,
            required: t.required,
            currentVersion: TERMS_VERSION,
            agreed: yes,
            agreedVersion: yes ? TERMS_VERSION : null,
            changedAt: yes ? '2026-11-29T21:00:00' : null
        }
    })
    return {
        allRequiredAgreed: items.every(i => !i.required || i.agreed),
        items
    }
}

/**
 * 모든 외부 요청을 막고 API 는 handler → 기본 응답 순서로 답한다.
 * handler 가 json() 결과(true)를 돌려주지 않으면 기본 응답을 쓴다.
 */
export async function mockBackend(context: BrowserContext, handler?: Handler) {
    await context.route(/^https?:\/\/api\.regress\.test\//, async route => {
        const req = route.request()
        const method = req.method()
        if (method === 'OPTIONS')
            return route.fulfill({
                status: 204,
                headers: {
                    'access-control-allow-origin': req.headers().origin || '*',
                    'access-control-allow-credentials': 'true',
                    'access-control-allow-headers':
                        'authorization,content-type',
                    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE'
                }
            })
        const path = new URL(req.url()).pathname
        const auth = req.headers().authorization ?? ''
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
        if (handler) {
            const handled = await handler(route, { method, path, token })
            if (handled === true) return
        }
        if (path === '/api/v1/auth/refresh')
            return json(route, { code: 401, message: 'no cookie' }, 401)
        if (path === '/api/v1/members/me/profile')
            return json(route, ok(profileOf(token)))
        if (path === '/api/v1/members/me/profile/detail')
            return json(
                route,
                ok({
                    ...profileOf(token),
                    likes: [],
                    dislikes: [],
                    allergies: []
                })
            )
        // PEOPLE 에 있는 회원은 가입을 마친 회원으로 답한다. 그 밖의 토큰(token-9 등)은 가입 전 새 회원이다.
        // 가입을 마친 회원은 가입 화면에 들어가면 홈으로 돌아간다(A-03).
        if (path === '/api/v1/preferences/me/meta')
            return json(
                route,
                token && !PEOPLE[token]
                    ? { onboardedAt: null, lastUpdatedAt: null, revision: 0 }
                    : {
                          onboardedAt: kstAfter(-60 * 24),
                          lastUpdatedAt: kstAfter(-60 * 24),
                          revision: 1
                      }
            )
        // 약관에 모두 동의한 회원으로 답한다. 미동의 시험은 handler 에서 바꾼다.
        if (path === '/api/v1/members/me/agreements')
            return json(route, ok(agreementStatus(true)))
        if (path === '/api/v1/terms') return json(route, ok(TERMS))
        if (path === '/api/v1/preferences/me')
            return json(route, { likes: [], dislikes: [], allergies: [] })
        // 내 밥그릇 화면이 읽는 챌린지 현황(빈 배열로 답하면 화면이 깨진다)
        if (path === '/api/v1/challenges/me')
            return json(
                route,
                ok({
                    week: { days: Array(7).fill(false), completed: 0, goal: 7 },
                    month: { count: 0, goal: 20 },
                    weekRewardAvailable: false,
                    monthRewardAvailable: false
                })
            )
        if (path === '/api/v1/posts') return json(route, ok([]))
        // 친구 요청(#352) 기본값: 프로필로 들어가는 기존 시험은 친구 사이를 전제한다
        const relation = path.match(/^\/api\/v1\/friends\/relation\/(\d+)$/)
        if (relation && method === 'GET')
            return json(
                route,
                ok({
                    memberId: Number(relation[1]),
                    relation: 'FRIEND',
                    requestId: null
                })
            )
        if (path === '/api/v1/friends/requests/count' && method === 'GET')
            return json(route, ok({ received: 0 }))
        if (
            method === 'GET' &&
            (path === '/api/v1/members/search' ||
                path === '/api/v1/friends/requests' ||
                path === '/api/v1/friends/suggestions')
        )
            return json(route, ok([]))
        // 홈 피드는 감싸지 않은 쪽 단위 응답이다(#195). 빈 배열로 답하면 홈이 깨져 다른 시험까지 막는다.
        if (path === '/api/v1/articles/home')
            return json(route, {
                content: [],
                number: 0,
                size: 10,
                first: true,
                last: true,
                empty: true,
                numberOfElements: 0,
                totalElements: 0,
                totalPages: 0
            })
        if (method !== 'GET') return json(route, ok(null))
        return json(route, ok([]))
    })
    // 소켓·CDN·카카오·폰트는 시험과 관계없다. 막아 둔다.
    await context.route(
        /^https?:\/\/(ws|cdn)\.regress\.test\/|dapi\.kakao\.com|t1\.daumcdn\.net|cdn\.jsdelivr\.net/,
        route => route.abort('blockedbyclient')
    )
}

/** 로그인된 상태로 시작(auth-storage, zustand persist version 1) */
export async function signIn(
    context: BrowserContext,
    token: keyof typeof PEOPLE = 'token-1'
) {
    const p = PEOPLE[token]
    await context.addInitScript(
        ({ token, p }) => {
            if (sessionStorage.getItem('regress-signed-in')) return
            sessionStorage.setItem('regress-signed-in', '1')
            localStorage.setItem(
                'auth-storage',
                JSON.stringify({
                    state: {
                        accessToken: token,
                        userId: String(p.memberId),
                        username: p.userName,
                        profile: {
                            profileImageUrl: null,
                            userName: p.userName,
                            bio: null,
                            meetingCount: 0
                        }
                    },
                    version: 1
                })
            )
        },
        { token, p }
    )
}
