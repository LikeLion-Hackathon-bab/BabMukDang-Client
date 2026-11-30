// 같은 요청을 다시 보낼 때 서버가 한 건으로 알아보게 하는 키(Idempotency-Key). 64자 안.
export function newIdempotencyKey(): string {
    const c = globalThis.crypto
    if (c && typeof c.randomUUID === 'function') return c.randomUUID()
    // randomUUID 는 보안 출처(https)에서만 있다. 없으면 난수 16바이트를 16진수로.
    const bytes = new Uint8Array(16)
    if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes)
    else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}
