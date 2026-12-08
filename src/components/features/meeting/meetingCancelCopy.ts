export type Action = 'cancel' | 'leave'

export type Copy = {
    button: string
    title: string
    body: string
    keep: string
    pending: string
}

/**
 * 확인 창 문구(D-12). 서버 규칙(#331·#441)과 맞춘다. 개체 이름은 탭과 같은 '밥약'(DW4-4, C-UX5).
 * - 취소: 약속을 만든 사람(2명 초대는 둘 다)만. 모두의 약속이 취소된다. 3명 이상이면 몇 명에게 영향이 가는지 숫자로 알린다.
 * - 빠지기: 나만 빠지고 약속은 남은 사람끼리 그대로 간다. 만든 사람만 남으면 그때 취소된다.
 */
export function cancelCopy(action: Action, participantCount: number): Copy {
    if (action === 'leave')
        return {
            button: '밥약에서 빠지기',
            title: '밥약에서 빠질까요?',
            body: '나만 빠지고 밥약은 남은 사람끼리 그대로 진행돼요. 남은 사람에게 알림이 가고, 다시 들어올 수 없어요. 밥약을 만든 사람만 남으면 밥약이 취소돼요.',
            keep: '그대로 두기',
            pending: '빠지는 중…'
        }
    const others = Math.max(participantCount - 1, 1)
    return {
        button: '밥약 취소하기',
        title: '밥약을 취소할까요?',
        body:
            others >= 2
                ? `함께하는 ${others}명 모두의 밥약이 취소되고 취소 알림이 가요. 취소한 밥약은 되돌릴 수 없어요.`
                : '함께하는 친구에게 취소 알림이 가요. 취소한 밥약은 되돌릴 수 없어요.',
        keep: '그대로 두기',
        pending: '취소하는 중…'
    }
}
