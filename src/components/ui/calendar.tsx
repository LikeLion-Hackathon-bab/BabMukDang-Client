'use client'

import * as React from 'react'
import {
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon
} from 'lucide-react'
import { DayButton, DayPicker, getDefaultClassNames } from 'react-day-picker'

import { cn } from '@/lib/utils'
import { Button, buttonVariants } from '@/components/ui/button'
import { ko } from 'react-day-picker/locale'
import { ArrowBackIcon, ArrowForwardIcon } from '@/assets/icons'

function Calendar({
    className,
    classNames,
    showOutsideDays = true,
    captionLayout = 'label',
    buttonVariant = 'ghost',
    formatters,
    components,
    ...props
}: React.ComponentProps<typeof DayPicker> & {
    buttonVariant?: React.ComponentProps<typeof Button>['variant']
}) {
    const defaultClassNames = getDefaultClassNames()

    return (
        <DayPicker
            // showOutsideDays={showOutsideDays}
            locale={ko}
            // navLayout="around"
            className={cn(
                'group/calendar rounded-xl [--cell-size:--spacing(8)] [[data-slot=card-content]_&]:bg-transparent [[data-slot=popover-content]_&]:bg-transparent',
                String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
                String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
                className
            )}
            formatters={{
                formatMonthDropdown: date =>
                    date.toLocaleString('default', { month: 'short' }),

                formatCaption: (date: Date) =>
                    date.toLocaleString('default', {
                        year: 'numeric',
                        month: 'long'
                    }),
                ...formatters
            }}
            classNames={{
                root: cn('w-full', defaultClassNames.root),
                months: cn(
                    'flex gap-4 flex-col md:flex-row relative',
                    defaultClassNames.months
                ),
                month: cn(
                    'flex flex-col w-full gap-12',
                    defaultClassNames.month
                ),
                month_grid: cn(
                    'py-24 px-22 bg-white rounded-16 flex flex-col gap-12',
                    defaultClassNames.month_grid
                ),
                nav: cn(
                    'flex items-center gap-120 w-full absolute top-0 inset-x-0 justify-center',
                    defaultClassNames.nav
                ),
                button_previous: cn(
                    buttonVariants({ variant: buttonVariant }),
                    'size-(--cell-size) aria-disabled:opacity-50 p-0 select-none',
                    defaultClassNames.button_previous
                ),
                button_next: cn(
                    buttonVariants({ variant: buttonVariant }),
                    'size-(--cell-size) aria-disabled:opacity-50 p-0 select-none',
                    defaultClassNames.button_next
                ),
                month_caption: cn(
                    'flex items-center justify-center h-(--cell-size) w-full px-(--cell-size)',
                    defaultClassNames.month_caption
                ),
                dropdowns: cn(
                    'w-full flex items-center text-sm font-medium justify-center h-(--cell-size) gap-1.5',
                    defaultClassNames.dropdowns
                ),
                dropdown_root: cn(
                    'relative has-focus:border-ring border border-input shadow-xs has-focus:ring-ring/50 has-focus:ring-[3px] rounded-md',
                    defaultClassNames.dropdown_root
                ),
                dropdown: cn(
                    'absolute bg-popover inset-0 opacity-0',
                    defaultClassNames.dropdown
                ),
                caption_label: cn(
                    'select-none font-medium',
                    captionLayout === 'label'
                        ? 'text-body1-semibold text-primary-main'
                        : 'rounded-md pl-2 pr-1 flex items-center gap-1 text-sm h-8 [&>svg]:text-muted-foreground [&>svg]:size-3.5',
                    defaultClassNames.caption_label
                ),
                table: 'w-full border-collapse',
                weekdays: cn('flex', defaultClassNames.weekdays),
                weekday: cn(
                    'text-muted-foreground rounded-md flex-1 font-normal text-[0.8rem] select-none',
                    defaultClassNames.weekday
                ),
                week: cn('flex w-full mt-2', defaultClassNames.week),
                week_number_header: cn(
                    'select-none w-(--cell-size)',
                    defaultClassNames.week_number_header
                ),
                week_number: cn(
                    'text-[0.8rem] select-none text-muted-foreground',
                    defaultClassNames.week_number
                ),
                day: cn(
                    'relative w-full h-full p-0 text-center group/day aspect-square select-none flex flex-col items-center justify-center',
                    defaultClassNames.day
                ),
                range_start: cn(
                    'rounded-l-md bg-accent',
                    defaultClassNames.range_start
                ),
                range_middle: cn(
                    'rounded-none',
                    defaultClassNames.range_middle
                ),
                range_end: cn(
                    'rounded-r-md bg-accent',
                    defaultClassNames.range_end
                ),
                today: cn(
                    'bg-accent text-accent-foreground rounded-full data-[selected=true]:bg-transparent',
                    defaultClassNames.today
                ),
                outside: cn(
                    'text-muted-foreground aria-selected:text-muted-foreground',
                    defaultClassNames.outside
                ),
                disabled: cn(
                    'text-muted-foreground opacity-50',
                    defaultClassNames.disabled
                ),
                hidden: cn('invisible', defaultClassNames.hidden),
                ...classNames
            }}
            components={{
                Root: ({ className, rootRef, ...props }) => {
                    return (
                        <div
                            data-slot="calendar"
                            ref={rootRef}
                            className={cn(className)}
                            {...props}
                        />
                    )
                },
                Chevron: ({ className, orientation, ...props }) => {
                    if (orientation === 'left') {
                        return (
                            <ArrowBackIcon
                                className={cn('text-gray-3 size-16', className)}
                                {...props}
                            />
                        )
                    }

                    if (orientation === 'right') {
                        return (
                            <ArrowForwardIcon
                                className={cn('text-gray-3 size-16', className)}
                                {...props}
                            />
                        )
                    }

                    return (
                        <ChevronDownIcon
                            className={cn('text-gray-3 size-16', className)}
                            {...props}
                        />
                    )
                },
                DayButton: CalendarDayButton,
                WeekNumber: ({ children, ...props }) => {
                    return (
                        <td {...props}>
                            <div className="flex size-(--cell-size) items-center justify-center text-center">
                                {children}
                            </div>
                        </td>
                    )
                },
                ...components
            }}
            {...props}
        />
    )
}

function CalendarDayButton({
    className,
    day,
    modifiers,
    ...props
}: React.ComponentProps<typeof DayButton>) {
    const defaultClassNames = getDefaultClassNames()

    const ref = React.useRef<HTMLButtonElement>(null)
    React.useEffect(() => {
        if (modifiers.focused) ref.current?.focus()
    }, [modifiers.focused])

    return (
        <Button
            ref={ref}
            variant="ghost"
            size="icon"
            data-day={day.date.toLocaleDateString()}
            data-selected-single={
                modifiers.selected &&
                !modifiers.range_start &&
                !modifiers.range_end &&
                !modifiers.range_middle
            }
            data-range-start={modifiers.range_start}
            data-range-end={modifiers.range_end}
            data-range-middle={modifiers.range_middle}
            // 누르는 영역은 칸 전체(최대 44px, 320px 화면에서는 칸 폭 약 33px)로 넓히고,
            // 보이는 동그라미는 피그마대로 30px을 before로 그린다(예전에는 버튼 자체가 30×30이었다).
            className={cn(
                'relative isolate flex aspect-square size-full max-h-44 min-h-24 max-w-44 min-w-24 flex-col gap-1 rounded-full leading-none font-normal hover:bg-transparent',
                "before:absolute before:top-1/2 before:left-1/2 before:-z-10 before:size-30 before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:content-['']",
                'hover:before:bg-accent data-[selected-single=true]:before:bg-primary-main data-[range-middle=true]:before:bg-accent data-[range-middle=true]:text-accent-foreground data-[range-start=true]:before:bg-primary-main data-[range-end=true]:before:bg-primary-main dark:hover:text-accent-foreground group-data-[focused=true]/day:z-10 data-[selected-single=true]:text-white [&>span]:text-xs [&>span]:opacity-70',
                modifiers.server && 'before:bg-primary-200 text-gray-8',
                defaultClassNames.day,
                className
            )}
            {...props}
        />
    )
}

export { Calendar, CalendarDayButton }
