import { logout } from '@/apis/auth'
import { markPendingServerLogout } from '@/apis/client'
import { useAuthStore } from '@/store'

// 서버 로그아웃(refresh 쿠키 지움) 뒤 이 기기 로그인 정보를 지운다.
// 서버에 못 알리면 표시를 남겨 다음에 조용히 다시 로그인되지 않게 한다(본 앱과 같다).
export async function ownerLogout() {
    try {
        await logout()
    } catch {
        markPendingServerLogout()
    }
    useAuthStore.getState().logout()
    window.location.replace('/login')
}
