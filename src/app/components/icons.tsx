import type { ReactNode } from 'react'

/** Decorative line icons (24x24, stroke = currentColor). Always aria-hidden: pair them with text. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export const IconCoin = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
  </Icon>
)

export const IconFish = () => (
  <Icon>
    <path d="M2.5 12c2.8-4.6 8.6-6 13-2.6L20.5 6v12l-5-3.4c-4.4 3.4-10.2 2-13-2.6z" />
    <circle cx="7.5" cy="11" r="0.6" fill="currentColor" />
  </Icon>
)

export const IconBoat = () => (
  <Icon>
    <path d="M3 14.5h18l-3 5H6z" />
    <path d="M12 3.5v11" />
    <path d="M12 4.5l6 8h-6" />
  </Icon>
)

export const IconBag = () => (
  <Icon>
    <path d="M5 8h14l-1.2 12H6.2z" />
    <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
  </Icon>
)

export const IconMuseum = () => (
  <Icon>
    <path d="M3 9l9-5 9 5" />
    <path d="M5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8" />
    <path d="M3 20h18" />
  </Icon>
)

export const IconWrench = () => (
  <Icon>
    <path d="M14.7 6.3a4 4 0 0 0 5 5L17 14l-1.5-.2-6.8 6.8a2 2 0 0 1-2.8-2.8l6.8-6.8L12.5 9.5z" />
  </Icon>
)

export const IconBack = () => (
  <Icon>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
)

export const IconLock = () => (
  <Icon>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </Icon>
)

export const IconCheck = () => (
  <Icon>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
)

export const IconHome = () => (
  <Icon>
    <path d="M3.5 11L12 4l8.5 7" />
    <path d="M6 9.5V20h12V9.5" />
    <path d="M10 20v-5h4v5" />
  </Icon>
)
