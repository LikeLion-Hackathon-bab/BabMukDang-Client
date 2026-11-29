// 내 정보 수정에서 저장되지 않는 음식 입력을 저장 전에 알려 준다(G1-04).
// 서버는 좋아하는·못 먹는 음식을 정해진 종류(코드)로만 받는다. 직접 쓴 글자와,
// 두 칸에 같이 넣은 항목은 저장이 성공해도 조용히 빠졌다.
import { labelsToCodes } from '@/apis/foodCodes'

export const unsavableFoodMessage = (
    likedLabels: string[],
    dislikedLabels: string[],
    known: Map<string, string>,
    // 서버가 직접 입력 음식을 저장하면(TimeToEat#398) 목록에 없는 글자는 막지 않고 두 칸 겹침만 본다.
    allowCustom = false
): string | null => {
    const liked = labelsToCodes(likedLabels, known)
    const disliked = labelsToCodes(dislikedLabels, known)
    if (!allowCustom && liked.custom.length > 0)
        return `좋아하는 음식에 넣을 수 없는 항목이 있어요: ${liked.custom.join(', ')}. 한식, 분식처럼 가입할 때 고른 종류만 넣을 수 있어요.`
    if (!allowCustom && disliked.custom.length > 0)
        return `못 먹는 음식에 넣을 수 없는 항목이 있어요: ${disliked.custom.join(', ')}. 목록에 없는 음식은 알레르기 칸에 넣어 주세요.`
    const both = dislikedLabels
        .map(label => label.trim())
        .filter((label, i, all) => {
            const code = known.get(label)
            return (
                !!code && liked.codes.includes(code) && all.indexOf(label) === i
            )
        })
    if (both.length > 0)
        return `좋아하는 음식과 못 먹는 음식에 같이 넣을 수 없어요: ${both.join(', ')}`
    return null
}
