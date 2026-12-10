import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import {
    filterMenuPhotoCredits,
    parseMenuPhotoCredits
} from './menuPhotoCredits'

const SAMPLE = `# 메뉴 사진 출처 (CREDITS)

설명 문단

| 메뉴 | 코드 | 사진(원본) | 작가 | 라이선스 | 변경 | 결과물 라이선스 | 대체 |
|---|---|---|---|---|---|---|---|
| 쌀밥 | 01011001 | [Meshi 001.jpg](https://commons.wikimedia.org/wiki/File:Meshi_001.jpg) | Ocdp | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) | 크롭·축소 | 제한 없음 |  |
| 김치 찌개 | 02 | [A (1).jpg](https://example.org/A_(1).jpg) | 홍길동 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 크롭·축소 | CC BY-SA 4.0 | 같은 사진: 찌개 |
`

describe('parseMenuPhotoCredits', () => {
    it('머리 줄과 구분 줄을 빼고 줄마다 출처를 읽는다', () => {
        const rows = parseMenuPhotoCredits(SAMPLE)
        expect(rows).toHaveLength(2)
        expect(rows[0]).toEqual({
            menu: '쌀밥',
            code: '01011001',
            photo: {
                text: 'Meshi 001.jpg',
                url: 'https://commons.wikimedia.org/wiki/File:Meshi_001.jpg'
            },
            author: 'Ocdp',
            license: {
                text: 'CC0',
                url: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en'
            },
            changes: '크롭·축소',
            resultLicense: '제한 없음',
            note: ''
        })
    })

    it('괄호가 든 링크 주소도 끝까지 읽는다', () => {
        const rows = parseMenuPhotoCredits(SAMPLE)
        expect(rows[1].photo.url).toBe('https://example.org/A_(1).jpg')
        expect(rows[1].note).toBe('같은 사진: 찌개')
    })

    it('실제 출처 파일의 모든 줄에 작가와 라이선스 링크가 있다', () => {
        const md = readFileSync(
            path.resolve(__dirname, '../../public/CREDITS-menu-images.md'),
            'utf8'
        )
        const rows = parseMenuPhotoCredits(md)
        const tableLines = md
            .split('\n')
            .filter(line => line.startsWith('| ') && !line.startsWith('| 메뉴'))
        expect(rows.length).toBe(tableLines.length)
        expect(rows.length).toBeGreaterThan(300)
        for (const row of rows) {
            expect(row.author, row.menu).not.toBe('')
            expect(row.photo.url, row.menu).toMatch(/^https:\/\//)
            expect(row.license.url, row.menu).toMatch(/^https?:\/\//)
        }
    })

    it('실제 출처 파일에 같은 메뉴 코드가 두 번 나오지 않고, "같은 사진" 짝이 서로 맞다', () => {
        const md = readFileSync(
            path.resolve(__dirname, '../../public/CREDITS-menu-images.md'),
            'utf8'
        )
        const rows = parseMenuPhotoCredits(md)
        const codes = rows.map(row => row.code)
        expect(new Set(codes).size).toBe(codes.length)
        // 같은 원본 사진을 쓰는 메뉴끼리는 서로를 "같은 사진:" 칸에 적는다
        const byPhoto = new Map<string, typeof rows>()
        for (const row of rows) {
            const key = row.photo.url ?? row.photo.text
            byPhoto.set(key, [...(byPhoto.get(key) ?? []), row])
        }
        for (const row of rows) {
            const others = (byPhoto.get(row.photo.url ?? row.photo.text) ?? [])
                .filter(other => other.code !== row.code)
                .map(other => other.menu)
            const shared =
                row.note.match(/같은 사진: (.+)$/)?.[1].split('·') ?? []
            expect(shared.sort(), row.menu).toEqual(others.sort())
        }
    })
})

describe('filterMenuPhotoCredits', () => {
    it('띄어쓰기와 상관없이 메뉴 이름으로 찾는다', () => {
        const rows = parseMenuPhotoCredits(SAMPLE)
        expect(filterMenuPhotoCredits(rows, '김치찌개')).toHaveLength(1)
        expect(filterMenuPhotoCredits(rows, ' 쌀 ')).toHaveLength(1)
        expect(filterMenuPhotoCredits(rows, '')).toHaveLength(2)
    })
})
