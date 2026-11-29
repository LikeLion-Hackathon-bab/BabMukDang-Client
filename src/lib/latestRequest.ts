/**
 * 연달아 보낸 요청 가운데 마지막 요청의 응답만 쓰게 한다.
 * next()가 돌려준 함수는 그 뒤에 next()나 cancel()이 불리면 false가 된다.
 */
export function createLatestGuard() {
    let current = 0
    return {
        next(): () => boolean {
            const id = ++current
            return () => id === current
        },
        cancel(): void {
            current++
        }
    }
}
