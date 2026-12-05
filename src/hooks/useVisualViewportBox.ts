import { useEffect, useState } from 'react'
import { visibleBox, type VisibleBox } from '@/lib/visualViewport'

/** 켜져 있는 동안 키보드에 가리지 않는 영역을 따라간다(AX-05). 키보드가 없으면 null */
export function useVisualViewportBox(active: boolean): VisibleBox | null {
    const [box, setBox] = useState<VisibleBox | null>(null)
    useEffect(() => {
        const vv = window.visualViewport
        if (!active || !vv) {
            setBox(null)
            return
        }
        let frame = 0
        const update = () => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(() => {
                const next = visibleBox(window.innerHeight, vv)
                setBox(prev =>
                    prev?.top === next?.top && prev?.height === next?.height
                        ? prev
                        : next
                )
            })
        }
        vv.addEventListener('resize', update)
        vv.addEventListener('scroll', update)
        update()
        return () => {
            cancelAnimationFrame(frame)
            vv.removeEventListener('resize', update)
            vv.removeEventListener('scroll', update)
        }
    }, [active])
    return box
}
