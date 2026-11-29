import { create } from 'zustand'

import { HomeIcon, MatchingIcon, DishIcon, MeetingIcon } from '@/assets/icons'
export interface BottomNavConfig {
    visible: boolean
    items?: Array<{
        path: string
        label: string
        icon: React.ElementType
        /** 이 탭에 속한 하위 화면 경로. 그 화면에서도 탭을 강조한다. */
        sectionPaths?: string[]
    }>
}

interface BottomNavStore {
    config: BottomNavConfig
    updateBottomNav: (newConfig: Partial<BottomNavConfig>) => void
    hideBottomNav: () => void
    showBottomNav: () => void
    setItems: (
        items: Array<{ path: string; label: string; icon: React.ElementType }>
    ) => void
    resetBottomNav: () => void
}

const defaultConfig: BottomNavConfig = {
    visible: true,
    items: [
        { path: '/', label: '홈', icon: HomeIcon },
        { path: '/matching', label: '매칭', icon: MatchingIcon },
        { path: '/meeting', label: '밥약', icon: MeetingIcon },
        // 시안 2329:10326·9647(쿠폰 보관함)·2249:10863(내 정보 수정): 하위 화면에서도 '내 밥그릇'을 강조한다.
        {
            path: '/profile',
            label: '내 밥그릇',
            icon: DishIcon,
            sectionPaths: ['/coupon', '/profile-edit', '/credits/menu-photos']
        }
    ]
}

export const useBottomNavStore = create<BottomNavStore>(set => ({
    config: defaultConfig,

    updateBottomNav: (newConfig: Partial<BottomNavConfig>) => {
        set(state => ({
            config: { ...state.config, ...newConfig }
        }))
    },

    hideBottomNav: () => {
        set(state => ({
            config: { ...state.config, visible: false }
        }))
    },

    showBottomNav: () => {
        set(state => ({
            config: { ...state.config, visible: true }
        }))
    },

    setItems: (
        items: Array<{ path: string; label: string; icon: React.ElementType }>
    ) => {
        set(state => ({
            config: { ...state.config, items }
        }))
    },

    resetBottomNav: () => {
        set({ config: defaultConfig })
    }
}))
