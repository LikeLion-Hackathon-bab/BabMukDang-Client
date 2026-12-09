// C-PF4: 첫 방문에 JS 를 받는 동안 보이는 로고 화면(index.html #root 안)
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const html = readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8')
const root = html.slice(
    html.indexOf('<div id="root">'),
    html.indexOf('<noscript>')
)

describe('index.html 첫 로고 화면', () => {
    it('#root 안에 있어 React 가 처음 그리면 저절로 사라진다', () => {
        expect(root).toContain('id="boot-splash"')
        expect(root).toContain('<svg')
    })

    it('CSS 없이도 가운데 보이게 style 속성으로 모양을 둔다', () => {
        expect(root).toMatch(/style="[^"]*position: fixed/)
    })

    it('글자를 그리지 않고(웹 글꼴을 먼저 받지 않게) 그림 이름만 둔다', () => {
        const text = root
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/<[^>]+>/g, '')
            .trim()
        expect(text).toBe('')
        expect(root).toMatch(/role="img"\s+aria-label="[^"]+"/)
    })

    it('외부 파일을 받지 않는다(그림은 안에 넣음)', () => {
        expect(root).not.toMatch(/<img|href=|src=/)
    })
})
