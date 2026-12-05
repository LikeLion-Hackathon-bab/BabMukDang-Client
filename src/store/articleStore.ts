import {
    ArticlePostRequest,
    ArticleVisibility,
    RestaurantInfo
} from '@/apis/dto'
import { create } from 'zustand'

interface ArticleStore {
    image: File | null
    mealDate: string
    mealTime: string
    restaurant: RestaurantInfo | null
    taggedMemberIds: number[]
    method: 'ALBUM' | 'CAMERA'
    // 공개 범위. 나만 보기면 태그를 보낼 수 없다(Spring 400)
    visibility: ArticleVisibility
    setVisibility: (visibility: ArticleVisibility) => void
    // setMealDate: (mealDate: string) => void
    setMealTime: (mealTime: string) => void
    setRestaurant: (restaurant: RestaurantInfo | null) => void
    setTaggedMemberIds: (taggedMemberIds: number[]) => void
    setMethod: (method: 'ALBUM' | 'CAMERA') => void
    setImage: (image: File) => void
    /** 게시를 마치면 고른 사진을 비운다. 뒤로 가기로 1단계가 옛 사진으로 다시 열리지 않게 한다(FL-05) */
    clearImage: () => void
    buildRequest: ((cdnUrl: string) => ArticlePostRequest) | null
}

// 한국 날짜(YYYY-MM-DD). toISOString 은 UTC 라 00:00~09:00 KST 게시물이 전날로 찍힌다
// (mealDate 는 한국 날짜).
export const kstDate = (d: Date = new Date()): string =>
    new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(d)

export const useArticleStore = create<ArticleStore>(set => ({
    image: null,
    mealDate: kstDate(),
    mealTime: '',
    restaurant: null,
    taggedMemberIds: [],
    method: 'ALBUM',
    visibility: 'FRIENDS',
    buildRequest: (cdnUrl: string): ArticlePostRequest => {
        return {
            imageUrl: cdnUrl,
            method: useArticleStore.getState().method,
            // 앱을 켠 날이 아니라 올리는 순간의 한국 날짜를 보낸다.
            mealDate: kstDate(),
            mealTime: useArticleStore.getState().mealTime,
            restaurant: useArticleStore.getState().restaurant as RestaurantInfo,
            taggedMemberIds:
                useArticleStore.getState().visibility === 'PRIVATE'
                    ? []
                    : useArticleStore.getState().taggedMemberIds,
            visibility: useArticleStore.getState().visibility
        } as ArticlePostRequest
    },
    setImage: image => set({ image }),
    clearImage: () => set({ image: null }),
    // setMealDate: mealDate => set({ mealDate }),
    setMealTime: mealTime => set({ mealTime }),
    setRestaurant: restaurant => set({ restaurant }),
    setTaggedMemberIds: taggedMemberIds => set({ taggedMemberIds }),
    setMethod: method => set({ method }),
    // 나만 보기로 바꾸면 고른 태그를 비운다
    setVisibility: visibility =>
        set(state => ({
            visibility,
            taggedMemberIds:
                visibility === 'PRIVATE' ? [] : state.taggedMemberIds
        }))
}))
