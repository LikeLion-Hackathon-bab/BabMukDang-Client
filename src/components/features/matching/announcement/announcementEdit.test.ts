import { describe, expect, it } from 'vitest'
import type { PostResponse } from '@/apis/dto'
import {
    editDraftOf,
    editPatch,
    editProblem,
    isScheduleChanged
} from './announcementEdit'

// 2026-01-02 12:00 KST
const NOW = Date.parse('2026-01-02T03:00:00Z')
const post = (over: Partial<PostResponse> = {}): PostResponse => ({
    postId: 1,
    author: { authorId: 1, name: '김민준', profileImageUrl: '' },
    createdAt: '2026-01-02T11:00:00',
    expiredAt: '2026-01-02T13:00:00',
    status: 'OPEN',
    version: 3,
    message: '점심 같이',
    location: '강남역',
    targetCount: 3,
    meetingAt: '2026-01-02T13:30:00',
    participants: [{ name: '최서연', profileImageUrl: '' }],
    ...over
})

describe('공고 수정 값', () => {
    it('처음 값은 지금 공고와 같고, 바뀐 게 없으면 보내지 않는다', () => {
        const p = post()
        const draft = editDraftOf(p)
        expect(draft).toEqual({
            message: '점심 같이',
            location: '강남역',
            targetCount: 3,
            meetingAt: '2026-01-02T13:30'
        })
        expect(editPatch(p, draft)).toBeNull()
        expect(editProblem(p, draft, NOW)).toBe('바꾼 내용이 없어요.')
    })

    it('바꾼 칸과 version 만 보낸다(앞뒤 공백 제거)', () => {
        const p = post()
        const draft = {
            ...editDraftOf(p),
            message: '  저녁으로 ',
            targetCount: 4
        }
        expect(editPatch(p, draft)).toEqual({
            version: 3,
            message: '저녁으로',
            targetCount: 4
        })
        expect(isScheduleChanged(p, draft)).toBe(false)
        expect(editProblem(p, draft, NOW)).toBe('')
    })

    it('시간이나 장소가 바뀌면 일정 변경으로 본다', () => {
        const p = post()
        expect(
            isScheduleChanged(p, {
                ...editDraftOf(p),
                meetingAt: '2026-01-02T14:00'
            })
        ).toBe(true)
        expect(
            isScheduleChanged(p, { ...editDraftOf(p), location: '역삼역' })
        ).toBe(true)
        expect(
            isScheduleChanged(p, { ...editDraftOf(p), location: ' 강남역 ' })
        ).toBe(false)
        expect(
            editPatch(p, { ...editDraftOf(p), meetingAt: '2026-01-02T14:00' })
        ).toEqual({
            version: 3,
            meetingAt: '2026-01-02T14:00'
        })
    })

    it('인원은 남는 참여자보다 커야 한다. 일정을 바꾸면 모두 풀리므로 1명도 된다', () => {
        const p = post({
            participants: [
                { name: '최서연', profileImageUrl: '' },
                { name: '박지윤', profileImageUrl: '' }
            ]
        })
        expect(editProblem(p, { ...editDraftOf(p), targetCount: 2 }, NOW)).toBe(
            '모집 인원은 지금 참여한 2명보다 많아야 해요.'
        )
        expect(
            editProblem(
                p,
                { ...editDraftOf(p), targetCount: 2, location: '역삼역' },
                NOW
            )
        ).toBe('')
    })

    it('작성과 같은 입력 규칙을 쓴다', () => {
        const p = post()
        expect(editProblem(p, { ...editDraftOf(p), message: '   ' }, NOW)).toBe(
            '친구들에게 전할 메시지를 적어 주세요.'
        )
        expect(
            editProblem(
                p,
                { ...editDraftOf(p), meetingAt: '2026-01-02T11:00' },
                NOW
            )
        ).toBe('이미 지난 시간이에요. 다시 골라 주세요.')
    })

    it('시간을 고치지 않으면 만날 시간이 지났어도 메시지는 고칠 수 있다', () => {
        const p = post({ meetingAt: '2026-01-02T11:30:00' })
        expect(
            editProblem(p, { ...editDraftOf(p), message: '조금 늦어요' }, NOW)
        ).toBe('')
        expect(
            editPatch(p, { ...editDraftOf(p), message: '조금 늦어요' })
        ).toEqual({ version: 3, message: '조금 늦어요' })
    })

    it('옛 서버(version 없음)는 0으로 보낸다', () => {
        const p = post({ version: undefined })
        expect(editPatch(p, { ...editDraftOf(p), message: '바꿈' })).toEqual({
            version: 0,
            message: '바꿈'
        })
    })
})
