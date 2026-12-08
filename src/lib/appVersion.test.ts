import { describe, expect, it } from 'vitest'
import { appVersionLabel, readBuildCommit } from './appVersion'

// 빌드 커밋은 JS 가 아니라 index.html meta 에서 읽는다(C-PF1)
const docWith = (content: string | null) =>
    ({
        querySelector: (selector: string) =>
            selector === 'meta[name="app-commit"]' && content !== null
                ? {
                      getAttribute: (name: string) =>
                          name === 'content' ? content : null
                  }
                : null
    }) as unknown as Document

describe('readBuildCommit', () => {
    it('index.html meta 의 커밋을 읽는다', () => {
        expect(readBuildCommit(docWith('abc1234'))).toBe('abc1234')
    })
    it('meta 가 없으면(개발 서버·시험) 빈 문자열', () => {
        expect(readBuildCommit(docWith(null))).toBe('')
        expect(readBuildCommit(undefined)).toBe('')
    })
    it('앞뒤 공백은 지운다', () => {
        expect(readBuildCommit(docWith(' abc1234 '))).toBe('abc1234')
    })
})

describe('appVersionLabel', () => {
    it('커밋이 있으면 괄호로 붙인다', () => {
        expect(appVersionLabel('1.0.0', 'abc1234')).toBe('1.0.0 (abc1234)')
    })
    it('커밋이 없으면 버전만', () => {
        expect(appVersionLabel('1.0.0', '')).toBe('1.0.0')
    })
})
