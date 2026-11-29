// 설정 > 공지사항. 서버 공지 기능이 생기기 전까지 앱에 함께 싣는 정적 목록이다. 최신이 위.
export interface Notice {
    id: string
    title: string
    /** YYYY-MM-DD */
    date: string
    body: string
}

export const NOTICES: Notice[] = [
    {
        id: '2026-11-service-intro',
        title: '밥먹댕을 소개해요',
        date: '2026-11-29',
        body: [
            '밥먹댕은 친구와 즉흥적으로 밥 약속을 잡는 서비스예요.',
            '지금 같이 밥 먹을 친구를 찾는 공고를 올리거나 친구에게 초대를 보내고, 모인 사람들과 메뉴·장소·시간을 정해 밥약을 확정할 수 있어요.',
            '먹은 밥은 사진으로 식사 인증을 남기고 함께 먹은 친구를 태그할 수 있어요.',
            '궁금한 점이나 불편한 점은 설정 > 문의하기로 알려 주세요.'
        ].join('\n\n')
    }
]
