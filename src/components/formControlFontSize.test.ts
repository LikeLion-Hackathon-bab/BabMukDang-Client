import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

// iOS Safari 는 글자 16px 미만 입력칸에 초점이 가면 화면을 확대하고 되돌리지 않는다(AX-03).
// input·select·textarea 에 16px 보다 작은 글자 클래스(text-body2·caption 등)를 다시 쓰지 않게 막는다.
// 클래스 없이 부모 글자 크기를 물려받는 경우는 이 시험이 못 본다(화면 점검 스크립트가 본다).
const SRC = path.resolve(__dirname, '..')
const SMALL = /\btext-(body2-\w+|caption[-\w]*|1[0-5]|[0-9]|xs|sm)\b/
const SKIP_TYPES = /radio|checkbox|file|hidden|range|color/

const files = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        const p = path.join(dir, d.name)
        if (d.isDirectory()) return files(p)
        return /\.tsx$/.test(d.name) && !/\.test\.tsx$/.test(d.name) ? [p] : []
    })

function smallControls(file: string) {
    const src = fs.readFileSync(file, 'utf8')
    const sf = ts.createSourceFile(
        file,
        src,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX
    )
    // className={FIELD_CLASS} 처럼 같은 파일의 문자열 상수를 쓰는 경우도 본다
    const consts: Record<string, string> = {}
    const collect = (n: ts.Node) => {
        if (
            ts.isVariableDeclaration(n) &&
            ts.isIdentifier(n.name) &&
            n.initializer &&
            (ts.isStringLiteral(n.initializer) ||
                ts.isNoSubstitutionTemplateLiteral(n.initializer))
        )
            consts[n.name.text] = n.initializer.text
        ts.forEachChild(n, collect)
    }
    collect(sf)
    const found: string[] = []
    const visit = (n: ts.Node) => {
        if (
            (ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) &&
            ['input', 'select', 'textarea'].includes(n.tagName.getText())
        ) {
            let cls = ''
            let type = ''
            for (const a of n.attributes.properties) {
                if (!ts.isJsxAttribute(a) || !a.initializer) continue
                let text = a.initializer.getText()
                for (const [k, v] of Object.entries(consts))
                    if (new RegExp(`\\b${k}\\b`).test(text)) text += ` ${v}`
                if (a.name.getText() === 'className') cls = text
                if (a.name.getText() === 'type') type = text
            }
            if (!SKIP_TYPES.test(type) && SMALL.test(cls)) {
                const line =
                    sf.getLineAndCharacterOfPosition(n.getStart()).line + 1
                found.push(`${path.relative(SRC, file)}:${line}`)
            }
        }
        ts.forEachChild(n, visit)
    }
    visit(sf)
    return found
}

describe('입력칸 글자 크기 16px 이상(AX-03)', () => {
    it('input·select·textarea 에 16px 미만 글자 클래스가 없다', () => {
        const found = files(SRC).flatMap(smallControls)
        expect(found).toEqual([])
    })
})
