import { Link } from 'react-router-dom'

import { ProfileDefaultIcon } from '@/assets/icons'
import { InvitationResponse } from '@/apis/invitation'
import { remainingText } from './invitationStatus'

export function RecieveInvitationList({
    invitations
}: {
    invitations: InvitationResponse[]
}) {
    return (
        <div className="rounded-12 shadow-drop-1 flex w-full flex-col gap-16 bg-white p-16">
            {/* 상단 */}
            <div className="flex flex-row items-center justify-between">
                <span className="text-body1-semibold text-gray-8">
                    받은 초대장
                </span>
                {/* <span className="text-caption-medium text-right text-gray-300">
                    더보기 +
                </span> */}
            </div>
            {/* 하단 */}
            {invitations.length === 0 && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-5 py-8 text-center">
                    아직 받은 초대장이 없어요.
                </p>
            )}
            <div className="flex flex-row justify-start gap-18 overflow-x-auto">
                {invitations.map(invitation => (
                    <Link
                        key={invitation.invitationId}
                        aria-label={`${invitation.inviterName}님이 보낸 초대장 열기${invitation.expiresAt ? `, ${remainingText(invitation.expiresAt, new Date())}` : ''}`}
                        to={`/read-invitation/${invitation.invitationId}`}
                        className="flex flex-col items-center justify-center gap-4">
                        <ProfileDefaultIcon
                            className="size-50"
                            aria-hidden="true"
                        />
                        <span className="text-caption-medium text-gray-5 text-center">
                            {invitation.inviterName}
                        </span>
                        {/* 응답 마감(보낸 뒤 24시간, TimeToEat #344) */}
                        {invitation.expiresAt && (
                            <span className="text-caption-medium text-primary-700 text-center">
                                {remainingText(
                                    invitation.expiresAt,
                                    new Date()
                                )}
                            </span>
                        )}
                    </Link>
                ))}
            </div>
        </div>
    )
}
