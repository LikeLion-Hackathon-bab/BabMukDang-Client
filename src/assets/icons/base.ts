import Heart from './icon_heart.svg?react'
import Location from './icon_location.svg?react'
import Time from './icon_time.svg?react'
import People from './icon_people.svg?react'
import Arrow from './icon_arrow.svg?react'
import Challenge from './icon_challenge.svg?react'
import { withIconProps } from './withIconPros'

// 색 바꾼 변형(./heart·./time 등)이 쓰는 기본 아이콘. 묶음(index.ts)도 여기서 다시 내보낸다.
export const HeartIcon = withIconProps(Heart)
export const LocationIcon = withIconProps(Location)
export const TimeIcon = withIconProps(Time)
export const PeopleIcon = withIconProps(People)
export const ArrowIcon = withIconProps(Arrow)
export const ChallengeIcon = withIconProps(Challenge)
