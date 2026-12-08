import { pressable } from '@/lib/pressable'
import { useState } from 'react'

type Item = {
    name: string
    aspectRatio: number
    placeholder: { blurhash: string; thumbhashDataURL: string }
    images: {
        src: string
        avifSrcset: string
        sizes?: string
    }
    priority?: boolean
}
const withCdnSrcset = (srcset: string, cdn: string) =>
    srcset
        .split(',')
        .map(chunk => {
            const [url, descriptor] = chunk.trim().split(/\s+/, 2)
            const abs = url.startsWith('http')
                ? url
                : `${cdn.replace(/\/$/, '')}${url}`
            return descriptor ? `${abs} ${descriptor}` : abs
        })
        .join(', ')

export function ThumbImg({
    item,
    size,
    className,
    onClick,
    aspectRatio,
    isExcluded,
    ariaLabel,
    sizes
}: {
    item: Item | undefined
    size: number | 'full'
    className?: string
    onClick?: () => void
    aspectRatio?: string
    isExcluded?: boolean
    // 누를 수 있을 때 버튼 이름(예: '김치찌개 제외'). isExcluded가 눌림 상태가 된다.
    ariaLabel?: string
    // 실제 표시 폭(CSS px). 없으면 categories.json 의 sizes(120px). 위치마다 맞춰야 DPR 2~3에서 알맞은 크기를 고른다
    sizes?: string
}) {
    const interactive = onClick
        ? pressable(onClick, {
              selected: Boolean(isExcluded),
              label: ariaLabel
          })
        : {}
    if (!item)
        return (
            <div
                {...interactive}
                className={`bg-gray-2 h-${size} w-${size} rounded-12 flex items-center justify-center ${
                    isExcluded ? 'opacity-20' : ''
                }`}>
                <span className="text-body2-medium text-gray-7">
                    이미지 준비 중
                </span>
            </div>
        )
    return (
        <div
            className={`rounded-12 relative h-${size} w-${size} overflow-hidden ${className} ${
                isExcluded ? 'opacity-20' : ''
            }`}
            style={{
                aspectRatio: `${aspectRatio || item.aspectRatio || '1/1'}`
            }}
            {...interactive}>
            {/* LQIP */}
            <img
                src={item.placeholder.thumbhashDataURL}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full object-cover blur"
                style={{ filter: 'blur(12px)', transform: 'scale(1.05)' }}
            />
            {/* 실제 썸네일 */}
            <picture>
                <source
                    type="image/avif"
                    srcSet={withCdnSrcset(
                        item.images.avifSrcset,
                        import.meta.env.VITE_CDN_URL
                    )}
                    sizes={sizes ?? item.images.sizes}
                />
                {/* 카드 이름이 이미 메뉴명이라 사진은 다시 읽지 않는다(A7) */}
                <img
                    alt=""
                    src={withCdnSrcset(
                        item.images.src,
                        import.meta.env.VITE_CDN_URL
                    )}
                    loading={item.priority ? 'eager' : 'lazy'}
                    fetchPriority={item.priority ? 'high' : 'auto'}
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover"
                />
            </picture>
        </div>
    )
}
