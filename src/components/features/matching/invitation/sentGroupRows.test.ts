import { describe, expect, it } from 'vitest'
import type { SentInvitationResponse } from '@/apis/invitation'
import { groupRows } from './SentInvitationList'
import {
    describeSendFailure,
    parseGroupTargets
} from '@/pages/match/SendInvitationPage'
import { AxiosError, AxiosHeaders } from 'axios'

const row = (
    invitationId: number,
    groupId: number | null
): SentInvitationResponse => ({
    invitationId,
    inviteeId: invitationId + 100,
    inviteeName: `친구${invitationId}`,
    status: 'PENDING',
    createdAt: '2026-11-29T12:00:00',
    expiresAt: '2026-11-30T12:00:00',
    hasMeeting: false,
    groupId
})

describe('보낸 초대 목록의 그룹 묶기(TimeToEat #399)', () => {
    it('같은 그룹은 처음 나온 자리에 한 줄로, 1:1 은 그대로', () => {
        const rows = groupRows([row(5, 2), row(4, null), row(3, 2), row(2, 1)])
        expect(
            rows.map(r =>
                r.kind === 'group' ? `g${r.groupId}` : r.invitation.invitationId
            )
        ).toEqual(['g2', 4, 'g1'])
        const first = rows[0]
        expect(
            first.kind === 'group' && first.members.map(m => m.invitationId)
        ).toEqual([5, 3])
    })
})

describe('그룹 초대 받는 친구', () => {
    it('중복·잘못된 값은 뺀다', () => {
        expect(parseGroupTargets('3,5,3,x,-1,0,8')).toEqual([3, 5, 8])
        expect(parseGroupTargets(null)).toEqual([])
    })
})

describe('보내기 실패 안내', () => {
    const fail = (status: number, code?: string) =>
        new AxiosError('x', String(status), undefined, undefined, {
            status,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: code ? { code } : {}
        })
    it('429 는 하루 5번 제한을 알리고 다시 보내지 못하게 한다', () => {
        expect(describeSendFailure(fail(429))).toEqual({
            message: '같은 친구에게는 하루에 5번까지 초대할 수 있어요.',
            retry: false
        })
    })
    it('그룹 인원 오류', () => {
        expect(
            describeSendFailure(fail(400, 'INVITATION_GROUP_SIZE')).message
        ).toContain('2~5명')
    })
})
