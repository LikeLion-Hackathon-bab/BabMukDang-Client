export const INVITATION_FILTER_LIST = [
    { key: 'all', label: '전체' },
    { key: 'hungry', label: '배고파' },
    { key: 'full', label: '안 배고파' }
]
export const MEETING_FILTER_LIST = [
    // 탭 이름 '밥약'과 같은 말을 쓴다(DS-8)
    { key: 'recent', label: '예정된 밥약' },
    { key: 'past', label: '지난 밥약' }
]
export const COUPON_FILTER_LIST = [
    { key: 'unused', label: '사용 전' },
    { key: 'used', label: '사용 완료' }
]
// 첫 칩은 '전체'. 분류 하나를 먼저 고르면 다른 분류에 소식이 있어도 "소식이 없어요"가 먼저 보인다(C-QA1)
export const LOCAL_NEWS_FILTER_LIST = [
    { key: 'all', label: '전체' },
    { key: 'school', label: '우리 학교 제휴' },
    { key: 'restaurant', label: '상권 이벤트' },
    { key: 'area', label: '지역 이벤트' }
]
