// 홈 피드 사진은 CDN(CloudFront)에서 받는다. 앱과 다른 출처라 첫 사진을 요청할 때 DNS·TCP·TLS 연결을 새로 맺는다.
// index.html 에서 미리 연결해 두면 JS 를 받고 피드 API 를 기다리는 동안 연결이 끝나 있어 첫 사진(LCP)이 빨리 뜬다(C-PF6).
// vite.config.ts 가 빌드 때 <link rel="preconnect"> 하나를 넣는다.

type Env = Record<string, unknown>

/** VITE_CDN_URL 의 출처(https://host). 비었거나, 주소가 아니거나, http(s)가 아니면 null */
export const cdnOriginFromEnv = (env: Env): string | null => {
    const raw = env.VITE_CDN_URL
    if (typeof raw !== 'string' || !raw.trim()) return null
    try {
        const url = new URL(raw.trim())
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
        return url.origin
    } catch {
        return null
    }
}

export interface PreconnectTag {
    tag: 'link'
    attrs: Record<string, string | boolean>
    injectTo: 'head-prepend'
}

/**
 * 사진(<img>, crossorigin 없음)이 쓰는 연결 하나만 미리 맺는다.
 * categories.json(fetch, CORS)은 다른 연결을 쓰지만 첫 화면 그림(LCP)과 관계없고,
 * 연결을 하나 더 열면 느린 망에서 JS 와 대역을 나눠 써서 측정상 오히려 늦었다.
 */
export const cdnPreconnectTags = (env: Env): PreconnectTag[] => {
    const origin = cdnOriginFromEnv(env)
    if (!origin) return []
    return [
        {
            tag: 'link',
            attrs: { rel: 'preconnect', href: origin },
            injectTo: 'head-prepend'
        }
    ]
}
