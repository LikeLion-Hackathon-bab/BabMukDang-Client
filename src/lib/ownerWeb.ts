// 사장님 웹 주소(VITE_OWNER_WEB_URL). https 주소일 때만 쓴다. 없으면 링크를 숨긴다.
export function ownerWebUrl(
    raw: string | undefined = import.meta.env.VITE_OWNER_WEB_URL
): string | null {
    const value = raw?.trim()
    if (!value) return null
    try {
        const url = new URL(value)
        return url.protocol === 'https:' ? url.href : null
    } catch {
        return null
    }
}
