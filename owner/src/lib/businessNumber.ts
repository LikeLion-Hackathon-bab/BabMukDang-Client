// 사업자등록번호: 숫자 10자리, 마지막 자리는 검증 숫자(국세청 공개 계산식).
// 서버도 같은 검사를 하지만, 신청 전에 오타를 바로 알려 준다.
const WEIGHTS = [1, 3, 7, 1, 3, 7, 1, 3, 5]

export function businessDigits(value: string): string {
    return value.replace(/\D/g, '')
}

export function isValidBusinessNumber(value: string): boolean {
    // 하이픈·공백만 허용한다(서버와 같다)
    if (!/^[\d\s-]+$/.test(value.trim())) return false
    const digits = businessDigits(value)
    if (digits.length !== 10) return false
    const d = digits.split('').map(Number)
    let sum = 0
    for (let i = 0; i < 9; i++) sum += d[i] * WEIGHTS[i]
    sum += Math.floor((d[8] * 5) / 10)
    return (10 - (sum % 10)) % 10 === d[9]
}

/** 입력 중에도 123-45-67890 모양으로 보여 준다 */
export function formatBusinessNumber(value: string): string {
    const d = businessDigits(value).slice(0, 10)
    if (d.length <= 3) return d
    if (d.length <= 5) return `${d.slice(0, 3)}-${d.slice(3)}`
    return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`
}

export type BusinessNumberCheck = 'empty' | 'short' | 'invalid' | 'ok'

export function checkBusinessNumber(value: string): BusinessNumberCheck {
    const d = businessDigits(value)
    if (d.length === 0) return 'empty'
    if (d.length < 10) return 'short'
    return isValidBusinessNumber(value) ? 'ok' : 'invalid'
}
