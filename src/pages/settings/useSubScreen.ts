import { useEffect } from 'react'

import { useHeader } from '@/hooks'

// 설정 아래 화면: 머리 제목을 바꾼다. 탭바는 components/layout/navRules.ts 규칙을 따른다
// (공지·버전·문의 내역은 보이고 '내 밥그릇'이 켜짐, 문의 쓰기·내려받기는 숨김).
export function useSubScreen(title: string) {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle(title)
        return () => {
            resetHeader()
        }
    }, [title])
}
