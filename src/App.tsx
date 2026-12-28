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
import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { lazyPage } from '@/lib/lazyPage'
import { isRegisterPath } from '@/lib/onboardingGuard'
import { QUERY_DEFAULTS } from '@/lib/queryDefaults'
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
const SuspensionAppealPage = lazyPage(
    () => import('@/pages/register/SuspensionAppealPage'),
    'SuspensionAppealPage'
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
const AdminAppealsPage = lazyPage(
    () => import('@/pages/admin/AdminAppealsPage'),
    'AdminAppealsPage'
)
const AdminInquiriesPage = lazyPage(
    () => import('@/pages/admin/AdminInquiriesPage'),
    'AdminInquiriesPage'
)
const AdminInquiryDetailPage = lazyPage(
    () => import('@/pages/admin/AdminInquiryDetailPage'),
    'AdminInquiryDetailPage'
)
const AdminAuditLogsPage = lazyPage(
    () => import('@/pages/admin/AdminAuditLogsPage'),
    'AdminAuditLogsPage'
)
const AdminOwnerApplicationsPage = lazyPage(
    () => import('@/pages/admin/AdminOwnerApplicationsPage'),
    'AdminOwnerApplicationsPage'
)
const AdminOwnerNewsPage = lazyPage(
    () => import('@/pages/admin/AdminOwnerNewsPage'),
    'AdminOwnerNewsPage'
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
// 운영 빌드에서는 import.meta.env.DEV 가 false 로 바뀌어 아래 import() 가 통째로 빠진다.
const DEV_ROUTES: PageRoute[] = import.meta.env.DEV
    ? [
          {
              path: '/gps',
              Page: lazy(() =>
                  import('@/pages/test/GPSPage').then(m => ({
                      default: m.GPSPage
                  }))
              )
          },
          {
              path: '/notifications',
              Page: lazy(() =>
                  import('@/pages/test/NotificationPage').then(m => ({
                      default: m.NotificationPage
                  }))
              )
          },
          {
              path: '/push',
              Page: lazy(() =>
                  import('@/pages/test/PushNotificationPage').then(m => ({
                      default: m.PushNotificationPage
                  }))
              )
          },
          {
              path: '/test',
              Page: lazy(() =>
                  import('@/pages/test/TestPage').then(m => ({
                      default: m.TestPage
                  }))
              )
          }
      ]
    : []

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

const queryClient = new QueryClient({ defaultOptions: QUERY_DEFAULTS })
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

// 주소 표. 주소와 화면 하나씩만 적는다. 그리는 방법은 아래 AppRoutes 한 곳에서 정한다.
type PageRoute = { path: string; Page: ComponentType }

// 하단 내비가 있는 기본 틀(Layout) 안의 화면
const LAYOUT_ROUTES: PageRoute[] = [
    // 네비게이션 페이지
    { path: '/', Page: HomePage },
    { path: '/profile', Page: ProfilePage },
    { path: '/meeting', Page: MeetingPage },
    { path: '/matching', Page: MatchingPage },

    // 홈 페이지
    { path: '/search-restaurant', Page: SearchRestaurantPage },
    { path: '/noti', Page: NotiStoragePage },
    { path: '/recommend', Page: MenuRecommendPage },
    { path: '/recommend/menus', Page: MenuPickPage },
    { path: '/recommend/places', Page: NearbyPlacesPage },
    { path: '/recommend/history', Page: RecommendHistoryPage },
    { path: '/upload', Page: UploadPage },
    { path: '/post/:postId', Page: CommentPage },
    { path: '/post/:postId/edit', Page: EditPostPage },

    // 매치 페이지
    { path: '/send-invitation/:userId', Page: SendInvitationPage },
    { path: '/read-invitation/:invitationId', Page: ReadInvitationPage },
    { path: '/invitation-group/:groupId', Page: GroupInvitationPage },
    { path: '/send-group-invitation', Page: SendInvitationPage },

    // 프로필 페이지
    { path: '/coupon', Page: CouponStoragePage },
    // 가맹점 직원: 손님 쿠폰 사용 코드 확인·승인
    { path: '/merchant', Page: MerchantPage },
    { path: '/settings/notifications', Page: NotificationSettingsPage },
    { path: '/profile-edit', Page: ProfileEditPage },
    { path: '/bob-check-history', Page: BobCheckHistoryPage },
    { path: '/my-stats', Page: MyStatsPage },
    { path: '/credits/menu-photos', Page: MenuPhotoCreditsPage },
    { path: '/challenge', Page: ChallengePage },
    { path: '/terms', Page: TermsPage },
    { path: '/terms/:type', Page: TermsDetailPage },
    { path: '/settings', Page: SettingsPage },
    { path: '/settings/blocks', Page: BlockedMembersPage },
    { path: '/settings/reports', Page: MyReportsPage },

    // 관리자 페이지: 관리자가 아니면(403) 안내만 보인다
    { path: '/admin/reports', Page: AdminReportsPage },
    { path: '/admin/reports/:reportId', Page: AdminReportDetailPage },
    { path: '/admin/audit-logs', Page: AdminAuditLogsPage },
    { path: '/admin/owner-applications', Page: AdminOwnerApplicationsPage },
    { path: '/admin/owner-news', Page: AdminOwnerNewsPage },
    { path: '/admin/suspension-appeals', Page: AdminAppealsPage },
    { path: '/admin/inquiries', Page: AdminInquiriesPage },
    { path: '/admin/inquiries/:id', Page: AdminInquiryDetailPage },
    { path: '/settings/withdraw', Page: WithdrawPage },
    { path: '/settings/notices', Page: NoticesPage },
    { path: '/settings/version', Page: VersionPage },
    { path: '/settings/inquiries/new', Page: InquiryFormPage },
    { path: '/settings/inquiries', Page: InquiryListPage },
    { path: '/settings/inquiries/:id', Page: InquiryDetailPage },
    { path: '/settings/data-export', Page: DataExportPage },
    { path: '/friend-profile', Page: FriendProfilePage },

    // 친구 찾기·친구 요청
    { path: '/members/search', Page: MemberSearchPage },
    { path: '/friends/requests', Page: FriendRequestsPage }
]

// 회원가입 온보딩 페이지(RegisterLayout)
const REGISTER_ROUTES: PageRoute[] = [
    { path: '/allergic-menu', Page: AllergicMenuPage },
    { path: '/prefer-menu', Page: PreferMenuPage },
    { path: '/onboarding/terms', Page: TermsAgreePage },
    { path: '/onboarding', Page: MakeProfilePage },
    { path: '/login', Page: StartRegisterPage },
    { path: '/finish-register', Page: FinishRegisterPage },
    { path: '/invite', Page: InvitePage },
    // 정지된 계정 안내·이의 제기(C-UX14). 로그인 없이 연다
    { path: '/suspended', Page: SuspensionAppealPage }
]

// 매칭 대기실 단계(OnboardingLayout). 단계마다 방 번호 없는 주소(자동 참가)와 있는 주소 두 개를 만든다.
const ONBOARDING_STAGE_PAGES: [stage: string, Page: ComponentType][] = [
    ['waiting', WaitingPage],
    ['location', LocationSelectionPage],
    ['menu', MenuPage],
    ['restaurant', RestaurantPage],
    ['exclude-menu', MenuExcludePage],
    ['location-vote', LocationVotePage],
    ['finish', FinishPage],
    ['time', TimePage],
    ['date', DatePage]
]
const ONBOARDING_ROUTES: PageRoute[] = [
    ...ONBOARDING_STAGE_PAGES.map(([stage, Page]) => ({
        path: `/:matchType/${stage}`,
        Page
    })),
    ...ONBOARDING_STAGE_PAGES.map(([stage, Page]) => ({
        path: `/:matchType/${stage}/:roomId`,
        Page
    }))
]

const renderRoutes = (routes: PageRoute[]) =>
    routes.map(({ path, Page }) => (
        <Route
            key={path}
            path={path}
            element={<Page />}
        />
    ))

// 데이터 라우터로 감싼다(DS-16). 기존 <Routes> 표는 그대로 두고, 작성 중 나가기 확인(useBlocker)을
// 쓰려면 createBrowserRouter 가 필요하다. 모든 주소를 이 한 경로가 받아 아래 표로 넘긴다.
function AppRoutes() {
    return (
        <Suspense fallback={null}>
            <Routes>
                <Route element={<Layout />}>
                    {renderRoutes(LAYOUT_ROUTES)}
                    <Route element={<RegisterLayout />}>
                        {renderRoutes(REGISTER_ROUTES)}
                    </Route>
                    <Route element={<OnboardingLayout />}>
                        {renderRoutes(ONBOARDING_ROUTES)}
                    </Route>
                    {/* 테스트 페이지: 개발 서버 전용 */}
                    {DEV_ROUTES.map(({ path, Page }) => (
                        <Route
                            key={path}
                            path={path}
                            element={
                                <Suspense>
                                    <Page />
                                </Suspense>
                            }
                        />
                    ))}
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
