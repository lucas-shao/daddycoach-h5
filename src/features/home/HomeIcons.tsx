import type { ReactNode } from 'react'

type IconProps = {
  size?: number
}

function Svg({
  size = 18,
  children,
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function IconMenu({ open }: { open: boolean }) {
  return (
    <Svg size={20}>
      {open ? (
        <>
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </>
      ) : (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      )}
    </Svg>
  )
}

export function IconChevronDown() {
  return (
    <Svg size={16}>
      <path d="M6 9l6 6 6-6" />
    </Svg>
  )
}

export function IconCheckList() {
  return (
    <Svg>
      <path d="M9 6h11" />
      <path d="M9 12h11" />
      <path d="M9 18h11" />
      <path d="M4 6.5l1.2 1.2L7.5 5" />
      <path d="M4 12.5l1.2 1.2L7.5 11" />
      <path d="M4 18.5l1.2 1.2L7.5 17" />
    </Svg>
  )
}

export function IconGrid() {
  return (
    <Svg>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </Svg>
  )
}

export function IconWeek() {
  return (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17" />
      <path d="M8 3.5v3" />
      <path d="M16 3.5v3" />
      <path d="M8 14h3" />
      <path d="M13 14h3" />
    </Svg>
  )
}

export function IconTrophy() {
  return (
    <Svg>
      <path d="M8 4h8v4a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5.5A2.5 2.5 0 0 0 8 9.5" />
      <path d="M16 6h2.5A2.5 2.5 0 0 1 16 9.5" />
      <path d="M12 12v3" />
      <path d="M9 19h6" />
      <path d="M10 15h4v4h-4z" />
    </Svg>
  )
}

export function IconShareImage() {
  return (
    <Svg>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M8 15l2.5-3 2 2.2L16 10l4 5" />
      <circle cx="9" cy="9" r="1.2" />
    </Svg>
  )
}

export function IconBook() {
  return (
    <Svg>
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5V5.5Z" />
      <path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19" />
    </Svg>
  )
}

export function IconReport() {
  return (
    <Svg>
      <path d="M7 4h10a2 2 0 0 1 2 2v14l-3-1.5L13 20l-3-1.5L7 20V6a2 2 0 0 1 2-2Z" />
      <path d="M9 9h6" />
      <path d="M9 13h6" />
    </Svg>
  )
}

export function IconNotePen() {
  return (
    <Svg>
      <path d="M5 19h4l10-10-4-4L5 15v4Z" />
      <path d="M13 7l4 4" />
      <path d="M5 19l3-1" />
    </Svg>
  )
}

export function IconEyeWeek() {
  return (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17" />
      <path d="M8 3.5v3" />
      <path d="M16 3.5v3" />
      <circle cx="12" cy="15" r="2.2" />
    </Svg>
  )
}

export function IconDevice() {
  return (
    <Svg>
      <rect x="7" y="3.5" width="10" height="17" rx="2" />
      <path d="M11 18.5h2" />
      <path d="M4 8h2" />
      <path d="M4 12h2" />
    </Svg>
  )
}

export function IconIpad() {
  return (
    <Svg size={14}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M11 18.5h2" />
    </Svg>
  )
}

export function IconPhone() {
  return (
    <Svg size={14}>
      <rect x="8" y="3" width="8" height="18" rx="2" />
      <path d="M11 18.5h2" />
    </Svg>
  )
}
