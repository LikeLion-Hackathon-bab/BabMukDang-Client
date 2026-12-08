import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// tailwind-merge 가 이 앱의 클래스 이름을 알게 한다(C-UI4).
// - 글자 묶음(text-body1-semibold 등, main.css)과 숫자 글자 크기(text-12, px→rem 프리셋)는 '글자 크기'다.
//   알려 주지 않으면 글자색(text-gray-5)과 같은 무리로 보고 앞의 글자 묶음을 지웠다.
//   예) cn('text-body2-medium text-gray-5') → 'text-gray-5' (글자 크기·굵기가 사라짐)
// - 숫자 모서리(rounded-12)는 '모서리'다. 알려 주지 않으면 rounded-8 과 rounded-12 가 둘 다 남았다.
const TYPOGRAPHY = [
    'title1-bold',
    'title1-semibold',
    'title2-bold',
    'title2-semibold',
    'body1-bold',
    'body1-semibold',
    'body1-medium',
    'body2-bold',
    'body2-semibold',
    'body2-medium',
    'caption-medium',
    'caption-regular',
    'caption-10'
]
const isPxNumber = (value: string) => /^\d+(\.\d+)?$/.test(value)

const twMerge = extendTailwindMerge({
    extend: {
        theme: {
            text: [...TYPOGRAPHY, isPxNumber],
            radius: [isPxNumber]
        }
    }
})

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}
