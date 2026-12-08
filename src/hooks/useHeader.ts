import { useShallow } from 'zustand/react/shallow'
import { useHeaderStore } from '@/store/headerStore'

// 화면이 쓰는 머리말 액션. 액션 함수만 고르므로 머리말 설정(config)이 바뀌어도 부른 화면은 다시 그려지지 않는다.
// 설정을 읽는 곳은 Header 하나다(useHeaderConfig).
export const useHeader = () =>
    useHeaderStore(
        useShallow(s => ({
            updateHeader: s.updateHeader,
            hideHeader: s.hideHeader,
            showHeader: s.showHeader,
            setTitle: s.setTitle,
            setLeftElement: s.setLeftElement,
            setCenterElement: s.setCenterElement,
            setRightElement: s.setRightElement,
            showLeftButton: s.showLeftButton,
            showCenterElement: s.showCenterElement,
            showRightButton: s.showRightButton,
            hideLeftButton: s.hideLeftButton,
            hideCenterElement: s.hideCenterElement,
            hideRightButton: s.hideRightButton,
            resetHeader: s.resetHeader
        }))
    )

/** 머리말 설정. Header 만 쓴다. */
export const useHeaderConfig = () => useHeaderStore(s => s.config)
