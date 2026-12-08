// 추천 화면들이 같이 쓰는 버튼 모양. 누르는 영역은 44px 이상.
export const primaryAction =
    'rounded-12 bg-primary-main text-body1-semibold flex min-h-48 w-full items-center justify-center px-16 py-12 text-center text-white disabled:opacity-50'
// 화면 아래 행동 버튼 묶음에서 주 버튼과 나란히 쓰는 보조 버튼. 높이·글씨는 주 버튼과 같고 테두리만 다르다.
export const secondaryLargeAction =
    'rounded-12 border-gray-2 text-body1-semibold text-gray-7 flex min-h-48 w-full items-center justify-center border bg-white px-16 py-12 text-center disabled:opacity-50'
// 목록 안이나 안내 상자 안의 작은 보조 버튼.
export const secondaryAction =
    'rounded-12 border-gray-2 text-body2-semibold text-gray-7 flex min-h-44 items-center justify-center border bg-white px-12 py-10 text-center disabled:opacity-50'

export const placesPath = (menu?: string) =>
    menu?.trim()
        ? `/recommend/places?menu=${encodeURIComponent(menu.trim())}`
        : '/recommend/places'

// 추천 결과 쿼리 키. 프로필(취향) 저장 뒤에는 ['menu-recommendation'] 전체를 무효화한다.
export const recommendationKey = (mode: 'EXCLUDE' | 'PENALIZE') =>
    ['menu-recommendation', 'me', mode] as const
