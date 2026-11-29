import { ALLERGY_OPTIONS, FoodOption } from '@/apis/foodCodes'

// 직접 입력한 알레르기 이름을 선택지 묶음으로 바꾼다.
// 추천에서 메뉴를 빼는 기준은 묶음 코드(계란·유제품·과일류·견과류·갑각류·생선·밀가루)다.
// 직접 입력 글자는 메뉴 이름에 그 글자가 있을 때만 걸러져서, 짬뽕의 새우처럼 이름에 없는 재료는 놓친다.
// 그래서 식약처 알레르기 표시 대상 이름을 쓰면 해당 묶음을 같이 고른다.
// 묶음이 없는 것(메밀·대두·돼지고기·닭고기·쇠고기·토마토·오징어·조개류·아황산류)은 직접 입력으로 남긴다.
const GROUP_WORDS: Record<string, string[]> = {
    계란: ['알류', '달걀', '난류', '메추리알', '계란'],
    유제품: ['우유', '치즈', '버터', '요거트', '요구르트', '유당', '생크림'],
    견과류: ['땅콩', '호두', '잣', '아몬드', '캐슈넛', '피스타치오', '견과'],
    갑각류: ['게', '꽃게', '대게', '새우', '랍스터', '가재'],
    생선: ['고등어', '연어', '참치', '어류', '물고기'],
    밀가루: ['밀', '글루텐'],
    과일류: ['복숭아', '키위', '과일']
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

// 받침이 있으면 앞 조사, 없으면 뒤 조사(한글이 아니면 앞 조사). '으로/로'는 ㄹ 받침이면 '로'
const josa = (word: string, withFinal: string, withoutFinal: string) => {
    const code = word.charCodeAt(word.length - 1) - 0xac00
    if (code < 0 || code > 11171) return withFinal
    const final = code % 28
    if (final === 0) return withoutFinal
    if (final === 8 && withFinal === '으로') return withoutFinal
    return withFinal
}

/** 묶음으로 바꿨을 때 보여 줄 안내. 이름이 같으면 null. */
export const allergyGroupNotice = (raw: string, group: FoodOption) => {
    const word = raw.trim()
    if (normalize(word) === normalize(group.label)) return null
    return `${word}${josa(word, '은', '는')} ${group.label}${josa(group.label, '으로', '로')} 골랐어요.`
}
