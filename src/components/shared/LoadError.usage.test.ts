// C-UX9: 불러오기 실패는 공통 LoadError(문구 alert + '다시 불러오기' 버튼) 하나로 보인다.
// 문장 전체를 버튼으로 만든 옛 모양("…못했어요. 다시 불러오기")은 글처럼 보여 누를 수 있는지 알기 어렵다.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(__dirname, '../..')

function files(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
        const p = path.join(dir, name)
        if (statSync(p).isDirectory()) return files(p)
        return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [p] : []
    })
}

describe('불러오기 실패 표시', () => {
    it('문장과 다시 불러오기를 한 버튼에 붙여 쓰는 곳이 없다', () => {
        const offenders = files(SRC).filter(f =>
            /못했어요\.\s*다시 불러오기/.test(readFileSync(f, 'utf8'))
        )
        expect(offenders.map(f => path.relative(SRC, f))).toEqual([])
    })
})
