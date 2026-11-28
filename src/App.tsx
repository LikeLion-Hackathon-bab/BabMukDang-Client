import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
    LocationSelectionPage,
    HomePage,
    ProfilePage,
    RestaurantPage,
    MatchingPage,
    UploadPage,
    WaitingPage,
    SearchRestaurantPage,
    MeetingPage,
    MenuPage,
    MenuExcludePage,
    LocationVotePage,
    FinishPage,
    TimePage,
    DatePage,
    SendInvitationPage,
    ReadInvitationPage,
    CouponStoragePage,
    NotiStoragePage,
    CommentPage,
    ProfileEditPage,
    BobCheckHistoryPage,
    AllergicMenuPage,
    PreferMenuPage,
    MakeProfilePage,
    StartRegisterPage,
    FinishRegisterPage,
    InvitePage,
    ChallengePage,
    FriendProfilePage
} from '@/pages'
import { Layout, OnboardingLayout, RegisterLayout } from '@/components'
import { register } from '@/lib/serviceWorkerRegistration'
import { MenuRecommendPage } from '@/pages/recommend/MenuRecommendPage'
import { lazy, Suspense, useEffect } from 'react'

// 테스트 페이지는 개발 서버에서만 라우팅하고 운영 번들에는 넣지 않는다.
const GPSPage = import.meta.env.DEV
    ? lazy(() =>
          import('@/pages/test/GPSPage').then(m => ({ default: m.GPSPage }))
      )
    : null
const NotificationPage = import.meta.env.DEV
    ? lazy(() =>
          import('@/pages/test/NotificationPage').then(m => ({
              default: m.NotificationPage
          }))
      )
    : null
const PushNotificationPage = import.meta.env.DEV
    ? lazy(() =>
          import('@/pages/test/PushNotificationPage').then(m => ({
              default: m.PushNotificationPage
          }))
      )
    : null
const TestPage = import.meta.env.DEV
    ? lazy(() =>
          import('@/pages/test/TestPage').then(m => ({ default: m.TestPage }))
      )
    : null

function NotFoundPage() {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-16 pt-100">
            <p className="text-title2-semibold text-black">
                페이지를 찾을 수 없어요.
            </p>
            <Link
                to="/"
                replace
                className="text-body1-medium text-primary-main underline">
                홈으로 가기
            </Link>
        </div>
    )
}

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: 1,
            refetchOnWindowFocus: false
        }
    }
})
function App() {
    useEffect(() => {
        register()
    }, [])
    return (
        <QueryClientProvider client={queryClient}>
            <Router>
                <Routes>
                    <Route element={<Layout />}>
                        {/* 네비게이션 페이지 */}
                        <Route
                            path="/"
                            element={<HomePage />}
                        />
                        <Route
                            path="/profile"
                            element={<ProfilePage />}
                        />
                        <Route
                            path="/meeting"
                            element={<MeetingPage />}
                        />
                        <Route
                            path="/matching"
                            element={<MatchingPage />}
                        />

                        {/* 홈 페이지 */}
                        <Route
                            path="/search-restaurant"
                            element={<SearchRestaurantPage />}
                        />
                        <Route
                            path="/noti"
                            element={<NotiStoragePage />}
                        />
                        <Route
                            path="/recommend"
                            element={<MenuRecommendPage />}
                        />
                        <Route
                            path="/upload"
                            element={<UploadPage />}
                        />
                        <Route
                            path="/post/:postId"
                            element={<CommentPage />}
                        />

                        {/* 매치 페이지 */}
                        <Route
                            path="/send-invitation/:userId"
                            element={<SendInvitationPage />}
                        />
                        <Route
                            path="/read-invitation/:invitationId"
                            element={<ReadInvitationPage />}
                        />

                        {/* 프로필 페이지 */}
                        <Route
                            path="/coupon"
                            element={<CouponStoragePage />}
                        />
                        <Route
                            path="/profile-edit"
                            element={<ProfileEditPage />}
                        />
                        <Route
                            path="/bob-check-history"
                            element={<BobCheckHistoryPage />}
                        />
                        <Route
                            path="/challenge"
                            element={<ChallengePage />}
                        />
                        <Route
                            path="/friend-profile"
                            element={<FriendProfilePage />}
                        />

                        {/* 회원가입 온보딩 페이지 */}
                        <Route element={<RegisterLayout />}>
                            <Route
                                path="/allergic-menu"
                                element={<AllergicMenuPage />}
                            />
                            <Route
                                path="/prefer-menu"
                                element={<PreferMenuPage />}
                            />
                            <Route
                                path="/onboarding"
                                element={<MakeProfilePage />}
                            />
                            <Route
                                path="/login"
                                element={<StartRegisterPage />}
                            />
                            <Route
                                path="/finish-register"
                                element={<FinishRegisterPage />}
                            />
                            <Route
                                path="/invite"
                                element={<InvitePage />}
                            />
                        </Route>

                        {/* 매칭 온보딩 페이지 */}
                        <Route element={<OnboardingLayout />}>
                            {/* Auto-join routes without explicit roomId */}
                            <Route
                                path="/:matchType/waiting"
                                element={<WaitingPage />}
                            />
                            <Route
                                path="/:matchType/location"
                                element={<LocationSelectionPage />}
                            />
                            <Route
                                path="/:matchType/menu"
                                element={<MenuPage />}
                            />
                            <Route
                                path="/:matchType/restaurant"
                                element={<RestaurantPage />}
                            />
                            <Route
                                path="/:matchType/exclude-menu"
                                element={<MenuExcludePage />}
                            />
                            <Route
                                path="/:matchType/location-vote"
                                element={<LocationVotePage />}
                            />
                            <Route
                                path="/:matchType/finish"
                                element={<FinishPage />}
                            />
                            <Route
                                path="/:matchType/time"
                                element={<TimePage />}
                            />
                            <Route
                                path="/:matchType/date"
                                element={<DatePage />}
                            />
                            <Route
                                path="/:matchType/waiting/:roomId"
                                element={<WaitingPage />}
                            />
                            <Route
                                path="/:matchType/location/:roomId"
                                element={<LocationSelectionPage />}
                            />
                            <Route
                                path="/:matchType/menu/:roomId"
                                element={<MenuPage />}
                            />
                            <Route
                                path="/:matchType/restaurant/:roomId"
                                element={<RestaurantPage />}
                            />
                            <Route
                                path="/:matchType/exclude-menu/:roomId"
                                element={<MenuExcludePage />}
                            />
                            <Route
                                path="/:matchType/location-vote/:roomId"
                                element={<LocationVotePage />}
                            />
                            <Route
                                path="/:matchType/finish/:roomId"
                                element={<FinishPage />}
                            />
                            <Route
                                path="/:matchType/time/:roomId"
                                element={<TimePage />}
                            />
                            <Route
                                path="/:matchType/date/:roomId"
                                element={<DatePage />}
                            />
                        </Route>

                        {/* 테스트 페이지: 개발 서버 전용 */}
                        {import.meta.env.DEV &&
                            GPSPage &&
                            NotificationPage &&
                            PushNotificationPage &&
                            TestPage && (
                                <>
                                    <Route
                                        path="/gps"
                                        element={
                                            <Suspense>
                                                <GPSPage />
                                            </Suspense>
                                        }
                                    />
                                    <Route
                                        path="/notifications"
                                        element={
                                            <Suspense>
                                                <NotificationPage />
                                            </Suspense>
                                        }
                                    />
                                    <Route
                                        path="/push"
                                        element={
                                            <Suspense>
                                                <PushNotificationPage />
                                            </Suspense>
                                        }
                                    />
                                    <Route
                                        path="/test"
                                        element={
                                            <Suspense>
                                                <TestPage />
                                            </Suspense>
                                        }
                                    />
                                </>
                            )}
                        <Route
                            path="*"
                            element={<NotFoundPage />}
                        />
                    </Route>
                </Routes>
            </Router>
        </QueryClientProvider>
    )
}

export default App
