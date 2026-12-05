// 버튼 모양 규칙 한곳(DS-19, 디자인 점검 DV1-2·DV1-3).
// - dark(진회색): 기본 주 행동. 시안이 주 버튼을 진회색으로 그려 그대로 따른다. 검정(bg-black)은 여기로 합침.
// - primary(주황): 끝맺는 행동(약속 확정 보기·보내기 완료 등)처럼 화면에서 하나만 강조할 때.
//   흰 글자가 20px 보다 작아 브랜드 #ff480a 대신 primary-700(#cc3a08)을 쓴다(글자 대비 규칙).
// - weak(연회색): 보조 행동.
// - 비활성은 바탕·글자를 고정 회색으로 바꾼다. 투명도는 뒤 바탕(그라데이션·사진)에 따라 색이 달라져 안 쓴다.
// main.css 의 bg-gray-* 같은 색 클래스는 레이어 밖 일반 클래스라 disabled: 변형으로는 덮이지 않는다.
// 그래서 off 값을 받아 색 클래스 자체를 바꾼다.
export type ButtonColor = 'dark' | 'primary' | 'weak'
export type ButtonSize = 'lg' | 'md' | 'sm'

const COLOR: Record<ButtonColor, string> = {
    dark: 'bg-gray-7 text-white',
    primary: 'bg-primary-700 text-white',
    weak: 'bg-gray-2 text-gray-7'
}

// 글자는 gray-6(gray-2 위 5.2:1): 읽을 수는 있고 누를 수 없어 보이게(DS-25, DA3-13)
export const BUTTON_OFF = 'bg-gray-2 text-gray-6 cursor-not-allowed'

const SIZE: Record<ButtonSize, string> = {
    lg: 'min-h-52 px-20 text-body1-semibold',
    md: 'min-h-44 px-16 text-body1-semibold',
    sm: 'min-h-32 px-12 text-body2-semibold'
}

export function buttonClass({
    color = 'dark',
    size = 'md',
    off = false
}: {
    color?: ButtonColor
    size?: ButtonSize
    off?: boolean
} = {}): string {
    return `inline-flex items-center justify-center rounded-full ${SIZE[size]} ${off ? BUTTON_OFF : COLOR[color]}`
}
