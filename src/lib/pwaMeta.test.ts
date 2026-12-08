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
    it('링크 미리보기 이미지는 전체 주소이고 파일이 실제로 있다(BR-01)', () => {
        const og = html.match(/property="og:image"\s+content="([^"]+)"/)?.[1]
        expect(og).toMatch(/^https:\/\//)
        const file = new URL(og!).pathname
        expect(existsSync(path.join(root, 'public', file))).toBe(true)
    })
    it('로고 SVG의 그라디언트 id는 다른 SVG와 겹치지 않게 접두어가 있다(BR-01)', () => {
        const svg = readFileSync(path.join(root, 'public/app_logo.svg'), 'utf8')
        const ids = [...svg.matchAll(/id="([^"]+)"/g)].map(m => m[1])
        expect(ids.length).toBeGreaterThan(0)
        ids.forEach(id => expect(id.startsWith('bmd-logo-')).toBe(true))
        expect(svg).toContain('viewBox=')
    })
})
