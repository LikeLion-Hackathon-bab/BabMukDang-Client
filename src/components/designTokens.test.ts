import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// 디자인 토큰 규칙(C-UI2). 화면 코드에 대괄호 임의 값이 다시 늘지 않게 막는다.
// - 글자·모서리·간격·크기: text-[13px] 대신 text-13 처럼 숫자 클래스(px→rem 프리셋, 숫자가 곧 피그마 px)
// - 색: bg-[#1F1F1F] 대신 main.css @theme 의 이름(bg-dim, bg-kakao, gray-*, primary-*)
// calc()·var()·env()·%·vh 같은 계산 값은 숫자 클래스로 쓸 수 없어 그대로 둔다.
const SRC = path.resolve(__dirname, '..')

const PX_OR_REM =
    /\b(?:text|leading|tracking|rounded(?:-[trbl]{1,2})?|[pm][xytrbl]?|gap(?:-[xy])?|[wh]|size|(?:min|max)-[wh]|top|left|right|bottom|inset(?:-[xy])?|translate-[xy])-\[-?\d+(?:\.\d+)?(?:px|rem)\]/g
const HEX_CLASS = /\b[a-z-]+-\[#[0-9a-fA-F]{3,8}\]/g
const HEX_ATTR =
    /\b(?:fill|stroke|fillcolor|strokecolor|bgcolor)="#[0-9a-fA-F]{3,8}"/g

// 피그마 그림을 그대로 옮긴 그라데이션·초대장 카드 색 묶음. 토큰 하나로 줄일 수 없는 장식 색이라 둔다.
const HEX_ALLOWED = new Set([
    'components/features/meeting/MeetingHeader.tsx',
    'components/features/matching/announcement/AnnouncementBottomSheet.tsx',
    'pages/match/SendInvitationPage.tsx',
    'pages/match/ReadInvitationPage.tsx'
])

// 글자 묶음 클래스(text-title1-bold, text-caption-medium …)는 main.css 에 손으로 정의한 일반 클래스다.
// Tailwind 가 만들어 주지 않으므로, 정의 없는 이름(예: text-caption-semibold)을 쓰면 아무 오류 없이
// 글자 크기·굵기가 빠진 채 그려진다(C-UI5). 쓰는 이름이 모두 main.css 에 있는지 본다.
const TYPO_CLASS = /\btext-(?:title[12]|body[12]|caption)(?:-[a-z0-9]+)*/g
const DEFINED_TYPO = new Set(
    [
        ...fs
            .readFileSync(path.join(SRC, 'main.css'), 'utf8')
            .matchAll(/^\.(text-[a-z0-9-]+)\s*\{/gm)
    ].map(m => m[1])
)

const files = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        const p = path.join(dir, d.name)
        if (d.isDirectory())
            return d.name === 'assets' || d.name === 'test' ? [] : files(p)
        return /\.tsx?$/.test(d.name) && !/\.test\.tsx?$/.test(d.name)
            ? [p]
            : []
    })

describe('디자인 토큰 규칙', () => {
    const all = files(SRC).map(f => ({
        rel: path.relative(SRC, f).split(path.sep).join('/'),
        src: fs.readFileSync(f, 'utf8')
    }))

    it('글자·모서리·간격에 대괄호 px/rem 값을 쓰지 않는다', () => {
        const found = all.flatMap(({ rel, src }) =>
            [...src.matchAll(PX_OR_REM)].map(m => `${rel}: ${m[0]}`)
        )
        expect(found).toEqual([])
    })

    it('색은 #hex 대신 토큰 이름을 쓴다(장식 그림 파일 제외)', () => {
        const found = all
            .filter(({ rel }) => !HEX_ALLOWED.has(rel))
            .flatMap(({ rel, src }) =>
                [...src.matchAll(HEX_CLASS), ...src.matchAll(HEX_ATTR)].map(
                    m => `${rel}: ${m[0]}`
                )
            )
        expect(found).toEqual([])
    })

    it('글자 묶음 클래스는 main.css 에 정의된 이름만 쓴다', () => {
        // 시험이 빈 목록으로 그냥 통과하지 않게 정의를 읽었는지 먼저 본다
        expect(DEFINED_TYPO.has('text-caption-medium')).toBe(true)
        const found = all.flatMap(({ rel, src }) =>
            [...src.matchAll(TYPO_CLASS)]
                .filter(m => !DEFINED_TYPO.has(m[0]))
                .map(m => `${rel}: ${m[0]}`)
        )
        expect(found).toEqual([])
    })
})
