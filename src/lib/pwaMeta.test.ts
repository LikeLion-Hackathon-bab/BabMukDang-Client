// MB-06: 홈 화면에 추가할 때 쓰는 이름·아이콘이 맞는지(index.html, public/icons)
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '../..')
const html = readFileSync(path.join(root, 'index.html'), 'utf8')
const meta = (name: string) =>
    html.match(new RegExp(`name="${name}"\\s+content="([^"]*)"`))?.[1]

describe('홈 화면 추가 정보', () => {
    it('아이폰 홈 화면 이름은 밥먹댕', () => {
        expect(meta('apple-mobile-web-app-title')).toBe('밥먹댕')
    })
    it('apple-touch-icon 파일이 실제로 있다', () => {
        const href = html.match(/rel="apple-touch-icon"\s+href="([^"]+)"/)?.[1]
        expect(href).toBeTruthy()
        expect(existsSync(path.join(root, 'public', href!))).toBe(true)
    })
    it('테마색은 manifest와 같다', () => {
        const config = readFileSync(path.join(root, 'vite.config.ts'), 'utf8')
        const manifestTheme = config.match(/theme_color: '([^']+)'/)?.[1]
        expect(meta('theme-color')).toBe(manifestTheme)
    })
})
