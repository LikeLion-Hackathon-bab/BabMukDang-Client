import { Link } from 'react-router-dom'

import type { MenuPick } from '@/lib/pullRefresh'

// 홈 진입점(후속 시안 3749 "오늘은 [ ] 어때요?"). 배치는 client-home.patch 에서 HomePage 에 넣는다.
// 자리는 홈 시안 1060:14145 의 위쪽 배너와 같게: 머리 아래 16, 글 목록까지 24.
// 좌우 20 은 main 의 px-20 이 이미 주므로 여기서 더 주지 않는다(HB-01).
// 당겨서 새로고침으로 고른 메뉴가 있으면 시안의 [ ] 자리에 넣는다(C-PTR1).
export function HomeRecommendBanner({
    menu,
    meal
}: {
    menu?: MenuPick | null
    meal?: string
}) {
    return (
        <Link
            to="/recommend"
            className="rounded-12 bg-primary-100 mt-16 mb-24 flex items-center justify-between gap-8 px-16 py-12">
            <span className="text-body2-semibold text-gray-7 min-w-0 truncate">
                {menu ? (
                    <>
                        오늘 {meal ?? ''}
                        {meal ? '은 ' : ''}
                        <span className="text-primary-700">
                            {menu.name}
                        </span>{' '}
                        어때요?
                    </>
                ) : (
                    '오늘은 뭐 먹을까요?'
                )}
            </span>
            <span className="text-caption-medium text-primary-700 shrink-0">
                AI 메뉴 추천 보기
            </span>
        </Link>
    )
}
