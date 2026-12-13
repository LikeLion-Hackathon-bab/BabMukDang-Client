// 초대 링크(/invite?code=) 도착 화면 문구(A-08). 화면은 pages/register/InvitePage.
import { isPublicTermsPath } from './termsGuard'
import { isSuspendedPath } from './appealToken'

export const INVITE_LANDING_PATH = '/invite'

export const isInviteLandingPath = (pathname: string) =>
    pathname.replace(/\/+$/, '') === INVITE_LANDING_PATH

/** 로그인이 풀려도 로그인 화면으로 보내지 않는 화면: 약관 보기, 초대 링크 도착 화면, 정지 안내(C-UX14) */
export const opensWithoutLogin = (pathname: string) =>
    isPublicTermsPath(pathname) ||
    isInviteLandingPath(pathname) ||
    isSuspendedPath(pathname)

/** 링크에 붙은 코드를 서버 모양(대문자·영숫자)으로. 모양이 다르면 null */
export function normalizeInviteCode(raw: string | null): string | null {
    const code = raw?.trim().toUpperCase() ?? ''
    return /^[A-Z0-9]{4,16}$/.test(code) ? code : null
}

export type InvitePreviewState =
    | { kind: 'loading' }
    | {
          kind: 'found'
          inviterName: string
          status: 'VALID' | 'USED' | 'EXPIRED'
      }
    | { kind: 'notFound' }
    // 연결·서버 문제. 코드가 맞는지 모르므로 보관해 두고 가입 뒤 등록을 시도한다
    | { kind: 'unknown' }

export interface InviteLandingCopy {
    title: string
    lines: string[]
    // 가입·로그인 뒤 자동 등록하도록 코드를 보관할지
    keepCode: boolean
}

export function inviteLandingCopy(
    state: InvitePreviewState
): InviteLandingCopy {
    const after = [
        '처음이면 카카오로 가입을 마칠 때 자동으로 친구가 돼요.',
        '이미 회원이면 로그인한 뒤 내 밥그릇에서 초대 코드가 채워진 창이 열려요.'
    ]
    switch (state.kind) {
        case 'found': {
            const who = `${state.inviterName}님`
            if (state.status === 'USED')
                return {
                    title: `${who}의 초대 링크는 이미 쓰였어요`,
                    lines: [
                        '초대 링크는 한 사람만 쓸 수 있어요.',
                        `${who}에게 새 링크를 받거나, 그냥 가입한 뒤 친구 찾기에서 이름으로 찾아 주세요.`
                    ],
                    keepCode: false
                }
            if (state.status === 'EXPIRED')
                return {
                    title: `${who}의 초대 링크 기한이 지났어요`,
                    lines: [
                        `${who}에게 새 링크를 받거나, 그냥 가입한 뒤 친구 찾기에서 이름으로 찾아 주세요.`
                    ],
                    keepCode: false
                }
            return {
                title: `${who}이 밥먹댕에 초대했어요`,
                lines: [
                    `친구와 밥 약속을 잡고 같이 먹은 밥을 인증하는 앱이에요.`,
                    ...after,
                    '가입한 뒤 첫 밥 인증을 올리면 초대 혜택 쿠폰을 받을 수 있어요.'
                ],
                keepCode: true
            }
        }
        case 'notFound':
            return {
                title: '초대 링크를 찾을 수 없어요',
                lines: [
                    '주소가 잘렸거나 초대한 사람이 탈퇴했을 수 있어요.',
                    '그냥 가입한 뒤 친구 찾기에서 이름으로 찾을 수 있어요.'
                ],
                keepCode: false
            }
        case 'unknown':
            return {
                title: '친구가 밥먹댕에 초대했어요',
                lines: ['초대한 사람을 불러오지 못했어요.', ...after],
                keepCode: true
            }
        default:
            return { title: '초대장을 여는 중…', lines: [], keepCode: false }
    }
}
