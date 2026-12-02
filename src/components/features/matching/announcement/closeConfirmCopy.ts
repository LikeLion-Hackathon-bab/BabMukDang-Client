// 직접 마감 확인창 문구(TimeToEat#478). 대기 중인 승인제 신청은 서버가 닫고 마감 안내를 보낸다
export function closeConfirmCopy(joined: number, pending: number) {
    const lines = [
        `참여한 친구 ${joined}명과 바로 약속 조율을 시작해요.`,
        '마감하면 더는 참가 신청을 받지 않아요.'
    ]
    if (pending > 0)
        lines.push(`기다리는 신청 ${pending}건에는 마감 안내가 가요.`)
    return lines.join('\n')
}
