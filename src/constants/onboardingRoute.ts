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

// 단계 제목·설명·투표 규칙 문구(DW4-2·DW4-8, C-UX8). 제목은 "~해 봐요"로, 마침표 없이 쓴다.
// 규칙 라벨은 기호(1인 1투표) 대신 문장으로, 모바일이라 "클릭" 대신 "누르다"를 쓴다
export const announcementRouteTitleMap = {
    location: '만날 장소 후보를 올려 봐요',
    'location-vote': '만날 장소를 정해 봐요',
    'exclude-menu': '최근에 먹은 메뉴예요.\n오늘 빼고 싶은 메뉴를 골라 주세요.',
    menu: '오늘 메뉴를 골라 봐요',
    restaurant: '만날 장소 근처 식당을 골라 봐요'
}

export const invitationRouteTitleMap = {
    date: '만날 날짜를 정해 봐요',
    time: '만날 시간을 정해 봐요',
    location: '만날 장소 후보를 올려 봐요',
    'location-vote': '만날 장소를 정해 봐요',
    'exclude-menu': '최근에 먹은 메뉴예요.\n오늘 빼고 싶은 메뉴를 골라 주세요.',
    menu: '오늘 메뉴를 골라 봐요',
    restaurant: '만날 장소 근처 식당을 골라 봐요'
}

export const announcementRouteDescriptionMap = {
    'exclude-menu':
        '누른 메뉴는 오늘 메뉴 후보에서 빠져요.\n아무것도 안 고르면 모두 괜찮다는 뜻이에요.',
    location:
        '지도를 누르거나 검색해서 장소를 추가할 수 있어요.\n다 올리면 다음 단계에서 투표해요.'
}

export const invitationRouteDescriptionMap = {
    'exclude-menu':
        '누른 메뉴는 오늘 메뉴 후보에서 빠져요.\n아무것도 안 고르면 모두 괜찮다는 뜻이에요.',
    date: '만날 수 있는 날짜를 모두 골라 주세요.',
    time: '만날 수 있는 시간을 모두 골라 주세요.',
    location:
        '지도를 누르거나 검색해서 장소를 추가할 수 있어요.\n다 올리면 다음 단계에서 투표해요.'
}

export const announcementRouteVoteLimitMap = {
    location: '2개까지 추가할 수 있어요',
    'location-vote': '하나만 고를 수 있어요',
    'exclude-menu': '여러 개 고를 수 있어요',
    // 한 사람 3개까지(Socket menu-limit, lib/roomNotice MENU_PICK_LIMIT)
    menu: '3개까지 고를 수 있어요',
    restaurant: '하나만 고를 수 있어요'
}

export const invitationRouteVoteLimitMap = {
    date: '여러 날 고를 수 있어요',
    // 시간은 칸을 끌어 여러 개 고른다(TimePage aria-multiselectable). '하나만 고를 수 있어요'는 실제와 달랐다(DS-6)
    time: '여러 칸 고를 수 있어요',
    location: '2개까지 추가할 수 있어요',
    'location-vote': '하나만 고를 수 있어요',
    'exclude-menu': '여러 개 고를 수 있어요',
    // 한 사람 3개까지(Socket menu-limit, lib/roomNotice MENU_PICK_LIMIT)
    menu: '3개까지 고를 수 있어요',
    restaurant: '하나만 고를 수 있어요'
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
