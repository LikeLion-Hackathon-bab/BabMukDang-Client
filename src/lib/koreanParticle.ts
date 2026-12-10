// 이름 뒤에 붙는 조사 '(으)로'를 받침에 맞춰 고른다.
// 받침이 없거나 ㄹ받침이면 '로', 다른 받침이면 '으로'. 예) 김치찌개로, 비빔밥으로, 국물로
// 끝 글자가 한글이 아니면 숫자 읽기로 판단하고, 그래도 모르면 '(으)로'를 그대로 쓴다.

const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3
const RIEUL_FINAL = 8

// 0 영, 1 일, 2 이, 3 삼, 4 사, 5 오, 6 육, 7 칠, 8 팔, 9 구
const DIGIT_TAKES_EURO = [
    true,
    false,
    false,
    true,
    false,
    false,
    true,
    false,
    false,
    false
]

export function euroParticle(word: string): '으로' | '로' | '(으)로' {
    // 끝의 괄호·공백·문장부호는 건너뛴다. 예) '김치찌개(돼지)' → '지'
    const chars = Array.from(word.trim())
    for (let i = chars.length - 1; i >= 0; i--) {
        const ch = chars[i]
        const code = ch.codePointAt(0) ?? 0
        if (code >= HANGUL_START && code <= HANGUL_END) {
            const final = (code - HANGUL_START) % 28
            return final === 0 || final === RIEUL_FINAL ? '로' : '으로'
        }
        if (ch >= '0' && ch <= '9') {
            return DIGIT_TAKES_EURO[Number(ch)] ? '으로' : '로'
        }
        if (/[A-Za-z]/.test(ch)) return '(으)로'
    }
    return '(으)로'
}

/** '{label}으로' 또는 '{label}로' */
export function withEuro(word: string): string {
    return `${word}${euroParticle(word)}`
}

// 목적격 조사 '을/를'. 받침이 있으면 '을', 없으면 '를'. 모르면 '을(를)'
export function eulParticle(word: string): '을' | '를' | '을(를)' {
    const chars = Array.from(word.trim())
    for (let i = chars.length - 1; i >= 0; i--) {
        const ch = chars[i]
        const code = ch.codePointAt(0) ?? 0
        if (code >= HANGUL_START && code <= HANGUL_END)
            return (code - HANGUL_START) % 28 === 0 ? '를' : '을'
        if (ch >= '0' && ch <= '9')
            // 0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔 은 받침이 있다
            return '013678'.includes(ch) ? '을' : '를'
        if (/[A-Za-z]/.test(ch)) return '을(를)'
    }
    return '을(를)'
}

/** '{label}을' 또는 '{label}를' */
export function withEul(word: string): string {
    return `${word}${eulParticle(word)}`
}
