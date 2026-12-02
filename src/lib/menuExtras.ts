// 메뉴 찾기에 더하는 목록. 서버 메뉴 목록(TimeToEat src/main/resources/menu/menus.tsv)과 같은 코드·이름·다른 이름이다.
// 9로 시작하는 메뉴는 CDN categories.json 에 사진이 올라가기 전에도 찾을 수 있게 여기 둔다. menus.tsv 를 바꾸면 같이 고친다.

import type { MenuCategory } from './menuCategories'

export type ExtraMenu = { id: string; name: string; aliases: string[] }

export const EXTRA_MENUS: ExtraMenu[] = [
    {
        id: '91010001',
        name: '와플',
        aliases: ['벨기에와플', '와플아이스크림', 'waffle']
    },
    { id: '91010002', name: '크로플', aliases: ['croffle'] },
    { id: '91010003', name: '크루아상', aliases: ['크로와상', 'croissant'] },
    { id: '91010004', name: '식빵', aliases: ['우유식빵', '빵'] },
    {
        id: '91010005',
        name: '토스트',
        aliases: ['길거리토스트', '계란토스트', 'toast']
    },
    { id: '91010006', name: '베이글', aliases: ['bagel'] },
    { id: '91010007', name: '소금빵', aliases: ['시오빵'] },
    { id: '91010008', name: '단팥빵', aliases: ['팥빵', '빵'] },
    { id: '91010009', name: '크림빵', aliases: ['빵'] },
    { id: '91010010', name: '소보로빵', aliases: ['소보루빵', '빵'] },
    { id: '91010011', name: '도넛', aliases: ['도너츠', '도너스', 'donut'] },
    { id: '91010012', name: '꽈배기', aliases: [] },
    { id: '91010013', name: '머핀', aliases: ['muffin'] },
    { id: '91010014', name: '스콘', aliases: ['scone'] },
    { id: '91010015', name: '바게트', aliases: ['바게뜨', 'baguette'] },
    { id: '91010016', name: '마늘빵', aliases: ['갈릭브레드'] },
    { id: '91010017', name: '프렌치토스트', aliases: ['french toast'] },
    { id: '91010018', name: '팬케이크', aliases: ['핫케이크', 'pancake'] },
    { id: '91010019', name: '붕어빵', aliases: ['잉어빵', '슈크림붕어빵'] },
    { id: '91010020', name: '호떡', aliases: ['씨앗호떡'] },
    { id: '91010021', name: '계란빵', aliases: [] },
    { id: '91010022', name: '에그타르트', aliases: ['egg tart'] },
    { id: '91010023', name: '샌드위치', aliases: ['sandwich'] },
    {
        id: '92010001',
        name: '생크림케이크',
        aliases: ['케이크', '딸기케이크', 'cake']
    },
    { id: '92010002', name: '치즈케이크', aliases: ['케이크', 'cheesecake'] },
    { id: '92010003', name: '초콜릿케이크', aliases: ['초코케이크', '케이크'] },
    { id: '92010004', name: '마카롱', aliases: ['뚱카롱', 'macaron'] },
    { id: '92010005', name: '쿠키', aliases: ['cookie'] },
    { id: '92010006', name: '브라우니', aliases: ['brownie'] },
    { id: '92010007', name: '과일타르트', aliases: ['타르트'] },
    { id: '92010008', name: '티라미수', aliases: ['tiramisu'] },
    { id: '92010009', name: '푸딩', aliases: [] },
    {
        id: '92010010',
        name: '아이스크림',
        aliases: ['젤라또', '소프트아이스크림', 'ice cream']
    },
    { id: '92010011', name: '빙수', aliases: ['망고빙수', '눈꽃빙수', '설빙'] },
    { id: '92010012', name: '팥빙수', aliases: ['빙수'] },
    { id: '92010013', name: '츄러스', aliases: ['추로스', 'churros'] },
    { id: '92010014', name: '탕후루', aliases: [] },
    { id: '92010015', name: '크레페', aliases: ['크레이프', 'crepe'] },
    {
        id: '92010016',
        name: '요거트볼',
        aliases: ['그릭요거트', '요거트', '요구르트']
    },
    {
        id: '92010017',
        name: '아메리카노',
        aliases: ['커피', '아아', '아이스아메리카노', 'coffee']
    },
    {
        id: '92010018',
        name: '카페라테',
        aliases: ['라떼', '카페라떼', '커피', 'latte']
    },
    { id: '92010019', name: '버블티', aliases: ['밀크티', '흑당버블티'] },
    { id: '92010020', name: '과일', aliases: ['과일샐러드'] },
    { id: '93010001', name: '피자', aliases: ['pizza'] },
    {
        id: '93010002',
        name: '햄버거',
        aliases: ['버거', '수제버거', '치즈버거', 'burger']
    },
    { id: '93010003', name: '핫도그', aliases: ['콘도그', 'hotdog'] },
    { id: '93010004', name: '스테이크', aliases: ['steak'] },
    { id: '93010005', name: '리조또', aliases: ['리조토', 'risotto'] },
    { id: '93010006', name: '라자냐', aliases: ['lasagna'] },
    { id: '93010007', name: '감바스', aliases: ['감바스알아히요'] },
    { id: '93010008', name: '로제파스타', aliases: ['로제스파게티', '파스타'] },
    { id: '93010009', name: '타코', aliases: ['taco'] },
    { id: '93010010', name: '부리또', aliases: ['브리또', 'burrito'] },
    { id: '93010011', name: '오믈렛', aliases: ['오믈렛라이스'] },
    {
        id: '93010012',
        name: '브런치플레이트',
        aliases: ['브런치', '잉글리시브렉퍼스트']
    },
    { id: '93010013', name: '필라프', aliases: [] },
    {
        id: '93010014',
        name: '까르보나라',
        aliases: ['카르보나라', 'carbonara']
    },
    { id: '93010015', name: '봉골레파스타', aliases: ['봉골레', 'vongole'] },
    {
        id: '93010016',
        name: '바질페스토파스타',
        aliases: ['바질파스타', '페스토파스타', '제노베제']
    },
    {
        id: '93010017',
        name: '트러플크림파스타',
        aliases: ['트러플파스타', 'truffle pasta']
    },
    { id: '93010018', name: '명란크림파스타', aliases: ['명란파스타'] },
    { id: '93010019', name: '뇨끼', aliases: ['뇨키', 'gnocchi'] },
    {
        id: '93010020',
        name: '마르게리타피자',
        aliases: ['마르게리타', 'margherita']
    },
    {
        id: '93010021',
        name: '페퍼로니피자',
        aliases: ['페퍼로니', 'pepperoni']
    },
    { id: '93010022', name: '고르곤졸라피자', aliases: ['고르곤졸라'] },
    { id: '93010023', name: '화덕피자', aliases: ['나폴리피자'] },
    {
        id: '93010024',
        name: '콤비네이션피자',
        aliases: ['슈프림피자', '콤비네이션']
    },
    {
        id: '93010025',
        name: '함박스테이크',
        aliases: ['함박', '햄버그스테이크']
    },
    { id: '93010026', name: '그라탕', aliases: ['그라탱', 'gratin'] },
    { id: '93010027', name: '빠에야', aliases: ['파에야', 'paella'] },
    {
        id: '94010001',
        name: '삼겹살',
        aliases: ['대패삼겹살', '오겹살', '삼겹', '고기']
    },
    { id: '94010002', name: '목살구이', aliases: ['목살', '고기'] },
    { id: '94010003', name: '항정살', aliases: [] },
    { id: '94010004', name: '차돌박이', aliases: ['차돌'] },
    {
        id: '94010005',
        name: '소고기구이',
        aliases: ['등심', '소고기', '한우', '고기']
    },
    { id: '94010006', name: '양꼬치', aliases: ['양고기', 'lamb skewer'] },
    { id: '94010007', name: '막창구이', aliases: ['막창', '대창'] },
    { id: '94010008', name: '닭발', aliases: ['불닭발'] },
    { id: '94010009', name: '보쌈', aliases: [] },
    { id: '95010001', name: '순대', aliases: ['찹쌀순대'] },
    { id: '95010002', name: '꼬치어묵', aliases: ['오뎅', '어묵', '부산어묵'] },
    { id: '95010003', name: '모둠튀김', aliases: ['튀김'] },
    { id: '95010004', name: '도시락', aliases: ['편의점도시락'] },
    { id: '95010005', name: '컵밥', aliases: [] },
    {
        id: '96010001',
        name: '라멘',
        aliases: ['돈코츠라멘', '일본라멘', 'ramen']
    },
    { id: '96010002', name: '규동', aliases: ['소고기덮밥'] },
    { id: '96010003', name: '가츠동', aliases: ['돈가스덮밥', '카츠동'] },
    { id: '96010004', name: '텐동', aliases: ['튀김덮밥'] },
    { id: '96010005', name: '연어덮밥', aliases: ['사케동'] },
    { id: '96010006', name: '모둠초밥', aliases: ['초밥', '스시', 'sushi'] },
    { id: '96010007', name: '오코노미야키', aliases: [] },
    { id: '96010008', name: '타코야키', aliases: [] },
    { id: '96010009', name: '돈부리', aliases: ['덮밥'] },
    { id: '96010010', name: '샤브샤브', aliases: ['샤브'] },
    { id: '96010011', name: '규카츠', aliases: ['규가츠'] },
    { id: '96010012', name: '히레카츠', aliases: ['히레까스', '안심돈가스'] },
    {
        id: '96010013',
        name: '냉모밀',
        aliases: ['판모밀', '자루소바', '냉소바']
    },
    { id: '96010014', name: '카레우동', aliases: [] },
    { id: '96010015', name: '카츠카레', aliases: ['돈가스카레', '가츠카레'] },
    { id: '96010016', name: '야키소바', aliases: [] },
    { id: '96010017', name: '츠케멘', aliases: [] },
    { id: '96010018', name: '마제소바', aliases: [] },
    { id: '96010019', name: '부타동', aliases: ['돼지고기덮밥'] },
    { id: '96010020', name: '가라아게', aliases: ['카라아게', '일본식닭튀김'] },
    { id: '96010021', name: '카이센동', aliases: ['해산물덮밥'] },
    { id: '96010022', name: '오야코동', aliases: ['닭고기덮밥'] },
    { id: '97010001', name: '마라탕', aliases: ['마라'] },
    { id: '97010002', name: '마라샹궈', aliases: ['마라'] },
    { id: '97010003', name: '꿔바로우', aliases: ['찹쌀탕수육'] },
    { id: '97010004', name: '샤오롱바오', aliases: ['딤섬', '소룡포'] },
    { id: '97010005', name: '훠궈', aliases: [] },
    { id: '97010006', name: '팟타이', aliases: ['pad thai'] },
    { id: '97010007', name: '분짜', aliases: [] },
    { id: '97010008', name: '반미', aliases: [] },
    { id: '97010009', name: '나시고렝', aliases: [] },
    { id: '97010010', name: '똠얌꿍', aliases: [] },
    { id: '97010011', name: '인도커리', aliases: ['커리', '난', '카레'] },
    { id: '97010012', name: '월남쌈', aliases: ['라이스페이퍼'] },
    { id: '97010013', name: '양장피', aliases: [] },
    { id: '98010001', name: '샐러드', aliases: ['salad'] },
    { id: '98010002', name: '닭가슴살샐러드', aliases: ['닭가슴살'] },
    { id: '98010003', name: '포케', aliases: ['포케볼', 'poke'] },
    { id: '98010004', name: '연어샐러드', aliases: [] },
    { id: '98010005', name: '시저샐러드', aliases: ['시저', 'caesar salad'] }
]

/** 원래 목록 메뉴의 다른 이름(짜장면 → 자장면 등). */
export const MENU_ALIASES: Record<string, string[]> = {
    '02011027': ['짜장면'],
    '02011017': ['삼선짜장면'],
    '02011040': ['짜파게티'],
    '10012002': ['후라이드치킨', '프라이드치킨', '치킨'],
    '10012003': ['돈까스', '돈카츠'],
    '10012006': ['치즈돈까스'],
    '07014001': ['계란말이'],
    '05013001': ['계란찜'],
    '05012003': ['수육'],
    '02011012': ['소바'],
    '02011020': ['pho', '베트남쌀국수'],
    '02011023': ['알리오올리오', '파스타'],
    '02011034': ['파스타'],
    '02011035': ['파스타'],
    '01015013': ['카레'],
    '08014001': ['떡볶기', '로제떡볶이'],
    '01016020': ['김밥'],
    '04011003': ['계란국']
}

export type SearchItem = {
    id: string
    name: string
    aliases?: string[]
} & Partial<Pick<MenuCategory, 'aspectRatio' | 'placeholder' | 'images'>>

/** CDN 목록에 다른 이름을 붙이고, 아직 사진이 없는 새 메뉴(menuExtras)를 더한다. */
export function withExtras(list: MenuCategory[]): SearchItem[] {
    const ids = new Set(list.map(m => String(m.id)))
    const extra = new Map(EXTRA_MENUS.map(m => [m.id, m.aliases]))
    return [
        ...list.map(m => ({
            ...m,
            aliases: MENU_ALIASES[m.id] ?? extra.get(m.id) ?? []
        })),
        ...EXTRA_MENUS.filter(m => !ids.has(m.id))
    ]
}
