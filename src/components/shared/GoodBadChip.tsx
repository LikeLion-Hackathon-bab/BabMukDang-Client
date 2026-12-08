export function GoodBadChip({
    text,
    isGood
}: {
    text: string
    isGood: boolean
}) {
    return (
        <span
            className={`text-caption-medium ${isGood ? 'text-primary-800 bg-primary-200' : 'text-gray-6 bg-gray-2'} rounded-12 inline-block max-w-full shrink-0 self-start truncate border px-8 py-2`}>
            {text}
        </span>
    )
}
