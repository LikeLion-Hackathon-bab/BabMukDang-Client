// 이름처럼 길이 제한이 있는 칸을 자른다. 서버·브라우저 maxLength 는 UTF-16 단위로 세므로 같은 단위로 max 를 넘지 않게 하되,
// 이모지처럼 두 단위짜리 글자를 반으로 잘라 깨진 글자가 남지 않게 글자 단위로 끊는다(AX-06)
export function cutText(value: string, max: number): string {
    let out = ''
    for (const ch of value) {
        if (out.length + ch.length > max) break
        out += ch
    }
    return out
}
