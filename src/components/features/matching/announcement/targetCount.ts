// Spring 공고 API는 인원 수를 int(1 이상)로만 받고 무제한 값이 없다.
// "제한 없음"은 Java int 최댓값으로 보내 모집 인원이 차지 않게 한다.
export const UNLIMITED_TARGET_COUNT = 2147483647
export const isUnlimitedTargetCount = (targetCount: number) =>
    targetCount >= UNLIMITED_TARGET_COUNT
