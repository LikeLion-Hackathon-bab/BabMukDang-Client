// runtime-config.json 의 모양과 만들기(C-FU1). vite.config.ts(빌드)와 앱이 같이 쓴다.
// 이 파일은 import.meta.env 를 읽지 않는다(vite.config.ts 는 node 에서 돈다).

export const RUNTIME_CONFIG_PATH = '/runtime-config.json'

export type RuntimeConfig = { wsUrl: string }

/** http(s) 주소만 받는다. 끝의 / 는 뗀다(뒤에 /네임스페이스·/uploads 를 붙인다) */
export function parseWsUrl(value: unknown): string | null {
    if (typeof value !== 'string' || !value.trim()) return null
    try {
        const url = new URL(value.trim())
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
        if (url.username || url.password) return null
        return url.href.replace(/\/+$/, '')
    } catch {
        return null
    }
}

/** 빌드가 내보낼 파일 내용. 주소가 비었거나 틀리면 null(파일을 만들지 않고, 앱은 env 값을 쓴다) */
export function runtimeConfigJson(env: Record<string, unknown>): string | null {
    const wsUrl = parseWsUrl(env.VITE_WEBSOCKET_URL)
    if (!wsUrl) return null
    const config: RuntimeConfig = { wsUrl }
    return `${JSON.stringify(config)}\n`
}
