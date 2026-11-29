import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { getMyMenuRecommendation } from '@/apis/recommendation'
import { menuRecommendationBasis } from '@/lib/menuRecommendationBasis'

// SCR-24 AI 메뉴 추천: 선호·비선호·알레르기·최근 72시간 식사를 반영한 개인 메뉴 후보.
// 반영할 정보가 없는 새 계정이면 서버가 personalized=false 를 주고, 안내 문구도 그에 맞춘다.
export function MenuRecommendPage() {
    const navigate = useNavigate()
    const { setTitle, showCenterElement, resetHeader } = useHeader()
    useEffect(() => {
        showCenterElement()
        setTitle('AI 메뉴 추천')
        return () => resetHeader()
    }, [])

    const reco = useQuery({
        queryKey: ['menu-recommendation', 'me'],
        queryFn: () => getMyMenuRecommendation(5),
        retry: false
    })
    const [first, ...rest] = reco.data?.items ?? []
    const basis = menuRecommendationBasis(
        reco.data?.personalized,
        reco.data?.tasteApplied
    )

    return (
        <div className="flex w-full flex-col gap-20 px-20 pt-16 pb-120">
            {first && (
                <div className="flex flex-col gap-4">
                    <p className="text-caption-medium text-gray-5">
                        {basis.text}
                    </p>
                    {reco.data?.allergyFiltered && (
                        <p
                            role="note"
                            className="text-caption-medium text-gray-6 rounded-12 bg-white px-12 py-8">
                            등록한 알레르기 재료가 든 메뉴는 뺐어요. 재료는 메뉴
                            이름으로 추정한 거라 식당마다 다를 수 있으니, 주문
                            전에 꼭 확인해 주세요.
                        </p>
                    )}
                    {basis.askTaste && (
                        <button
                            type="button"
                            className="text-caption-medium text-primary-main self-start py-8 underline"
                            onClick={() => navigate('/profile-edit')}>
                            음식 취향 등록하기
                        </button>
                    )}
                </div>
            )}
            {reco.isLoading && <p role="status">추천 메뉴를 고르는 중…</p>}
            {reco.isError && (
                <div
                    role="alert"
                    className="rounded-12 bg-gray-1 flex flex-col gap-8 p-16">
                    <span className="text-body1-semibold">
                        추천을 불러오지 못했어요.
                    </span>
                    <button
                        className="text-body2-semibold text-primary-main self-start"
                        onClick={() => reco.refetch()}>
                        다시 추천받기
                    </button>
                </div>
            )}
            {reco.isSuccess && !first && (
                <p role="status">
                    지금은 추천할 메뉴가 없어요. 식사 사진을 올리면 추천이
                    정확해져요.
                </p>
            )}
            {first && (
                <section
                    aria-label="오늘의 추천 메뉴"
                    className="rounded-12 bg-primary-100 flex flex-col gap-6 p-20">
                    <span className="text-caption-medium text-gray-5">
                        오늘은
                    </span>
                    <span className="text-title2-bold text-primary-main">
                        {first.label}
                    </span>
                    <span className="text-caption-medium text-gray-5">
                        어때요?
                    </span>
                    {first.reasons.length > 0 && (
                        <ul className="text-caption-medium text-gray-6 mt-6 flex flex-col gap-2">
                            {first.reasons.map(r => (
                                <li key={r}>· {r}</li>
                            ))}
                        </ul>
                    )}
                </section>
            )}
            {rest.length > 0 && (
                <section
                    aria-label="다른 추천 메뉴"
                    className="flex flex-col gap-8">
                    <h2 className="text-body1-semibold">이런 메뉴도 있어요</h2>
                    <ol className="flex flex-col gap-8">
                        {rest.map((item, i) => (
                            <li
                                key={item.code ?? item.label}
                                className="rounded-12 shadow-drop-1 flex items-center justify-between bg-white px-16 py-12">
                                <span className="text-body2-semibold">
                                    {i + 2}. {item.label}
                                </span>
                                {item.reasons[0] && (
                                    <span className="text-caption-medium text-gray-4 ml-8 truncate">
                                        {item.reasons[0]}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ol>
                </section>
            )}
            {first && (
                <button
                    className="rounded-12 bg-primary-main text-body1-semibold py-14 text-white"
                    onClick={() => navigate('/matching')}>
                    이 메뉴로 친구에게 밥 제안하기
                </button>
            )}
        </div>
    )
}
