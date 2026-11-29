import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HomePage } from '@/pages/navigation/HomePage'
import { StartRegisterPage } from '@/pages/register/StartRegisterPage'
import { Layout, OnboardingLayout, RegisterLayout } from '@/components'
import { register } from '@/lib/serviceWorkerRegistration'
import { lazy, Suspense, useEffect, type ComponentType } from 'react'

// 첫 화면(홈·로그인) 밖의 페이지는 경로에 처음 들어갈 때 받는다. 서비스워커가 모든 청크를 미리 캐시하므로
// 설치 뒤에는 네트워크 없이 바로 열린다. 페이지 파일은 이름 있는 export 라 default 로 감싼다.
function lazyPage<K extends string>(
    load: () => Promise<Record<K, ComponentType>>,
    name: K
) {
    return lazy(() => load().then(m => ({ default: m[name] })))
}

const LocationSelectionPage = lazyPage(
    () => import('@/pages/match-onboarding/LocationSelectionPage'),
    'LocationSelectionPage'
)
const ProfilePage = lazyPage(
    () => import('@/pages/navigation/ProfilePage'),
    'ProfilePage'
)
const RestaurantPage = lazyPage(
    () => import('@/pages/match-onboarding/RestaurantPage'),
    'RestaurantPage'
)
const MatchingPage = lazyPage(
    () => import('@/pages/navigation/MatchingPage'),
    'MatchingPage'
)
const UploadPage = lazyPage(
    () => import('@/pages/home/UploadPage'),
    'UploadPage'
)
const WaitingPage = lazyPage(
    () => import('@/pages/match-onboarding/WaitingPage'),
    'WaitingPage'
)
const SearchRestaurantPage = lazyPage(
    () => import('@/pages/home/SearchRestaurantPage'),
    'SearchRestaurantPage'
)
const MeetingPage = lazyPage(
    () => import('@/pages/navigation/MeetingPage'),
    'MeetingPage'
)
const MenuPage = lazyPage(
    () => import('@/pages/match-onboarding/MenuPage'),
    'MenuPage'
)
const MenuExcludePage = lazyPage(
    () => import('@/pages/match-onboarding/MenuExcludePage'),
    'MenuExcludePage'
)
const LocationVotePage = lazyPage(
    () => import('@/pages/match-onboarding/LocationVotePage'),
    'LocationVotePage'
)
const FinishPage = lazyPage(
    () => import('@/pages/match-onboarding/FinishPage'),
    'FinishPage'
)
const TimePage = lazyPage(
    () => import('@/pages/match-onboarding/TimePage'),
    'TimePage'
)
const DatePage = lazyPage(
    () => import('@/pages/match-onboarding/DatePage'),
    'DatePage'
)
const SendInvitationPage = lazyPage(
    () => import('@/pages/match/SendInvitationPage'),
    'SendInvitationPage'
)
const ReadInvitationPage = lazyPage(
    () => import('@/pages/match/ReadInvitationPage'),
    'ReadInvitationPage'
)
const CouponStoragePage = lazyPage(
    () => import('@/pages/profile/CouponStoragePage'),
    'CouponStoragePage'
)
const NotiStoragePage = lazyPage(
    () => import('@/pages/home/NotiStoragePage'),
    'NotiStoragePage'
)
const CommentPage = lazyPage(
    () => import('@/pages/home/CommentPage'),
    'CommentPage'
)
const ProfileEditPage = lazyPage(
    () => import('@/pages/profile/ProfileEditPage'),
    'ProfileEditPage'
)
const BobCheckHistoryPage = lazyPage(
    () => import('@/pages/profile/BobCheckHistoryPage'),
    'BobCheckHistoryPage'
)
const AllergicMenuPage = lazyPage(
    () => import('@/pages/register/AllergicMenuPage'),
    'AllergicMenuPage'
)
const PreferMenuPage = lazyPage(
    () => import('@/pages/register/PreferMenuPage'),
    'PreferMenuPage'
)
const MakeProfilePage = lazyPage(
    () => import('@/pages/register/MakeProfilePage'),
    'MakeProfilePage'
)
const FinishRegisterPage = lazyPage(
    () => import('@/pages/register/FinishRegisterPage'),
    'FinishRegisterPage'
)
const InvitePage = lazyPage(
    () => import('@/pages/register/InvitePage'),
    'InvitePage'
)
const ChallengePage = lazyPage(
    () => import('@/pages/profile/ChallengePage'),
    'ChallengePage'
)
const SettingsPage = lazyPage(
    () => import('@/pages/settings/SettingsPage'),
    'SettingsPage'
)
const WithdrawPage = lazyPage(
    () => import('@/pages/settings/WithdrawPage'),
    'WithdrawPage'
)
const NoticesPage = lazyPage(
    () => import('@/pages/settings/NoticesPage'),
    'NoticesPage'
)
const VersionPage = lazyPage(
    () => import('@/pages/settings/VersionPage'),
    'VersionPage'
)
const InquiryFormPage = lazyPage(
    () => import('@/pages/settings/InquiryFormPage'),
    'InquiryFormPage'
)
const InquiryListPage = lazyPage(
    () => import('@/pages/settings/InquiryListPage'),
    'InquiryListPage'
)
const InquiryDetailPage = lazyPage(
    () => import('@/pages/settings/InquiryDetailPage'),
    'InquiryDetailPage'
)
const DataExportPage = lazyPage(
    () => import('@/pages/settings/DataExportPage'),
    'DataExportPage'
)
const FriendProfilePage = lazyPage(
    () => import('@/pages/profile/FriendProfilePage'),
    'FriendProfilePage'
)
const MenuRecommendPage = lazyPage(
    () => import('@/pages/recommend/MenuRecommendPage'),
    'MenuRecommendPage'
)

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
                <Suspense fallback={null}>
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
                                path="/settings"
                                element={<SettingsPage />}
                            />
                            <Route
                                path="/settings/withdraw"
                                element={<WithdrawPage />}
                            />
                            <Route
                                path="/settings/notices"
                                element={<NoticesPage />}
                            />
                            <Route
                                path="/settings/version"
                                element={<VersionPage />}
                            />
                            <Route
                                path="/settings/inquiries/new"
                                element={<InquiryFormPage />}
                            />
                            <Route
                                path="/settings/inquiries"
                                element={<InquiryListPage />}
                            />
                            <Route
                                path="/settings/inquiries/:id"
                                element={<InquiryDetailPage />}
                            />
                            <Route
                                path="/settings/data-export"
                                element={<DataExportPage />}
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
                </Suspense>
            </Router>
        </QueryClientProvider>
    )
}

export default App
