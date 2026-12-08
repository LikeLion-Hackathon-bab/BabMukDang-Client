// SEC4-C1: 개발용 목업 서비스워커가 배포 파일(public)에 다시 들어가지 않게 한다.
// public 의 파일은 그대로 운영 주소 바로 아래에 공개된다.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '../..')

describe('배포되는 public 파일', () => {
    it('목업 서비스워커(mockServiceWorker.js)가 없다', () => {
        expect(
            existsSync(path.join(root, 'public', 'mockServiceWorker.js'))
        ).toBe(false)
    })
    it('npm install 이 목업 서비스워커를 public 에 다시 만들지 않는다', () => {
        const pkg = JSON.parse(
            readFileSync(path.join(root, 'package.json'), 'utf8')
        ) as { msw?: { workerDirectory?: unknown } }
        expect(pkg.msw?.workerDirectory).toBeUndefined()
    })
    it('검색 로봇 안내 파일 이름이 robots.txt 다(PW-07)', () => {
        expect(existsSync(path.join(root, 'public', 'robot.txt'))).toBe(false)
        const robots = readFileSync(
            path.join(root, 'public', 'robots.txt'),
            'utf8'
        )
        expect(robots).toMatch(/^User-agent: \*/m)
    })
    it('개발용 목업 사진(public/test)이 배포 파일에 없다(PW-07)', () => {
        expect(existsSync(path.join(root, 'public', 'test'))).toBe(false)
    })
})
