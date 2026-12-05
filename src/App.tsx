import {
    createBrowserRouter,
    RouterProvider,
    Routes,
    Route
} from 'react-router-dom'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HomePage } from '@/pages/navigation/HomePage'
import { StartRegisterPage } from '@/pages/register/StartRegisterPage'
import { Layout, RegisterLayout } from '@/components'
import { register } from '@/lib/serviceWorkerRegistration'
import { lazy, Suspense, useEffect } from 'react'
import { lazyPage } from '@/lib/lazyPage'
import { isRegisterPath } from '@/lib/onboardingGuard'
import { EmptyState } from '@/components/shared/EmptyState'

// 첫 화면(홈·로그인) 밖의 페이지는 경로에 처음 들어갈 때 받는다. 서비스워커가 모든 청크를 미리 캐시하므로
// 설치 뒤에는 네트워크 없이 바로 열린다. 페이지 파일은 이름 있는 export 라 default 로 감싼다.
// 매칭 대기실 틀(OnboardingLayout)도 지연 로딩한다. 틀이 소켓 연결(SocketContext·socket.io)을 들고 있어
// 첫 화면(홈·로그인) 묶음에서 빼면 첫 화면이 그만큼 가벼워진다(CQ-7).
// 단계 페이지는 틀이 그려진 뒤에야 요청되므로, 알림·초대 링크로 대기실에 바로 들어오면 틀 → 페이지 순서로 두 번 기다린다.
// 틀을 받기 시작할 때 지금 주소의 단계 페이지도 같이 받기 시작한다. import()는 같은 모듈을 한 번만 받는다.
const onboardingPages = {
    waiting: () => import('@/pages/match-onboarding/WaitingPage'),
    date: () => import('@/pages/match-onboarding/DatePage'),
    time: () => import('@/pages/match-onboarding/TimePage'),
    location: () => import('@/pages/match-onboarding/LocationSelectionPage'),
    'location-vote': () => import('@/pages/match-onboarding/LocationVotePage'),
    'exclude-menu': () => import('@/pages/match-onboarding/MenuExcludePage'),
    menu: () => import('@/pages/match-onboarding/MenuPage'),
    restaurant: () => import('@/pages/match-onboarding/RestaurantPage'),
    finish: () => import('@/pages/match-onboarding/FinishPage')
}
function preloadOnboardingPage(pathname: string) {
    const stage = pathname.split('/')[2]
    if (!Object.prototype.hasOwnProperty.call(onboardingPages, stage)) return
    // 실패해도 여기서는 무시한다. 페이지를 실제로 그릴 때 다시 받고, 그 실패는 기존 처리(preloadError·ErrorBoundary)를 탄다
    onboardingPages[stage as keyof typeof onboardingPages]().catch(() => {})
}
const OnboardingLayout = lazyPage(() => {
    preloadOnboardingPage(window.location.pathname)
    return import('@/components/layout/OnboardingLayout')
}, 'OnboardingLayout')
const LocationSelectionPage = lazyPage(
    onboardingPages.location,
    'LocationSelectionPage'
)
const ProfilePage = lazyPage(
    () => import('@/pages/navigation/ProfilePage'),
    'ProfilePage'
)
const RestaurantPage = lazyPage(onboardingPages.restaurant, 'RestaurantPage')
const MatchingPage = lazyPage(
    () => import('@/pages/navigation/MatchingPage'),
    'MatchingPage'
)
const UploadPage = lazyPage(
    () => import('@/pages/home/UploadPage'),
    'UploadPage'
)
const WaitingPage = lazyPage(onboardingPages.waiting, 'WaitingPage')
const SearchRestaurantPage = lazyPage(
    () => import('@/pages/home/SearchRestaurantPage'),
    'SearchRestaurantPage'
)
const MeetingPage = lazyPage(
    () => import('@/pages/navigation/MeetingPage'),
    'MeetingPage'
)
const MenuPage = lazyPage(onboardingPages.menu, 'MenuPage')
const MenuExcludePage = lazyPage(
    onboardingPages['exclude-menu'],
    'MenuExcludePage'
)
const LocationVotePage = lazyPage(
    onboardingPages['location-vote'],
    'LocationVotePage'
)
const FinishPage = lazyPage(onboardingPages.finish, 'FinishPage')
const TimePage = lazyPage(onboardingPages.time, 'TimePage')
const DatePage = lazyPage(onboardingPages.date, 'DatePage')
const SendInvitationPage = lazyPage(
    () => import('@/pages/match/SendInvitationPage'),
    'SendInvitationPage'
)
const ReadInvitationPage = lazyPage(
    () => import('@/pages/match/ReadInvitationPage'),
    'ReadInvitationPage'
)
const NotificationSettingsPage = lazyPage(
    () => import('@/pages/settings/NotificationSettingsPage'),
    'NotificationSettingsPage'
)
const MerchantPage = lazyPage(
    () => import('@/pages/merchant/MerchantPage'),
    'MerchantPage'
)
const GroupInvitationPage = lazyPage(
    () => import('@/pages/match/GroupInvitationPage'),
    'GroupInvitationPage'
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
const EditPostPage = lazyPage(
    () => import('@/pages/home/EditPostPage'),
    'EditPostPage'
)
const ProfileEditPage = lazyPage(
    () => import('@/pages/profile/ProfileEditPage'),
    'ProfileEditPage'
)
const MenuPhotoCreditsPage = lazyPage(
    () => import('@/pages/profile/MenuPhotoCreditsPage'),
    'MenuPhotoCreditsPage'
)
const BobCheckHistoryPage = lazyPage(
    () => import('@/pages/profile/BobCheckHistoryPage'),
    'BobCheckHistoryPage'
)
const MyStatsPage = lazyPage(
    () => import('@/pages/profile/MyStatsPage'),
    'MyStatsPage'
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
const TermsAgreePage = lazyPage(
    () => import('@/pages/register/TermsAgreePage'),
    'TermsAgreePage'
)
const TermsPage = lazyPage(() => import('@/pages/terms/TermsPage'), 'TermsPage')
const TermsDetailPage = lazyPage(
    () => import('@/pages/terms/TermsDetailPage'),
    'TermsDetailPage'
)
const ChallengePage = lazyPage(
    () => import('@/pages/profile/ChallengePage'),
    'ChallengePage'
)
const SettingsPage = lazyPage(
    () => import('@/pages/settings/SettingsPage'),
    'SettingsPage'
)
const BlockedMembersPage = lazyPage(
    () => import('@/pages/settings/BlockedMembersPage'),
    'BlockedMembersPage'
)
const MyReportsPage = lazyPage(
    () => import('@/pages/settings/MyReportsPage'),
    'MyReportsPage'
)
const AdminReportsPage = lazyPage(
    () => import('@/pages/admin/AdminReportsPage'),
    'AdminReportsPage'
)
const AdminReportDetailPage = lazyPage(
    () => import('@/pages/admin/AdminReportDetailPage'),
    'AdminReportDetailPage'
)
const AdminAuditLogsPage = lazyPage(
    () => import('@/pages/admin/AdminAuditLogsPage'),
    'AdminAuditLogsPage'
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
const MemberSearchPage = lazyPage(
    () => import('@/pages/friends/MemberSearchPage'),
    'MemberSearchPage'
)
const FriendRequestsPage = lazyPage(
    () => import('@/pages/friends/FriendRequestsPage'),
    'FriendRequestsPage'
)
const MenuRecommendPage = lazyPage(
    () => import('@/pages/recommend/MenuRecommendPage'),
    'MenuRecommendPage'
)
const MenuPickPage = lazyPage(
    () => import('@/pages/recommend/MenuPickPage'),
    'MenuPickPage'
)
const NearbyPlacesPage = lazyPage(
    () => import('@/pages/recommend/NearbyPlacesPage'),
    'NearbyPlacesPage'
)
const RecommendHistoryPage = lazyPage(
    () => import('@/pages/recommend/RecommendHistoryPage'),
    'RecommendHistoryPage'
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
    // 공통 빈 화면 모양(DS-20). 밑줄 글자 대신 버튼으로 홈에 간다
    return (
        <EmptyState
            icon="dish"
            className="h-full justify-center"
            title="페이지를 찾을 수 없어요."
            description="주소가 바뀌었거나 지워진 화면이에요."
            action={{ label: '홈으로 가기', to: '/', replace: true }}
        />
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
// 하단 탭 화면(홈은 첫 묶음에 있다). 처음 누를 때 청크를 받느라 0.8~1초 반응이 없던 것을 막는다(PF-04).
const TAB_PAGES = [MatchingPage, MeetingPage, ProfilePage]

// 첫 화면을 다 받고 조금 뒤 한가해지면 탭 화면 코드를 미리 받는다(약 gz 40KB).
// 바로 받으면 지금 화면의 청크·데이터·글꼴과 대역을 나눠 오히려 첫 화면이 늦어진다(측정: 내용이 1.2초 늦음).
// 그래서 load 뒤 3초를 두고, 그다음 한가한 때(requestIdleCallback)에 받는다.
// 로그인·가입 화면에서는 탭으로 갈 일이 없어 받지 않고, 데이터 절약 모드에서도 받지 않는다.
const PRELOAD_DELAY_MS = 3000
function preloadTabPagesWhenIdle() {
    const conn = (
        navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection
    if (conn?.saveData) return () => {}
    let timer = 0
    let idle = 0
    const run = () => {
        if (isRegisterPath(window.location.pathname)) return
        TAB_PAGES.forEach(p => p.preload())
    }
    const schedule = () => {
        timer = window.setTimeout(() => {
            if (typeof window.requestIdleCallback === 'function')
                idle = window.requestIdleCallback(run, { timeout: 3000 })
            else run()
        }, PRELOAD_DELAY_MS)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
        window.removeEventListener('load', schedule)
        window.clearTimeout(timer)
        if (idle) window.cancelIdleCallback(idle)
    }
}

// 데이터 라우터로 감싼다(DS-16). 기존 <Routes> 표는 그대로 두고, 작성 중 나가기 확인(useBlocker)을
// 쓰려면 createBrowserRouter 가 필요하다. 모든 주소를 이 한 경로가 받아 아래 표로 넘긴다.
function AppRoutes() {
    return (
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
                        path="/recommend/menus"
                        element={<MenuPickPage />}
                    />
                    <Route
                        path="/recommend/places"
                        element={<NearbyPlacesPage />}
                    />
                    <Route
                        path="/recommend/history"
                        element={<RecommendHistoryPage />}
                    />
                    <Route
                        path="/upload"
                        element={<UploadPage />}
                    />
                    <Route
                        path="/post/:postId"
                        element={<CommentPage />}
                    />
                    <Route
                        path="/post/:postId/edit"
                        element={<EditPostPage />}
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
                    <Route
                        path="/invitation-group/:groupId"
                        element={<GroupInvitationPage />}
                    />
                    <Route
                        path="/send-group-invitation"
                        element={<SendInvitationPage />}
                    />

                    {/* 프로필 페이지 */}
                    <Route
                        path="/coupon"
                        element={<CouponStoragePage />}
                    />
                    {/* 가맹점 직원: 손님 쿠폰 사용 코드 확인·승인 */}
                    <Route
                        path="/merchant"
                        element={<MerchantPage />}
                    />
                    <Route
                        path="/settings/notifications"
                        element={<NotificationSettingsPage />}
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
                        path="/my-stats"
                        element={<MyStatsPage />}
                    />
                    <Route
                        path="/credits/menu-photos"
                        element={<MenuPhotoCreditsPage />}
                    />
                    <Route
                        path="/challenge"
                        element={<ChallengePage />}
                    />
                    <Route
                        path="/terms"
                        element={<TermsPage />}
                    />
                    <Route
                        path="/terms/:type"
                        element={<TermsDetailPage />}
                    />
                    <Route
                        path="/settings"
                        element={<SettingsPage />}
                    />
                    <Route
                        path="/settings/blocks"
                        element={<BlockedMembersPage />}
                    />
                    <Route
                        path="/settings/reports"
                        element={<MyReportsPage />}
                    />

                    {/* 관리자 페이지: 관리자가 아니면(403) 안내만 보인다 */}
                    <Route
                        path="/admin/reports"
                        element={<AdminReportsPage />}
                    />
                    <Route
                        path="/admin/reports/:reportId"
                        element={<AdminReportDetailPage />}
                    />
                    <Route
                        path="/admin/audit-logs"
                        element={<AdminAuditLogsPage />}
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

                    {/* 친구 찾기·친구 요청 */}
                    <Route
                        path="/members/search"
                        element={<MemberSearchPage />}
                    />
                    <Route
                        path="/friends/requests"
                        element={<FriendRequestsPage />}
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
                            path="/onboarding/terms"
                            element={<TermsAgreePage />}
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
    )
}

// 데이터 라우터는 렌더 오류를 자기 기본 화면(개발자용 'Unexpected Application Error')으로 잡는다.
// 전처럼 앱 복구 화면이 뜨도록 라우터 안쪽에도 같은 ErrorBoundary 를 둔다.
const router = createBrowserRouter([
    {
        path: '*',
        element: (
            <ErrorBoundary>
                <AppRoutes />
            </ErrorBoundary>
        )
    }
])

function App() {
    useEffect(() => {
        register()
    }, [])
    useEffect(() => preloadTabPagesWhenIdle(), [])
    return (
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>
    )
}

export default App
