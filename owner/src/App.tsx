import { useEffect, useState } from 'react'
import {
    BrowserRouter,
    Navigate,
    Outlet,
    Route,
    Routes
} from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { restoreSession } from '@/apis/client'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { useAuthStore } from '@/store'
import { OwnerLayout } from '@owner/components/OwnerLayout'
import { UpdateBanner } from '@owner/components/UpdateBanner'
import { ownerErrorMessage } from '@owner/lib/ownerErrors'
import { useOwnerMe } from '@owner/query'
import { ApplyPage } from '@owner/pages/ApplyPage'
import { CouponPage } from '@owner/pages/CouponPage'
import { HomePage } from '@owner/pages/HomePage'
import { InquiryPage } from '@owner/pages/InquiryPage'
import { LoginPage } from '@owner/pages/LoginPage'
import { MerchantEditPage } from '@owner/pages/MerchantEditPage'
import { NewsEditPage } from '@owner/pages/NewsEditPage'
import { ShopPage } from '@owner/pages/ShopPage'
import { StatusPage } from '@owner/pages/StatusPage'

// 로그인했는지 확인한다. 카카오 로그인에서 막 돌아왔으면 refresh 쿠키로 토큰을 받는다.
// 쿠키가 없거나 무효면 client.ts 가 /login 으로 보낸다.
export function SessionGate() {
    const token = useAuthStore(s => s.accessToken)
    const [state, setState] = useState<'checking' | 'ok' | 'error'>(
        token ? 'ok' : 'checking'
    )
    const [attempt, setAttempt] = useState(0)
    useEffect(() => {
        if (useAuthStore.getState().accessToken) {
            setState('ok')
            return
        }
        let alive = true
        setState('checking')
        restoreSession()
            .then(() => alive && setState('ok'))
            .catch(() => alive && setState('error'))
        return () => {
            alive = false
        }
    }, [attempt])
    if (state === 'ok') return <Outlet />
    if (state === 'checking') return <LoadingText text="로그인 확인 중…" />
    return (
        <LoadError
            text="로그인을 확인하지 못했어요."
            onRetry={() => setAttempt(a => a + 1)}
        />
    )
}

// 승인된 사장님만 들어간다. 신청 전이면 신청 화면, 확인 중·반려·정지면 상태 화면.
export function ApprovedGate() {
    const me = useOwnerMe()
    if (me.isPending) return <LoadingText text="불러오는 중…" />
    if (me.isError)
        return (
            <LoadError
                text={ownerErrorMessage(
                    me.error,
                    '내 정보를 불러오지 못했어요.'
                )}
                onRetry={() => void me.refetch()}
            />
        )
    if (me.data.state === 'NONE')
        return (
            <Navigate
                to="/apply"
                replace
            />
        )
    if (me.data.state !== 'APPROVED')
        return (
            <StatusPage
                me={me.data}
                onRefresh={() => void me.refetch()}
            />
        )
    return <Outlet />
}

export function OwnerRoutes() {
    return (
        <Routes>
            <Route
                path="/login"
                element={<LoginPage />}
            />
            <Route element={<SessionGate />}>
                <Route
                    path="/apply"
                    element={<ApplyPage />}
                />
                <Route
                    path="/inquiry"
                    element={<InquiryPage />}
                />
                <Route element={<ApprovedGate />}>
                    <Route element={<OwnerLayout />}>
                        <Route
                            index
                            element={<HomePage />}
                        />
                        <Route
                            path="/coupon"
                            element={<CouponPage />}
                        />
                        <Route
                            path="/shop"
                            element={<ShopPage />}
                        />
                        <Route
                            path="/shop/edit"
                            element={<MerchantEditPage />}
                        />
                        <Route
                            path="/news/new"
                            element={<NewsEditPage />}
                        />
                        <Route
                            path="/news/:id"
                            element={<NewsEditPage />}
                        />
                    </Route>
                </Route>
            </Route>
            <Route
                path="*"
                element={
                    <Navigate
                        to="/"
                        replace
                    />
                }
            />
        </Routes>
    )
}

const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } }
})

export default function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <UpdateBanner />
                <OwnerRoutes />
            </BrowserRouter>
        </QueryClientProvider>
    )
}
