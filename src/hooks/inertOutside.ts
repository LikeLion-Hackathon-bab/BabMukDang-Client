// 대화상자가 열린 동안 바깥을 inert 로 막는다(C-AX10).
// 초점 가두기(useDialogFocus)는 Tab 만 막는다. 화면 읽기 프로그램의 훑어 읽기와 바깥 누름은 그대로 바깥으로 간다.
// 대화상자에서 body 까지 올라가며 각 단계의 형제 요소에 inert 를 붙인다. 대화상자의 조상은 건드리지 않는다
// (BaseModal 은 #root 안의 popover 라 #root 를 통째로 막으면 대화상자도 막힌다).
// 대화상자가 겹쳐 열려도 되게 요소마다 몇 번 막았는지 센다. 원래 inert 이던 요소는 세지도 풀지도 않는다.
const counts = new Map<Element, number>()

// 바깥에 있어도 막지 않는 것: 알림 영역(토스트·연결 안내는 계속 읽혀야 한다), 그리지 않는 태그.
// 토스트 자리(#toast-region, Toast.tsx)는 body 바로 아래 div 이고 role 은 그 안의 각 토스트에 있어 따로 적는다
const SKIP =
    'script,style,link,template,[aria-live],[role=status],[role=alert],#toast-region'

function lock(el: Element) {
    const n = counts.get(el)
    if (n !== undefined) {
        counts.set(el, n + 1)
        return
    }
    if (el.hasAttribute('inert')) return
    counts.set(el, 1)
    el.setAttribute('inert', '')
}

function unlock(el: Element) {
    const n = counts.get(el)
    if (n === undefined) return
    if (n > 1) {
        counts.set(el, n - 1)
        return
    }
    counts.delete(el)
    el.removeAttribute('inert')
}

/** dialog 바깥을 막고, 푸는 함수를 돌려준다 */
export function inertOutside(dialog: Element): () => void {
    const locked: Element[] = []
    let node: Element | null = dialog
    while (node && node !== document.body && node.parentElement) {
        for (const sibling of node.parentElement.children) {
            if (sibling === node || sibling.matches(SKIP)) continue
            lock(sibling)
            locked.push(sibling)
        }
        node = node.parentElement
    }
    return () => locked.forEach(unlock)
}
