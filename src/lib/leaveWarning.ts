// 앱이 스스로 다시 여는 경우(세션 만료로 로그인 이동, 다른 계정으로 바뀜, 화면 파일 다시 받기)는
// 작성 중 나가기 경고(useLeaveGuard 의 beforeunload)를 띄우지 않는다. 머물러도 할 수 있는 게 없어서다.
let skipped = false

export function skipLeaveWarning() {
    skipped = true
}

export function leaveWarningSkipped() {
    return skipped
}
