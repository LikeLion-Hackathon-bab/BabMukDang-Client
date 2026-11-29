// AI 메뉴 추천(SCR-24) 위 안내 문구. 서버가 실제로 반영한 것만 말한다.
// personalized: 등록한 취향·알레르기나 최근 3일 식사 기록을 반영했는가. 옛 서버는 이 값을 주지 않는다(undefined).
export function menuRecommendationBasis(personalized: boolean | undefined): {
    text: string
    askTaste: boolean
} {
    if (personalized === true)
        return {
            text: '내 음식 취향과 최근 3일 동안 먹은 음식을 반영해 골랐어요.',
            askTaste: false
        }
    if (personalized === false)
        return {
            text: '아직 등록한 음식 취향과 식사 기록이 없어서 한 끼로 먹기 좋은 메뉴로 골랐어요.',
            askTaste: true
        }
    return { text: '한 끼로 먹기 좋은 메뉴를 골랐어요.', askTaste: false }
}
