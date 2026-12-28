const DAD_AVATAR_PNG = '/dad-avatar.png'
const DAD_AVATAR_WEBP = '/dad-avatar.webp'

export function DadAvatar({
  size,
  priority = false,
  lazy = false,
  className,
}: {
  size: number
  priority?: boolean
  lazy?: boolean
  className?: string
}) {
  return (
    <picture>
      <source srcSet={DAD_AVATAR_WEBP} type="image/webp" />
      <img
        className={className}
        src={DAD_AVATAR_PNG}
        alt=""
        width={size}
        height={size}
        decoding="async"
        fetchPriority={priority ? 'high' : undefined}
        loading={lazy ? 'lazy' : undefined}
      />
    </picture>
  )
}
