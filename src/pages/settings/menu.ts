// 설정 화면(/settings) 목록. 새 항목은 이 배열에만 더한다(기능마다 따로 만든 화면을 여기서 연결).
// section 순서는 SETTINGS_SECTIONS 를 따른다.
export const SETTINGS_SECTIONS = [
    '알림',
    '개인정보·보안',
    '서비스 정보',
    '관리자',
    '계정'
] as const
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

export interface SettingsMenuItem {
    key: string
    section: SettingsSection
    label: string
    to: string
    /** 위험한 동작(탈퇴 등)은 빨간 글자로 */
    danger?: boolean
    /** GET /admin/me 가 200일 때만 보인다(403이면 숨김) */
    adminOnly?: boolean
}

export const SETTINGS_MENU: SettingsMenuItem[] = [
    {
        key: 'notifications',
        section: '알림',
        label: '알림 설정',
        to: '/settings/notifications'
    },
    {
        key: 'blocks',
        section: '개인정보·보안',
        label: '차단한 회원',
        to: '/settings/blocks'
    },
    {
        key: 'reports',
        section: '개인정보·보안',
        label: '내 신고 내역',
        to: '/settings/reports'
    },
    {
        key: 'admin',
        section: '관리자',
        label: '신고 관리',
        to: '/admin/reports',
        adminOnly: true
    },
    // /terms 화면은 약관 동의 PR(#162)에 있다
    {
        key: 'terms',
        section: '서비스 정보',
        label: '약관 및 동의',
        to: '/terms'
    },
    // 메뉴 사진 대부분이 CC BY·CC BY-SA 라 작가·라이선스를 밝히는 화면
    {
        key: 'menu-photo-credits',
        section: '서비스 정보',
        label: '메뉴 사진 출처',
        to: '/credits/menu-photos'
    },
    {
        key: 'withdraw',
        section: '계정',
        label: '회원 탈퇴',
        to: '/settings/withdraw',
        danger: true
    },
    // 고객 지원(C-SUP1)
    {
        key: 'notices',
        section: '서비스 정보',
        label: '공지사항',
        to: '/settings/notices'
    },
    {
        key: 'inquiry-new',
        section: '서비스 정보',
        label: '문의하기',
        to: '/settings/inquiries/new'
    },
    {
        key: 'inquiries',
        section: '서비스 정보',
        label: '내 문의 내역',
        to: '/settings/inquiries'
    },
    {
        key: 'version',
        section: '서비스 정보',
        label: '버전 정보',
        to: '/settings/version'
    },
    {
        key: 'data-export',
        section: '개인정보·보안',
        label: '내 정보 내려받기',
        to: '/settings/data-export'
    }
]
