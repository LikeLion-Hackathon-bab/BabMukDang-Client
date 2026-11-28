import { Link } from 'react-router-dom'

// 홈 진입점(후속 시안 3749 "오늘은 [ ] 어때요?"). 배치는 client-home.patch 에서 HomePage 에 넣는다.
export function HomeRecommendBanner() {
    return (
        <Link
            to="/recommend"
            className="rounded-12 bg-primary-100 mx-20 mb-16 flex items-center justify-between px-16 py-12">
            <span className="text-body2-semibold text-gray-7">
                오늘은 뭐 먹을까요?
            </span>
            <span className="text-caption-medium text-primary-main">
                AI 메뉴 추천 보기
            </span>
        </Link>
    )
}
