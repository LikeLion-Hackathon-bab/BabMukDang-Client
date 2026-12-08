export const announcementRouteMap = {
    location: 1,
    'location-vote': 2,
    'exclude-menu': 3,
    menu: 4,
    restaurant: 5
}
export const invitationRouteMap = {
    date: 1,
    time: 2,
    location: 3,
    'location-vote': 4,
    'exclude-menu': 5,
    menu: 6,
    restaurant: 7
}

export const announcementRouteTitleMap = {
    location: '만날 장소를 더 구체화 해봐요.',
    'location-vote': '만날 장소를 정해보아요.',
    'exclude-menu': '최근에 먹은 메뉴예요.\n오늘 빼고 싶은 메뉴를 골라 주세요.',
    menu: '오늘의 메뉴를 골라보아요.',
    restaurant: '만남 장소 근처 맛집 중 골라보아요.'
}

export const invitationRouteTitleMap = {
    date: '만날 날짜를 정해보아요.',
    time: '만날 시간을 정해보아요.',
    location: '만날 장소를 정해보아요.',
    'location-vote': '만날 장소를 정해보아요.',
    'exclude-menu': '최근에 먹은 메뉴예요.\n오늘 빼고 싶은 메뉴를 골라 주세요.',
    menu: '오늘의 메뉴를 골라보아요.',
    restaurant: '만남 장소 근처 맛집 중 골라보아요.'
}

export const announcementRouteDescriptionMap = {
    'exclude-menu':
        '누른 메뉴는 오늘 메뉴 후보에서 빠져요.\n아무것도 안 고르면 모두 괜찮다는 뜻이에요.',
    location:
        '지도에 위치를 클릭하거나, 장소 검색을 통해 장소를 추가 할 수 있어요.\n장소 추가 후 투표해보아요! '
}

export const invitationRouteDescriptionMap = {
    'exclude-menu':
        '누른 메뉴는 오늘 메뉴 후보에서 빠져요.\n아무것도 안 고르면 모두 괜찮다는 뜻이에요.',
    date: '함께 시간을 보낼 수 있는 날짜를 모두 골라 주세요!',
    time: '가능한 시간대를 모두 골라 주세요',
    location:
        '지도에 위치를 클릭하거나, 장소 검색을 통해 장소를 추가 할 수 있어요.\n장소 추가 후 투표해보아요! '
}

export const announcementRouteVoteLimitMap = {
    location: '1인 최대 2개 추가',
    'location-vote': '1인 1투표',
    'exclude-menu': '여러 개 고를 수 있어요',
    // 한 사람 3개까지(Socket menu-limit, lib/roomNotice MENU_PICK_LIMIT)
    menu: '3개까지 고를 수 있어요',
    restaurant: '1인 1투표'
}

export const invitationRouteVoteLimitMap = {
    date: '중복 투표',
    // 시간은 칸을 끌어 여러 개 고른다(TimePage aria-multiselectable). '1인 1투표'는 실제와 달랐다(DS-6)
    time: '여러 칸 고를 수 있어요',
    location: '1인 최대 2개 추가',
    'location-vote': '1인 1투표',
    'exclude-menu': '여러 개 고를 수 있어요',
    // 한 사람 3개까지(Socket menu-limit, lib/roomNotice MENU_PICK_LIMIT)
    menu: '3개까지 고를 수 있어요',
    restaurant: '1인 1투표'
}

// 하단 준비 버튼 이름(시안 1881:13900, 1983:72xx, 1878:65xx). 모르는 단계는 예전 이름을 쓴다
// 대기실 버튼은 채팅방에 들어가지 않고 준비 신호만 보낸다. 채팅은 옆 동그라미 버튼이라 시안의 '채팅방 입장하기'
// 대신 하는 일을 그대로 적는다(DS-5)
export const readyButtonLabelMap: Record<string, string> = {
    waiting: '준비 완료',
    date: '날짜 선택 완료',
    time: '시간 선택 완료',
    location: '장소 추가 완료',
    'location-vote': '장소 선택 완료',
    'exclude-menu': '뺄 메뉴 선택 완료',
    menu: '메뉴 선택 완료',
    restaurant: '식당 선택 완료'
}
export const DEFAULT_READY_BUTTON_LABEL = '선택을 완료할게요'
