import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

import {
    downloadDataExport,
    getDataExportState,
    requestDataExport,
    type DataExportRequest
} from '@/apis/dataExport'
import { apiErrorOf } from '@/lib/serverCopy'
import { rememberResumePath } from '@/lib/resumeAfterLogin'
import { formatServerMeetingTime, parseServerTime } from '@/lib/serverTime'
import { kakaoLoginUrl } from './kakaoLoginUrl'
import { useSubScreen } from './useSubScreen'
import { buttonClass } from '@/components/shared/buttonStyle'
import { EmptyState } from '@/components/shared/EmptyState'

export const DATA_EXPORT_PATH = '/settings/data-export'
const KEY = ['data-export']

export const EXPORT_CONTENTS = [
    '내 정보: 닉네임·메일·소개·가입한 날',
    '취향: 좋아하는 음식·못 먹는 음식·알레르기',
    '내가 올린 식사 인증 글(사진 주소·식당·메뉴·태그한 친구 닉네임)과 내가 단 댓글',
    '내가 태그된 글(날짜와 작성자 닉네임)',
    '공고·참여·초대·확정된 밥약',
    '쿠폰, 알림 설정, 메뉴 추천 기록, 문의 내역',
    '친구 목록(닉네임만)'
]

/** 응답 본문이 Blob 이어도(내려받기) 상태와 code 를 꺼낸다 */
async function errorOf(e: unknown) {
    const base = apiErrorOf(e)
    if (!base.code && isAxiosError(e) && e.response?.data instanceof Blob) {
        try {
            const body = JSON.parse(await e.response.data.text()) as {
                code?: string
            }
            return { ...base, code: body.code }
        } catch {
            return base
        }
    }
    return base
}

function kstDateStamp(now = new Date()) {
    // 서버 파일 이름과 같은 꼴(babmukdang-my-data-YYYYMMDD.json, 한국 날짜)
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    })
        .format(now)
        .replace(/-/g, '')
}

/** 받은 파일을 a[download] 로 저장한다. 주소는 이 탭 안의 blob: 이라 다른 사람이 열 수 없다. */
export function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    // 저장이 시작된 뒤 지운다
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function isUsable(r: DataExportRequest | null, now: number) {
    return (
        !!r &&
        r.status === 'READY' &&
        parseServerTime(r.expiresAt).getTime() > now
    )
}

export function DataExportPage() {
    useSubScreen('내 정보 내려받기')
    const cache = useQueryClient()
    const [needReauth, setNeedReauth] = useState(false)
    const [message, setMessage] = useState<{
        kind: 'status' | 'alert'
        text: string
    } | null>(null)

    const state = useQuery({
        queryKey: KEY,
        queryFn: getDataExportState,
        select: r => r.data,
        staleTime: 0
    })

    const request = useMutation({
        mutationFn: requestDataExport,
        onSuccess: res => {
            cache.setQueryData(KEY, {
                data: { reauthRequired: false, latest: res.data }
            })
            setMessage({
                kind: 'status',
                text: '파일을 준비했어요. 아래에서 내려받아 주세요.'
            })
        },
        onError: async e => {
            const { status, code } = await errorOf(e)
            // 403 이어도 다른 이유(정지 등)면 다시 로그인으로 풀리지 않는다
            if (code === 'REAUTH_REQUIRED') {
                setNeedReauth(true)
                return setMessage({
                    kind: 'alert',
                    text: '안전을 위해 다시 로그인한 뒤 요청해 주세요.'
                })
            }
            if (code === 'EXPORT_DAILY_LIMIT' || status === 429)
                return setMessage({
                    kind: 'alert',
                    text: '내 정보 내려받기는 하루에 3번까지 요청할 수 있어요. 내일 다시 요청해 주세요.'
                })
            setMessage({
                kind: 'alert',
                text:
                    status === undefined
                        ? '인터넷 연결을 확인한 뒤 다시 요청해 주세요.'
                        : '요청하지 못했어요. 잠시 후 다시 시도해 주세요.'
            })
        }
    })

    const download = useMutation({
        mutationFn: (id: number) => downloadDataExport(id),
        onSuccess: ({ blob, filename }) => {
            saveBlob(
                blob,
                filename ?? `babmukdang-my-data-${kstDateStamp()}.json`
            )
            setMessage({ kind: 'status', text: '파일을 내려받았어요.' })
            cache.invalidateQueries({ queryKey: KEY })
        },
        onError: async e => {
            const { status, code } = await errorOf(e)
            if (code === 'EXPORT_EXPIRED' || status === 410) {
                cache.invalidateQueries({ queryKey: KEY })
                return setMessage({
                    kind: 'alert',
                    text: '내려받을 수 있는 시간이 지났어요. 다시 요청해 주세요.'
                })
            }
            if (status === 404) {
                cache.invalidateQueries({ queryKey: KEY })
                return setMessage({
                    kind: 'alert',
                    text: '요청을 찾을 수 없어요. 다시 요청해 주세요.'
                })
            }
            if (status === 429)
                return setMessage({
                    kind: 'alert',
                    text: '잠시 후 다시 내려받아 주세요.'
                })
            setMessage({
                kind: 'alert',
                text:
                    status === undefined
                        ? '인터넷 연결을 확인한 뒤 다시 내려받아 주세요.'
                        : '파일을 내려받지 못했어요. 잠시 후 다시 시도해 주세요.'
            })
        }
    })

    if (state.isLoading)
        return (
            <p className="text-body2-medium text-gray-5 py-40 text-center">
                불러오는 중…
            </p>
        )
    if (state.isError || !state.data)
        return (
            <div role="alert">
                <button
                    type="button"
                    className="rounded-12 text-body2-semibold text-gray-7 mt-24 min-h-44 w-full bg-white px-16"
                    onClick={() => state.refetch()}>
                    내려받기 정보를 불러오지 못했어요. 다시 불러오기
                </button>
            </div>
        )

    const latest = state.data.latest
    const usable = isUsable(latest, Date.now())
    const reauth = needReauth || state.data.reauthRequired

    return (
        <div className="flex flex-col gap-24 pt-8 pb-40">
            <section aria-labelledby="export-contents">
                <h2
                    id="export-contents"
                    className="text-title2-semibold text-black">
                    파일에 담기는 내용
                </h2>
                <ul className="text-body2-medium text-gray-7 mt-12 flex list-disc flex-col gap-8 pl-20">
                    {EXPORT_CONTENTS.map(line => (
                        <li key={line}>{line}</li>
                    ))}
                </ul>
                <p className="text-caption-regular text-gray-6 mt-12 break-keep">
                    다른 회원의 메일·알레르기·사진 주소는 담기지 않아요. 파일은
                    컴퓨터에서 열 수 있는 데이터 파일(JSON)이고, 요청한 뒤
                    24시간 동안 이 화면에서 내려받을 수 있어요. 내려받은
                    파일에는 개인정보가 있으니 다른 사람과 나누지 마세요.
                </p>
            </section>

            <section
                aria-labelledby="export-status"
                className="rounded-12 flex flex-col gap-12 bg-white p-16">
                <h2
                    id="export-status"
                    className="text-body1-semibold text-black">
                    요청 상태
                </h2>
                {usable && latest ? (
                    <>
                        <dl className="text-body2-medium text-gray-7 flex flex-col gap-4">
                            <div className="flex flex-wrap gap-x-8">
                                <dt className="text-gray-5">상태</dt>
                                <dd>내려받을 수 있어요</dd>
                            </div>
                            <div className="flex flex-wrap gap-x-8">
                                <dt className="text-gray-5">만료</dt>
                                <dd>
                                    {formatServerMeetingTime(latest.expiresAt)}
                                    까지
                                </dd>
                            </div>
                            <div className="flex flex-wrap gap-x-8">
                                <dt className="text-gray-5">내려받은 횟수</dt>
                                <dd>{latest.downloadCount}번</dd>
                            </div>
                        </dl>
                        <button
                            type="button"
                            disabled={download.isPending}
                            onClick={() => {
                                setMessage(null)
                                download.mutate(latest.id)
                            }}
                            className={buttonClass({
                                color: 'primary',
                                size: 'lg'
                            })}>
                            {download.isPending
                                ? '내려받는 중…'
                                : '파일 내려받기'}
                        </button>
                    </>
                ) : (
                    // 이 화면은 아래 안내 칸이 상태 알림을 맡는다. 알림 칸이 둘이 되지 않게 role 을 뺀다
                    <EmptyState
                        size="inline"
                        role={null}
                        className="items-start text-left"
                        title={
                            latest
                                ? '지난 요청은 만료됐어요. 새로 요청해 주세요.'
                                : '아직 요청한 적이 없어요.'
                        }
                    />
                )}
            </section>

            {/* 안내 칸은 늘 두어 바뀐 글을 화면낭독기가 읽게 한다 */}
            <div
                role="status"
                className="text-body2-medium text-gray-7 empty:hidden">
                {message?.kind === 'status' && message.text}
            </div>
            {message?.kind === 'alert' && (
                <p
                    role="alert"
                    className="text-body2-medium text-primary-700">
                    {message.text}
                </p>
            )}

            {!usable &&
                (reauth ? (
                    <div className="flex flex-col gap-8">
                        <p className="text-caption-regular text-gray-6 break-keep">
                            다른 사람이 내 휴대폰으로 내 정보를 받아 가지
                            못하게, 최근 10분 안에 로그인한 경우에만 요청할 수
                            있어요.
                        </p>
                        <a
                            href={kakaoLoginUrl()}
                            onClick={() => rememberResumePath(DATA_EXPORT_PATH)}
                            className="text-body1-semibold text-gray-8 bg-kakao flex min-h-52 items-center justify-center rounded-full">
                            카카오로 다시 로그인
                        </a>
                    </div>
                ) : (
                    <button
                        type="button"
                        disabled={request.isPending}
                        onClick={() => {
                            setMessage(null)
                            request.mutate()
                        }}
                        className={buttonClass({
                            color: 'primary',
                            size: 'lg'
                        })}>
                        {request.isPending ? '준비하는 중…' : '내려받기 요청'}
                    </button>
                ))}
        </div>
    )
}
