import { lazy, type ComponentType } from 'react'

// - 새 배포 뒤 옛 청크가 404면 main.tsx 의 vite:preloadError 처리기가 새로고침을 시작하고(preventDefault),
//   Vite 는 그 import 를 오류 대신 undefined 로 끝낸다. 그때 m[name] 을 읽으면 TypeError 가 ErrorBoundary 까지 가서
//   "화면을 불러오지 못했어요"가 한 번 번쩍이고 거짓 오류가 남는다(PW-02). 새로고침이 끝날 때까지 뼈대(Suspense)에 머문다.
// - preload: 같은 약속(promise)을 나눠 써서 미리 받은 화면은 누르자마자 그린다(PF-04). 실패하면 잊어서 다음에 다시 받는다.
// 미리 받기(preload) 중인 화면 수. 미리 받다 옛 청크 404가 나면 사용자가 아무것도 누르지 않았으므로
// 바로 새로고침하지 않는다(main.tsx). 쓰던 글이 사라지지 않게 다음 탭 이동 때 새로고침한다.
let preloading = 0
/** 지금 화면을 미리 받는 중인지 */
export function isPreloadingPages() {
    return preloading > 0
}

/** 이름 있는 export 페이지를 지연 로딩 컴포넌트로 만든다. preload() 로 미리 받을 수 있다. */
export function lazyPage<K extends string>(
    load: () => Promise<Record<K, ComponentType> | undefined>,
    name: K
) {
    const factory = pageLoader(load, name)
    return Object.assign(lazy(factory), {
        preload: () => {
            preloading += 1
            const done = () => {
                preloading -= 1
            }
            const p = factory()
            p.then(done, () => {
                done()
            })
        }
    })
}

/** 같은 약속을 나눠 쓰는 불러오기 함수. 시험할 수 있게 따로 둔다. */
export function pageLoader<K extends string>(
    load: () => Promise<Record<K, ComponentType> | undefined>,
    name: K
) {
    let pending: Promise<{ default: ComponentType }> | null = null
    return () => {
        if (!pending) {
            pending = load().then(m =>
                m
                    ? { default: m[name] }
                    : new Promise<never>(() => {
                          // 새로고침이 진행 중이다. 끝나지 않는 약속으로 뼈대를 유지한다
                      })
            )
            pending.catch(() => {
                pending = null
            })
        }
        return pending
    }
}
