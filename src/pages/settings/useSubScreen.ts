import { useEffect } from 'react'

import { useBottomNav, useHeader } from '@/hooks'

// 설정 아래 화면: 머리 제목을 바꾸고 하단 내비를 숨긴다(탈퇴 화면과 같음)
export function useSubScreen(title: string) {
    const { setTitle, resetHeader } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    useEffect(() => {
        setTitle(title)
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [title])
}
