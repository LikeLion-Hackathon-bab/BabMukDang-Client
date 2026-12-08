export interface BaseResponse<T> {
    code: number
    message: string
    data: T
}
export interface Menu {
    code: string
    label: string
}
export interface Post {
    targetCount: number
    meetingAt: string //2025-08-08T22:30
    location: string
    message: string
    // E2E-12 승인 후 참여(작성할 때만 보낸다). 생략하면 바로 참여
    approvalRequired?: boolean
}

export type PostRequest = Post
// 공고 수정(PATCH /posts/{id}): 바꿀 칸만 보낸다. version 이 다르면 409
export type PostUpdateRequest = Partial<Post> & { version: number }
export interface PostResponse extends Post {
    postId: number
    author: {
        authorId: number
        name: string
        profileImageUrl: string
    }
    createdAt: string
    // 모집 마감 시각(KST, 오프셋 없음). 새 공고는 createdAt+2h, 다시 모집한 공고는 min(다시 연 시각+2h, meetingAt).
    // 옛 서버에는 없다(contracts/post-status.md).
    expiredAt?: string
    // 지금 목록 응답에는 없다. 오면 수동 마감을 구분하는 데 쓴다(N8).
    // CANCELED: 작성자가 공고를 내림(POST /posts/{id}/cancel). 목록에는 오지 않고 단건 조회에만 온다
    status?: 'OPEN' | 'CLOSED' | 'COMPLETED' | 'CANCELED'
    // 마감 이유. FULL 이면 인원이 다 찬 것(참여자가 모두 나가면 다시 모집할 수 있다)
    closeReason?: 'MANUAL' | 'FULL' | 'EXPIRED' | null
    // 공고 내용 버전. 수정(PATCH)할 때 그대로 보낸다. 옛 서버에는 없다
    version?: number
    participants: {
        // 새 Spring 이 주면 '이미 참여' 판단에 쓴다(14번 A3). 옛 응답에는 없다.
        memberId?: number
        name: string
        profileImageUrl: string
    }[]
    // 새 Spring 이 주면 우선한다(14번 A3)
    joinedByMe?: boolean
    // E2E-12 승인제: true면 참여가 '신청 → 작성자 승인'. 옛 서버에는 없다
    approvalRequired?: boolean
    // 승인제 공고에서 내 신청 상태. 승인되면 participants 에 들어가고 null
    myRequest?: 'PENDING' | 'REJECTED' | null
    // 작성자 본인에게만 대기 신청 수. 다른 사람은 0
    pendingCount?: number
    // 내가 빈자리 알림을 켜 두었는지
    subscribedByMe?: boolean
    // 켜 두었지만 공고가 끝나 더는 알림이 오지 않음
    subscriptionEnded?: boolean
}

// 참여 응답(POST /participate/{id}). 승인제 공고는 PENDING
export interface JoinResult {
    status: 'JOINED' | 'PENDING'
}

// 참가 신청(GET /posts/{id}/requests, 작성자만)
export interface JoinRequest {
    requestId: number
    memberId: number
    name: string
    profileImageUrl?: string | null
    requestedAt: string
    // 작성자가 고를 수 있게 주는 공개 프로필 정보(TimeToEat N-B7). 옛 서버는 주지 않는다
    bio?: string | null
    meetingCount?: number
    friend?: boolean
}

export interface TokenResponse {
    accessToken: string
    // 보안 S2: 새 Spring은 보내지 않는다(HttpOnly 쿠키에만). 옛 서버가 보내도 Client는 읽지 않는다.
    refreshToken?: never
    accessTokenMaxAge: number
}

export interface CommentResponse {
    commentId: number
    authorId: number
    authorUsername: string
    parentCommentId: number
    content: string
    createdAt: string
    profileImageUrl?: string
    distance?: string
    replies?: CommentResponse[]
    // 고친 시각. 고친 적 없으면 null
    editedAt?: string | null
    // 답글이 있어 자리만 남은 지운 댓글. 이때 글쓴이·내용은 비어 있다
    deleted?: boolean
}

// 글 공개 범위. FRIENDS = 친구 공개(기본), PRIVATE = 나만 보기
export type ArticleVisibility = 'FRIENDS' | 'PRIVATE'
export interface ArticleSummaryResponse {
    articleId: number
    authorId: number
    authorUsername: string
    imageUrl: string
    mealDate: string
    mealTime: LocalTime
    // 사용자가 쓴 식당 이름. 식당 없이 올렸거나 이름을 안 썼으면 null
    restaurantName: string | null
    likeCount: number
    commentCount: number
    likedByMe: boolean
    createdAt: string
    expiresAt: string
    taggedMemberIds: number[]
    // 마지막으로 고친 시각. 고친 적 없으면 null(없는 서버면 undefined).
    editedAt?: string | null
    visibility?: ArticleVisibility
}

interface LocalTime {
    hour: number
    minute: number
    second: number
    nano: number
}

interface SortObject {
    empty: boolean
    sorted: boolean
    unsorted: boolean
}

interface PageableObject {
    offset: number
    sort: SortObject
    paged: boolean
    pageNumber: number
    pageSize: number
    unpaged: boolean
}
export interface PageArticleSummaryResponse {
    totalElements: number
    totalPages: number
    first: boolean
    size: number
    content: ArticleSummaryResponse[]
    number: number
    sort: SortObject
    numberOfElements: number
    pageable: PageableObject
    last: boolean
    empty: boolean
}

// 글에 붙인 식당(TimeToEat #485). 카카오 이름·주소·좌표는 저장하지 않는다.
// 보낼 때와 받을 때 같은 모양: 장소 ID·링크, 사용자가 친 검색어, 사용자가 쓴 이름(선택)
export interface RestaurantInfo {
    placeId: string
    placeUrl?: string | null
    query?: string | null
    label?: string | null
}

export interface ArticleDetailResponse {
    articleId: number
    authorId: number
    authorUsername: string
    imageUrl: string
    mealDate: string
    mealTime: LocalTime
    restaurant: RestaurantInfo
    likeCount: number
    commentCount: number
    likedByMe: boolean
    createdAt: string
    expiresAt: string
    // Spring 상세 응답에 추가 제안. 지금은 없다.
    taggedMemberIds?: number[]
    method?: 'ALBUM' | 'CAMERA' | null
    // 글 고치기에 다시 보내는 값. 다른 기기에서 먼저 고쳤으면 409.
    version?: number
    // 마지막으로 고친 시각. 고친 적 없으면 null. "수정됨"을 보인다.
    editedAt?: string | null
    visibility?: ArticleVisibility
    // 내가 홈 피드에서 숨긴 글인지
    hiddenInMyFeed?: boolean
}

// 글 고치기(PUT /articles/{id}). 고친 뒤 모습을 통째로 보낸다(빠진 값 = 없음).
export interface ArticleEditRequest {
    version: number
    imageUrl: string
    // 사진을 바꿀 때만 필요하다
    method?: 'ALBUM' | 'CAMERA'
    mealTime: string
    restaurant: RestaurantInfo | null
    taggedMemberIds: number[]
}

export interface ArticleEditResponse {
    articleId: number
    version: number
    editedAt: string | null
    // true 면 새 사진으로 메뉴 인식을 다시 한다
    photoChanged: boolean
}

export interface ArticlePostRequest {
    imageUrl: string
    method: 'ALBUM' | 'CAMERA'
    mealDate: string
    mealTime: string
    // 식당 없이 올리면 null(집밥·학식 등)
    restaurant: RestaurantInfo | null
    taggedMemberIds: number[]
    camera: boolean
    album: boolean
    visibility?: ArticleVisibility
    // 작성 한 번마다 만드는 값. 응답을 못 받아 다시 보낼 때 같은 값을 보내면 서버가 글을 하나만 만든다.
    idempotencyKey?: string
}
export interface LikePostResponse {
    liked: boolean
    likeCount: number
}

export interface CommentPostRequest {
    content: string
    parentCommentId?: number
}

export interface Onboarding {
    likedCodes: string[]
    dislikedCodes: string[]
    allergyCodes: string[]
}
export type OnboardingPreferenceRequest = Onboarding
export type OnboardingPreferenceResponse = Onboarding

export interface PreferenceSummaryResponse {
    likes: Menu[]
    dislikes: Menu[]
    allergies: Menu[]
}

export interface PreferenceMetaResponse {
    onboardedAt: string
    lastUpdatedAt: string
    revision: number
}

// Friend Meal related DTOs
export interface FriendMealResponse {
    memberId: number
    userName: string
    profileImageUrl: string
    hungry: boolean
    label: string
}

export interface FriendMealFilter {
    filter: 'ALL'
}

export type FriendMealListResponse = BaseResponse<FriendMealResponse[]>
