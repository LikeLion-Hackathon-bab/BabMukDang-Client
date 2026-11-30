// 새 버전(새 서비스워커)이 자리 잡았는지와, 화면을 옮길 때 새로 불러와도 되는지 정한다.

export const appUpdate = { ready: false }

// 아래 탭(홈·약속·밥약·알림·프로필) 첫 화면. 입력 중인 내용이 없어 새로 불러와도 잃는 게 없다.
// 밥약 조율방(/announcement/..., /invitation/...)이나 글쓰기 같은 화면은 고르지 않는다.
const SAFE_RELOAD_PATHS = new Set([
    '/',
    '/meeting',
    '/matching',
    '/noti',
    '/profile'
])

// fromPath 가 null 이면 이 Layout 이 처음 그려진 것(다른 레이아웃에서 들어옴, 예: 조율방 완료 → /meeting).
// 화면을 옮기며 띄운 안내(차단했어요 등)가 있으면 지워지지 않게 다음 이동으로 미룬다.
export function shouldReloadOnNavigate(
    ready: boolean,
    fromPath: string | null,
    toPath: string,
    noticeShowing = false
): boolean {
    return (
        ready &&
        !noticeShowing &&
        fromPath !== toPath &&
        SAFE_RELOAD_PATHS.has(toPath)
    )
}

// 로그인 화면은 잃을 입력이 없고 안내가 화면에 가려지므로 바로 새로 불러온다.
export function shouldReloadNow(path: string): boolean {
    return path === '/login'
}
