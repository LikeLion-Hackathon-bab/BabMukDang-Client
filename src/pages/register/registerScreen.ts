// 가입 화면 배경을 화면 전체에 칠한다. Layout 의 main 이 좌우 20px·아래 하단 내비 높이만큼 여백을 두고
// 바탕(gray-1)을 깔기 때문에, 화면 쪽에서 그 여백만큼 바깥으로 넓혀(음수 여백) 같은 크기의 안쪽 여백을 다시 준다.
// 전역 배경(main.css·Layout)은 다른 화면이 쓰므로 바꾸지 않는다.
export const REGISTER_SCREEN =
    '-mx-20 -mb-[var(--bottom-nav-height,5.625rem)] min-h-[calc(100%+var(--bottom-nav-height,5.625rem))] px-20 pb-[var(--bottom-nav-height,5.625rem)]'
