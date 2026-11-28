// withIconProps.tsx
import * as React from 'react'

type ExtraProps = {
    /** 원하는 커스텀 prop들 */
    strokecolor?: string
    fillcolor?: string
    bgcolor?: string
}

// stroke/fill은 우리가 매핑할 거라 Omit
export type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'stroke' | 'fill'> &
    ExtraProps

// 피그마에서 내보낸 SVG의 id(clip0_…, paint0_linear_…, mask0_…)는 파일마다 고정이라 같은 아이콘을
// 한 화면에 여러 번 그리면 문서에 같은 id가 생긴다(친구 목록의 배고파요 아이콘 ×3 등). id가 겹치면
// url(#…) 참조가 첫 번째 아이콘의 정의를 가리켜, 그 아이콘이 숨거나 사라지면 나머지 그라디언트·잘라내기가
// 깨지고 접근성 검사(중복 id)에도 걸린다. 그린 직후 아이콘마다 고유 접미사를 붙이고 참조도 함께 바꾼다.
// React는 바뀌지 않은 속성을 다시 쓰지 않으므로 이후 렌더링에서도 유지된다.
const REF_ATTRS = [
    'clip-path',
    'fill',
    'stroke',
    'mask',
    'filter',
    'href',
    'xlink:href'
]
function scopeSvgIds(svg: SVGSVGElement, suffix: string) {
    if (svg.dataset.idScope === suffix) return
    const renamed = new Map<string, string>()
    svg.querySelectorAll('[id]').forEach(el => {
        const next = `${el.id}-${suffix}`
        renamed.set(el.id, next)
        el.id = next
    })
    if (renamed.size === 0) return
    svg.querySelectorAll('*').forEach(el => {
        for (const name of REF_ATTRS) {
            const value = el.getAttribute(name)
            if (!value || !value.includes('#')) continue
            const replaced = value.replace(
                /#([^\s)"']+)/g,
                (whole, id: string) =>
                    renamed.has(id) ? `#${renamed.get(id)}` : whole
            )
            if (replaced !== value) el.setAttribute(name, replaced)
        }
    })
    svg.dataset.idScope = suffix
}

/** SVG 컴포넌트를 감싸서 커스텀 prop을 표준 SVG 속성으로 매핑 */
export function withIconProps<
    T extends React.ComponentType<
        React.SVGProps<SVGSVGElement> & { ref?: React.RefObject<SVGSVGElement> }
    >
>(Comp: T) {
    const Wrapped = React.forwardRef<SVGSVGElement, IconProps>(
        (
            { strokecolor, fillcolor, bgcolor, className, style, ...rest },
            ref
        ) => {
            const svgRef = React.useRef<SVGSVGElement | null>(null)
            const suffix = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
            React.useLayoutEffect(() => {
                if (svgRef.current) scopeSvgIds(svgRef.current, suffix)
            })
            const setRef = React.useCallback(
                (node: SVGSVGElement | null) => {
                    svgRef.current = node
                    if (typeof ref === 'function') ref(node)
                    else if (ref) ref.current = node
                },
                [ref]
            )
            const mergedStyle = {
                ...style,
                // (선택) CSS 변수도 같이 내려서 CSS로 강제 오버라이드할 수 있게
                ['--ic-stroke' as any]: strokecolor,
                ['--ic-fill' as any]: fillcolor,
                ['--ic-bg' as any]: bgcolor
            } as React.CSSProperties

            return (
                <Comp
                    ref={setRef as unknown as React.RefObject<SVGSVGElement>}
                    {...(rest as any)}
                    bgcolor={bgcolor}
                    strokecolor={strokecolor}
                    fillcolor={fillcolor}
                    className={className ? `icon-svg ${className}` : 'icon-svg'}
                    style={mergedStyle}
                />
            )
        }
    )
    Wrapped.displayName = `WithIconProps(${(Comp as any).displayName || Comp.name || 'Icon'})`
    return Wrapped
}
