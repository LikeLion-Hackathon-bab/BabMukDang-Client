import { useState, type ImgHTMLAttributes } from 'react'

/**
 * 사진을 못 불러오면 깨진 그림 아이콘과 alt 글자 대신 조용한 자리 표시를 보인다(C-QA7).
 * 바깥 상자의 배경(bg-gray-2 등)은 그대로 두고, 안에 한 줄 안내만 둔다. 화면 읽기는 alt 와 같은 이름을 읽는다.
 */
export function PhotoImg({
    alt,
    className,
    onError,
    src,
    ...rest
}: ImgHTMLAttributes<HTMLImageElement> & { alt: string }) {
    const [failedSrc, setFailedSrc] = useState<string | undefined>()
    // 주소가 바뀌면(다른 글) 다시 시도한다
    if (src && failedSrc === src)
        return (
            <span
                role="img"
                aria-label={alt}
                className={`text-caption-medium text-gray-5 flex items-center justify-center ${className ?? ''}`}>
                <span aria-hidden="true">사진을 불러오지 못했어요</span>
            </span>
        )
    return (
        <img
            {...rest}
            src={src}
            alt={alt}
            className={className}
            onError={e => {
                setFailedSrc(src)
                onError?.(e)
            }}
        />
    )
}
