import { isAxiosError } from 'axios'

// Spring 오류 응답에서 상태·code·message를 꺼낸다. axios 오류가 아니면 모두 undefined.
export function apiErrorOf(error: unknown): {
    status?: number
    code?: string
    message?: string
} {
    if (!isAxiosError(error)) return {}
    const data = error.response?.data as
        | { code?: string; message?: string }
        | undefined
    return {
        status: error.response?.status,
        code: data?.code,
        message: data?.message
    }
}

// Spring ResponseStatusException 사유(합니다체)를 화면 문구(해요체)로 바꾼다.
// 이 오류들은 code가 모두 HTTP_409처럼 같아서 사유 문장으로 나눈다.
// 표에 없는 사유는 화면에 내지 않고 각 화면의 기본 문구를 쓴다.
// 상태 코드는 보지 않고 사유 문장만 본다. 문장이 모두 서로 달라서 겹치지 않는다.
const SPRING_REASON_COPY: Record<string, string> = {
    // 공고 참여(ParticipationTransactionManager, ParticipationAdap, PostLockManager)
    '이미 신청한 공고입니다.': '이미 참여한 공고예요.',
    '마감되었거나 인원이 가득 찬 공고입니다.':
        '모집이 끝났거나 자리가 다 찼어요. 다른 공고를 둘러보세요.',
    '이미 마감되었거나 인원이 가득 찬 공고입니다':
        '모집이 끝났거나 자리가 다 찼어요. 다른 공고를 둘러보세요.',
    '참여 요청이 몰리고 있습니다. 잠시 후 다시 시도해 주세요.':
        '참여하는 사람이 많아요. 잠시 후 다시 시도해 주세요.',
    '자신의 공고에는 신청할 수 없습니다.':
        '내가 올린 공고에는 참여할 수 없어요.',
    // 매칭 취소(RoomLeaveService)
    '작성자는 참여를 취소할 수 없습니다.':
        '내가 올린 공고는 매칭을 취소할 수 없어요. 공고 화면에서 마감해 주세요.',
    '이미 확정된 밥약입니다.':
        '이미 확정된 밥약이에요. 내 밥약에서 확인해 주세요.',
    '이미 확정된 초대입니다.':
        '이미 확정된 밥약이에요. 내 밥약에서 확인해 주세요.',
    '수락된 초대만 취소할 수 있습니다.': '수락한 초대만 취소할 수 있어요.',
    // 공고 마감·삭제(PostCommandService)
    '공고를 마감할 권한이 없습니다.': '내가 올린 공고만 마감할 수 있어요.',
    '공고를 삭제할 권한이 없습니다.': '내가 올린 공고만 삭제할 수 있어요.',
    '이미 마감된 공고입니다.': '이미 마감된 공고예요.',
    '마감된 공고는 삭제할 수 없습니다.': '마감된 공고는 삭제할 수 없어요.',
    '참여자가 있는 공고는 삭제할 수 없습니다.':
        '참여한 친구가 있어서 삭제할 수 없어요. 공고를 마감해 주세요.',
    // 공고 수정·취소(PostEditService, E2E-11)
    '공고를 수정할 권한이 없습니다.': '내가 올린 공고만 수정할 수 있어요.',
    '모집 중인 공고만 수정할 수 있습니다.':
        '모집이 끝난 공고는 수정할 수 없어요.',
    '다른 곳에서 공고가 먼저 수정되었습니다.':
        '다른 곳에서 공고가 먼저 바뀌었어요. 바뀐 내용을 보고 다시 수정해 주세요.',
    '모집 인원은 지금 참여한 인원보다 많아야 합니다.':
        '모집 인원은 지금 참여한 친구 수보다 많아야 해요.',
    '만날 시간이 이미 지났어요. 시간을 다시 골라 주세요.':
        '만날 시간이 이미 지났어요. 시간을 다시 골라 주세요.',
    '공고를 취소할 권한이 없습니다.': '내가 올린 공고만 취소할 수 있어요.',
    '이미 확정된 약속은 공고에서 취소할 수 없습니다.':
        '이미 확정된 약속이에요. 내 밥약에서 확인해 주세요.',
    '취소된 공고입니다.': '작성자가 취소한 공고예요.',
    // 쿠폰 사용(CouponCommandService)
    '이미 사용한 쿠폰입니다.': '이미 사용한 쿠폰이에요.',
    '만료된 쿠폰입니다.': '사용 기간이 지난 쿠폰이에요.',
    '쿠폰을 찾을 수 없습니다.': '이미 없어진 쿠폰이에요.'
}

export function springReasonCopy(error: unknown): string | undefined {
    const { message } = apiErrorOf(error)
    return message ? SPRING_REASON_COPY[message.trim()] : undefined
}
