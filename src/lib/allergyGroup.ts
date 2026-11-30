import { ALLERGY_OPTIONS, FoodOption } from '@/apis/foodCodes'

// 직접 입력한 알레르기 이름이 어느 선택지 묶음에 드는지 찾는다.
// 추천(Socket menu-candidates)은 두 가지로 메뉴를 뺀다. 묶음 코드는 메뉴 재료표로, 직접 입력 글자는 메뉴 이름으로.
// 짬뽕의 새우처럼 이름에 없는 재료는 글자로 못 거르므로 묶음도 같이 고른다. 입력한 글자는 그대로 남긴다.
// 재료표에 메뉴가 없는 과일류는 넣지 않는다(고르면 오히려 덜 걸러진다는 인상을 줌).
// 묶음이 없는 것(메밀·대두·돼지고기·닭고기·쇠고기·토마토·복숭아·오징어·조개류·아황산류)은 글자로만 남긴다.
const GROUP_WORDS: Record<string, string[]> = {
    계란: ['알류', '달걀', '난류', '메추리알', '계란'],
    유제품: ['우유', '치즈', '버터', '요거트', '요구르트', '유당', '생크림'],
    견과류: ['땅콩', '호두', '잣', '아몬드', '캐슈넛', '피스타치오', '견과'],
    갑각류: ['게', '꽃게', '대게', '새우', '랍스터', '가재'],
    생선: ['고등어', '연어', '참치', '어류', '물고기'],
    밀가루: ['밀', '글루텐']
}

const normalize = (s: string) => s.replace(/\s+/g, '')

/** 입력이 선택지 이름이거나 그 묶음에 드는 재료면 그 선택지를 돌려준다. 아니면 undefined. */
export const allergyGroupOf = (
    raw: string,
    options: FoodOption[] = ALLERGY_OPTIONS
): FoodOption | undefined => {
    const word = normalize(raw)
    if (!word) return undefined
    const direct = options.find(o => normalize(o.label) === word)
    if (direct) return direct
    for (const [group, words] of Object.entries(GROUP_WORDS)) {
        if (words.includes(word)) return options.find(o => o.label === group)
    }
    return undefined
}

// 받침이 있으면 앞 조사, 없으면 뒤 조사(한글이 아니면 앞 조사)
export const josa = (word: string, withFinal: string, withoutFinal: string) => {
    const code = word.charCodeAt(word.length - 1) - 0xac00
    if (code < 0 || code > 11171) return withFinal
    return code % 28 === 0 ? withoutFinal : withFinal
}

/** 묶음도 같이 골랐을 때 보여 줄 안내. 이름이 같으면 null. */
export const allergyGroupNotice = (raw: string, group: FoodOption) => {
    const word = raw.trim()
    if (normalize(word) === normalize(group.label)) return null
    return `${word}${josa(word, '을', '를')} 넣고 ${group.label}도 함께 선택했어요.`
}
