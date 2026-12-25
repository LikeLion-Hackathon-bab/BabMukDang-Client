import { useQuery } from '@tanstack/react-query'
import { getMyNews, getNews, getOwnerMe } from '@owner/apis/owner'

export const OWNER_ME_KEY = ['ownerMe'] as const
export const OWNER_NEWS_KEY = ['ownerNews'] as const

export const useOwnerMe = () =>
    useQuery({ queryKey: OWNER_ME_KEY, queryFn: getOwnerMe, retry: 1 })

export const useMyNews = (enabled = true) =>
    useQuery({
        queryKey: OWNER_NEWS_KEY,
        queryFn: () => getMyNews(),
        enabled
    })

export const useNewsDetail = (id: number | null) =>
    useQuery({
        queryKey: [...OWNER_NEWS_KEY, id],
        queryFn: () => getNews(id as number),
        enabled: id != null,
        retry: false
    })
