// 푸시 알림을 눌렀을 때 어디를 어떻게 열지 정하는 순수 함수(C-GP4).
// 서비스 워커(src/firebase-messaging-sw.js)와 앱이 같이 쓴다. 서비스 워커는 번들을 거치지 않으므로
// vite.config.ts 가 이 파일의 타입을 지우고 export 를 떼어 서비스 워커 템플릿에 그대로 넣는다.
// 그래서 이 파일은 import 를 쓰지 않고, 최상위에는 export 한 const·function 만 둔다.

/** 서비스 워커 → 열린 앱 창 메시지 종류 */
export const PUSH_OPEN_MESSAGE = 'bmd:push-open'

/** 앱 창이 없어 새로 열 때 대기실 주소를 넘기는 쿼리 이름(/noti?pushOpen=...) */
export const PUSH_OPEN_PARAM = 'pushOpen'

/** 입장 API(enter)를 먼저 불러야 하는 대기실 경로. 그룹 초대 대기실은 /invitation/waiting/g12 */
export const WAITING_PATH = /^\/(announcement|invitation)\/waiting\/(\d+|g\d+)$/

// 제어 문자·역슬래시는 브라우저마다 다르게 읽혀 다른 주소가 될 수 있다
// eslint-disable-next-line no-control-regex
const UNSAFE_PATH_CHAR = /[\u0000-\u001f\u007f\\]/

/**
 * 같은 출처 안의 경로(path+query+hash)만 돌려준다. 다른 출처·잘못된 값은 null.
 * 서버(Spring)는 data.url 에 /post/3 같은 상대 경로를 보낸다.
 */
export function toInternalPath(raw: unknown, origin: string): string | null {
    if (typeof raw !== 'string' || !raw) return null
    if (UNSAFE_PATH_CHAR.test(raw)) return null
    let u: URL
    try {
        u = new URL(raw, origin)
    } catch {
        return null
    }
    if (u.origin !== origin) return null
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    const path = u.pathname + u.search + u.hash
    // '/.//evil.com' 은 pathname 이 '//evil.com' 이 되어 다시 URL 로 읽으면 바깥 주소다
    if (path.startsWith('//')) return null
    return path
}

/** 알림 data 에서 열 경로를 꺼낸다. 없거나 바깥 주소면 첫 화면 '/'. */
export function pushTargetPath(
    data: { url?: unknown; FCM_MSG?: { data?: { url?: unknown } } } | null,
    origin: string
): string {
    const raw = data?.FCM_MSG?.data?.url ?? data?.url
    return toInternalPath(raw, origin) ?? '/'
}

/** 열린 창이 없을 때 새 창으로 열 주소. 대기실은 알림함을 거쳐 입장 API 부터 부른다. */
export function pushOpenWindowPath(path: string): string {
    const pathname = path.split(/[?#]/)[0]
    if (!WAITING_PATH.test(pathname)) return path
    return `/noti?${PUSH_OPEN_PARAM}=${encodeURIComponent(path)}`
}

type WindowLike = { url: string; focused?: boolean }

/**
 * 같은 출처의 열린 앱 창 하나를 고른다. 앞에 있던 창(focused)을 먼저, 없으면 목록 첫 창.
 * firebase 서비스 워커는 scope 가 달라 앱 창을 제어하지 않으므로 matchAll 에 includeUncontrolled 가 필요하다.
 */
export function pickAppWindow<T extends WindowLike>(
    clients: readonly T[],
    origin: string
): T | null {
    const same = clients.filter(c => {
        try {
            return new URL(c.url).origin === origin
        } catch {
            return false
        }
    })
    return same.find(c => c.focused) ?? same[0] ?? null
}

export type PushClickPlan<T> =
    | { kind: 'focus'; client: T; message: { type: string; url: string } }
    | { kind: 'open'; url: string }

/** 알림 클릭 처리 계획: 열린 창이 있으면 앞으로 가져와 메시지로 이동을 맡기고, 없으면 새 창. */
export function planPushClick<T extends WindowLike>(
    clients: readonly T[],
    path: string,
    origin: string
): PushClickPlan<T> {
    const client = pickAppWindow(clients, origin)
    if (client)
        return {
            kind: 'focus',
            client,
            message: { type: PUSH_OPEN_MESSAGE, url: path }
        }
    return { kind: 'open', url: new URL(pushOpenWindowPath(path), origin).href }
}

/** 앱이 받은 서비스 워커 메시지에서 열 경로를 꺼낸다. 우리 메시지가 아니거나 바깥 주소면 null. */
export function readPushOpenMessage(
    data: unknown,
    origin: string
): string | null {
    if (!data || typeof data !== 'object') return null
    const { type, url } = data as { type?: unknown; url?: unknown }
    if (type !== PUSH_OPEN_MESSAGE) return null
    return toInternalPath(url, origin)
}
