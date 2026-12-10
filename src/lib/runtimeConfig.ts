// 서버 주소를 번들이 아니라 배포마다 새로 받는 파일(/runtime-config.json)에서 읽는다(C-FU1, 보안 RX-3).
// 서버 IP 가 바뀐 뒤에도 열어 둔 탭·PWA 는 옛 번들을 쓴다. 번들에 박힌 VITE_WEBSOCKET_URL(옛 sslip 주소)로
// 소켓 auth 토큰과 presign Bearer 토큰을 보내면, 그 IP 를 새로 받은 사람이 토큰을 가져갈 수 있다.
// 이 파일은 늘 최신 Vercel 배포가 주고(Cache-Control no-cache, 서비스워커 precache 제외) 빌드가 같은 env 값으로 만든다.
// 못 읽으면(오프라인·개발 서버·시험·형식이 틀림) 번들의 env 값으로 돌아간다.

import {
    parseWsUrl,
    RUNTIME_CONFIG_PATH,
    type RuntimeConfig
} from './runtimeConfigFile'

export { parseWsUrl, RUNTIME_CONFIG_PATH }

/** 한 번 읽은 값을 다시 쓰는 시간. 방에 들어갈 때마다 받지 않되, 오래 열어 둔 탭은 다시 읽는다 */
export const RUNTIME_CONFIG_TTL_MS = 60_000

/** 이 시간 안에 못 받으면 env 값으로 간다. 방 입장을 오래 붙잡지 않는다 */
export const RUNTIME_CONFIG_TIMEOUT_MS = 3_000

type Fetcher = (
    input: string,
    init?: RequestInit
) => Promise<Pick<Response, 'ok' | 'json'>>

type Loader = {
    /** 소켓·presign 이 쓸 서버 주소. runtime 값을 먼저, 못 읽으면 env 값 */
    wsUrl: () => Promise<string>
    /** 아직 새것인 runtime 값. 없으면 null(그때는 wsUrl 로 받는다) */
    peek: () => string | null
    /** 기억한 값을 버린다(시험용) */
    reset: () => void
}

export function createRuntimeConfigLoader({
    fallback,
    fetcher = (input, init) => fetch(input, init),
    now = () => Date.now(),
    ttlMs = RUNTIME_CONFIG_TTL_MS,
    timeoutMs = RUNTIME_CONFIG_TIMEOUT_MS
}: {
    fallback: () => string
    fetcher?: Fetcher
    now?: () => number
    ttlMs?: number
    timeoutMs?: number
}): Loader {
    let cached: { url: string; at: number } | null = null
    let inflight: Promise<string> | null = null

    const load = async (): Promise<string> => {
        const controller =
            typeof AbortController === 'function'
                ? new AbortController()
                : undefined
        const timer = setTimeout(() => controller?.abort(), timeoutMs)
        try {
            const res = await fetcher(RUNTIME_CONFIG_PATH, {
                cache: 'no-store',
                credentials: 'omit',
                signal: controller?.signal
            })
            if (!res.ok) return fallback()
            const body = (await res.json()) as Partial<RuntimeConfig> | null
            const url = parseWsUrl(body?.wsUrl)
            if (!url) return fallback()
            cached = { url, at: now() }
            return url
        } catch {
            return fallback()
        } finally {
            clearTimeout(timer)
        }
    }

    const peek = () => (cached && now() - cached.at < ttlMs ? cached.url : null)

    return {
        peek,
        wsUrl: () => {
            const fresh = peek()
            if (fresh) return Promise.resolve(fresh)
            inflight ??= load().finally(() => {
                inflight = null
            })
            return inflight
        },
        reset: () => {
            cached = null
            inflight = null
        }
    }
}

const envWsUrl = () =>
    parseWsUrl(import.meta.env.VITE_WEBSOCKET_URL) ??
    String(import.meta.env.VITE_WEBSOCKET_URL ?? '')

const loader = createRuntimeConfigLoader({ fallback: envWsUrl })

/** 소켓·presign 이 쓸 서버 주소(runtime-config.json → env) */
export const resolveWsUrl = () => loader.wsUrl()

/** 새것인 값이 있으면 바로(같은 렌더 안에서 소켓을 만든다), 없으면 받아서 */
export const wsUrlNow = (): string | Promise<string> =>
    loader.peek() ?? loader.wsUrl()

/** 기억한 값을 버린다(시험용) */
export const resetRuntimeConfigCache = () => loader.reset()
