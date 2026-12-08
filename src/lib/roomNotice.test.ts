import { describe, expect, it } from 'vitest'
import {
    AUTO_DECIDE_HINT,
    DECIDED_FALLBACK_COPY,
    TIE_BANNER_COPY,
    stageBannerOf,
    actionRejectedNotice,
    isChatPayload,
    isDeniedConnectError,
    meetingSaveFailedNotice,
    roomDissolvedNotice,
    stageRetryNotice
} from './roomNotice'

describe('대기실 안내 문구(CE-05)', () => {
    it('다시 고르기 reason은 Client 문구를 쓰고, 모르는 reason만 Socket 문장을 쓴다', () => {
        expect(
            stageRetryNotice({ reason: 'tie', message: '동점이네요…' })
        ).toBe(
            '동점이네요. 채팅을 통해 의견 조율을 해보세요! 대화 후에 다시 한 번 투표해주세요'
        )
        expect(
            stageRetryNotice({ reason: 'new', message: '새 안내예요.' })
        ).toBe('새 안내예요.')
        expect(stageRetryNotice({})).toBeNull()
        expect(stageRetryNotice(undefined)).toBeNull()
    })

    // Socket 은 같은 reason(no-common-time)으로 두 경우를 보낸다(CQ-13).
    // (가) 고른 시간이 서로 겹치지 않음 (나) 정한 날짜에 남은 시간이 없음(오늘 늦은 밤 등)
    it('시간이 겹치지 않거나 정한 날짜에 남은 시간이 없을 때 둘 다 맞는 안내를 쓴다', () => {
        const noOverlap = stageRetryNotice({
            reason: 'no-common-time',
            message: '모두가 가능한 시간대가 없어요. 날짜를 다시 정할게요.'
        })
        const noneLeft = stageRetryNotice({
            reason: 'no-common-time',
            message:
                '정한 날짜에는 이제 고를 수 있는 시간이 없어요. 날짜를 다시 정할게요.'
        })
        expect(noOverlap).toBe(noneLeft)
        // (나)일 때 '모두가 가능한 시간대가 없다'고만 하면 사실과 다르다. 남은 시간이 없는 경우도 말한다
        expect(noneLeft).toContain('남은 시간이 없어요')
        expect(noneLeft).toContain('모두 되는 시간대가 없거나')
        expect(noneLeft).toContain('날짜를 다시 정할게요')
    })

    it('정한 날짜에 남은 시간이 없다는 reason(no-time-left)은 그 뜻만 말한다', () => {
        const notice = stageRetryNotice({ reason: 'no-time-left' })
        expect(notice).toBe(
            '정한 날짜에는 이제 고를 수 있는 시간이 없어요. 날짜를 다시 정할게요 다시 체크해주세요!'
        )
    })

    it('식당 단계의 검색 실패는 토스트를 띄우지 않는다(CE-06)', () => {
        const data = { reason: 'search-failed', message: '식당을 불러오지…' }
        expect(actionRejectedNotice(data, 'restaurant')).toBeNull()
        // 화면 단계가 아직 안 바뀌었어도 이벤트의 stage 로 숨긴다
        expect(
            actionRejectedNotice({ ...data, stage: 'restaurant' }, 'menu')
        ).toBeNull()
        expect(actionRejectedNotice(data, 'menu')).toBe(
            '식당을 찾지 못했어요. 다시 검색해 주세요.'
        )
    })

    it('소켓 처리 오류는 채팅과 선택을 나눠 안내한다', () => {
        expect(
            actionRejectedNotice({
                reason: 'server-error',
                event: 'chat-message'
            })
        ).toBe('메시지를 보내지 못했어요. 다시 보내 주세요.')
        expect(
            actionRejectedNotice({ reason: 'server-error', event: 'pick-menu' })
        ).toBe('선택을 반영하지 못했어요. 다시 골라 주세요.')
        expect(
            actionRejectedNotice({
                reason: 'server-error',
                event: 'ready-state'
            })
        ).toBe('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.')
    })

    it('invalid는 Socket의 칸별 이유를 쓰고, 없으면 기본 문구', () => {
        expect(
            actionRejectedNotice({
                reason: 'invalid',
                message: '장소 이름은 1–255자로 입력해 주세요.'
            })
        ).toBe('장소 이름은 1–255자로 입력해 주세요.')
        expect(actionRejectedNotice({ reason: 'invalid' })).toBe(
            '입력한 내용이 올바르지 않아요. 다시 확인해 주세요.'
        )
        expect(actionRejectedNotice({ reason: 'locked' })).toBe(
            '모두 준비해서 지금은 바꿀 수 없어요.'
        )
        expect(actionRejectedNotice(undefined)).toBeNull()
    })

    it('방 해산과 저장 실패 문구', () => {
        expect(roomDissolvedNotice({ reason: 'participant-left' })).toBe(
            '함께하던 친구가 나가서 대기실이 닫혔어요.'
        )
        expect(roomDissolvedNotice(undefined)).toBe('대기실이 닫혔어요.')
        expect(meetingSaveFailedNotice({ reason: 'timeout' })).toBe(
            '저장 응답이 늦어요. 잠시 후 다시 준비해 주세요.'
        )
        expect(meetingSaveFailedNotice({ retryable: false })).toBe(
            '지금은 밥약을 저장할 수 없어요. 잠시 후 다시 시도해 주세요.'
        )
        expect(meetingSaveFailedNotice(undefined)).toBe(
            '밥약을 저장하지 못했어요. 식당을 확인하고 다시 준비해 주세요.'
        )
    })
})

describe('연결 거절 구분(CE-29)', () => {
    it('멤버 아님·방 없음·잘못된 토큰은 다시 연결해도 안 된다', () => {
        expect(
            isDeniedConnectError('Forbidden: not a room member', false)
        ).toBe(true)
        expect(isDeniedConnectError('No room found for this user', false)).toBe(
            true
        )
        expect(isDeniedConnectError('Unauthorized: invalid token', false)).toBe(
            true
        )
    })
    it('토큰 만료와 일시적 오류는 다시 연결한다', () => {
        expect(isDeniedConnectError('Unauthorized: invalid token', true)).toBe(
            false
        )
        expect(isDeniedConnectError('xhr poll error', false)).toBe(false)
        expect(isDeniedConnectError(undefined, false)).toBe(false)
    })
})

describe('채팅 값 확인(CE-07)', () => {
    it('오류 본문과 user 없는 값은 채팅으로 보지 않는다', () => {
        expect(isChatPayload({ ok: false, message: 'x' })).toBe(false)
        expect(isChatPayload({ messageId: 1 })).toBe(false)
        expect(isChatPayload(null)).toBe(false)
        expect(isChatPayload({ user: { userId: 'u1' }, text: 'hi' })).toBe(true)
    })
})

describe('동점·무투표 자동 결정 안내(Socket #187)', () => {
    it('다시 고르기 안내에 자동 결정 예고를 붙인다', () => {
        expect(
            stageRetryNotice({
                reason: 'no-votes',
                autoDecideNext: true
            } as never)
        ).toBe(
            `아직 아무도 고르지 않았어요. 하나 이상 골라 주세요. ${AUTO_DECIDE_HINT}`
        )
        expect(
            stageBannerOf({ reason: 'tie', autoDecideNext: true } as never)
        ).toBe(`${TIE_BANNER_COPY} ${AUTO_DECIDE_HINT}`)
    })
    it('표에 없는 reason 이라 서버 문구를 쓸 때는 예고를 덧붙이지 않는다', () => {
        expect(
            stageRetryNotice({
                reason: 'new',
                message:
                    '다시 골라 주세요. 이번에도 못 정하면 자동으로 정해요.',
                autoDecideNext: true
            } as never)
        ).toBe('다시 골라 주세요. 이번에도 못 정하면 자동으로 정해요.')
    })
    it('예고가 없는 옛 서버는 그대로', () => {
        expect(stageBannerOf({ reason: 'tie' })).toBe(TIE_BANNER_COPY)
    })
    it('자동으로 정하면 서버 문구를 배너로, 토스트는 띄우지 않는다', () => {
        const data = {
            decidedBy: 'tie-random',
            message: '동점이라 동점 메뉴 중 하나(초밥)를 무작위로 골랐어요.'
        } as never
        expect(stageBannerOf(data)).toBe(
            '동점이라 동점 메뉴 중 하나(초밥)를 무작위로 골랐어요.'
        )
        expect(stageRetryNotice(data)).toBeNull()
        expect(stageBannerOf({ decidedBy: 'no-vote-default' } as never)).toBe(
            '아무도 고르지 않아서 기본값으로 정했어요.'
        )
    })
    it('식당 단계 마감으로 정하면 문구가 없어도 식당 기준 안내를 보인다', () => {
        expect(
            stageBannerOf({
                decidedBy: 'most-available',
                decidedStage: 'restaurant'
            } as never)
        ).toBe('시간이 지나 준비한 사람 기준으로 식당을 정했어요.')
        expect(
            stageBannerOf({
                decidedBy: 'tie-random',
                decidedStage: 'restaurant'
            } as never)
        ).toBe('시간이 지나 동점 식당 중 하나로 정했어요.')
        // 서버 문구(정한 식당 이름)가 있으면 그것을 먼저
        expect(
            stageBannerOf({
                decidedBy: 'most-available',
                decidedStage: 'restaurant',
                message:
                    '시간이 지나 준비한 사람 기준으로 식당(한솥)을 정했어요.'
            } as never)
        ).toBe('시간이 지나 준비한 사람 기준으로 식당(한솥)을 정했어요.')
        expect(stageBannerOf({ decidedBy: 'new-rule' } as never)).toBe(
            DECIDED_FALLBACK_COPY
        )
    })
})
