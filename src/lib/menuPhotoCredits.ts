// 메뉴 사진 출처 표(public/CREDITS-menu-images.md)를 화면에 그릴 수 있게 읽는다.
// 출처 원본은 마크다운 파일 하나만 두고, 앱 화면은 그 파일을 받아 읽기 좋게 보여 준다.
// 표가 바뀌어도 이 파일만 고치면 화면과 원문이 같이 바뀐다.

export const MENU_PHOTO_CREDITS_URL = '/CREDITS-menu-images.md'

export type CreditLink = { text: string; url?: string }

export type MenuPhotoCredit = {
    menu: string
    code: string
    photo: CreditLink
    author: string
    license: CreditLink
    changes: string
    resultLicense: string
    note: string
}

const LINK = /^\[(.*)\]\((\S+)\)$/

function parseLink(cell: string): CreditLink {
    const m = cell.match(LINK)
    if (!m) return { text: cell }
    return { text: m[1], url: m[2] }
}

// 표 줄만 골라 칸을 나눈다. 머리 줄과 구분 줄(|---|)은 건너뛴다.
export function parseMenuPhotoCredits(markdown: string): MenuPhotoCredit[] {
    const rows: MenuPhotoCredit[] = []
    for (const raw of markdown.split(/\r?\n/)) {
        const line = raw.trim()
        if (!line.startsWith('|')) continue
        const cells = line
            .slice(1, line.endsWith('|') ? -1 : undefined)
            .split('|')
            .map(cell => cell.trim())
        if (cells.length < 8) continue
        if (cells[0] === '메뉴' || /^-+$/.test(cells[0])) continue
        const [
            menu,
            code,
            photo,
            author,
            license,
            changes,
            resultLicense,
            note
        ] = cells
        rows.push({
            menu,
            code,
            photo: parseLink(photo),
            author,
            license: parseLink(license),
            changes,
            resultLicense,
            note
        })
    }
    return rows
}

// 메뉴 이름으로 찾는다. 띄어쓰기는 무시한다("김치 찌개"도 김치찌개를 찾음).
export function filterMenuPhotoCredits(
    rows: MenuPhotoCredit[],
    keyword: string
): MenuPhotoCredit[] {
    const q = keyword.replace(/\s+/g, '')
    if (!q) return rows
    return rows.filter(row => row.menu.replace(/\s+/g, '').includes(q))
}
