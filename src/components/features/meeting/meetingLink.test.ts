import { describe, expect, it } from 'vitest'

import { meetingKey } from '@/apis/meeting'

import { meetingDetailFromLink } from './meetingLink'

describe('meetingDetailFromLink (C-GP1)', () => {
    it('알림 주소의 type·id 를 목록 key 와 같은 상세 값으로 바꾼다', () => {
        expect(meetingDetailFromLink('ANNOUNCEMENT', '12')).toBe(
            meetingKey({ type: 'ANNOUNCEMENT', id: 12 })
        )
        expect(meetingDetailFromLink('INVITATION', '4')).toBe('INVITATION:4')
        expect(meetingDetailFromLink('INVITATION_GROUP', '7')).toBe(
            'INVITATION_GROUP:7'
        )
    })

    it('모르는 종류·잘못된 번호·빈 값은 상세로 바꾸지 않는다', () => {
        expect(meetingDetailFromLink(null, '1')).toBeNull()
        expect(meetingDetailFromLink('ANNOUNCEMENT', null)).toBeNull()
        expect(meetingDetailFromLink('POST', '1')).toBeNull()
        expect(meetingDetailFromLink('ANNOUNCEMENT', '0')).toBeNull()
        expect(meetingDetailFromLink('ANNOUNCEMENT', '1;x')).toBeNull()
        expect(meetingDetailFromLink('ANNOUNCEMENT', '-3')).toBeNull()
    })
})
