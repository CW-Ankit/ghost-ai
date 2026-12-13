import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function slugifyRoomName(nameHint?: string): string {
  return (nameHint ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

/** Generates a URL-safe, collision-resistant Liveblocks room ID. */
export function createRoomId(nameHint?: string): string {
  const slug = slugifyRoomName(nameHint)
  const suffix =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return slug ? `room-${slug}-${suffix}` : `room-${suffix}`
}

/** Formats a past timestamp or Date into a compact relative label (`5m ago`, `2h ago`, etc.). */
export function formatRelativeTime(
  input: number | Date,
  options?: { justNowLabel?: string; alwaysShortDays?: boolean }
): string {
  const ts = input instanceof Date ? input.getTime() : input
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  if (mins < 2 && options?.justNowLabel) return options.justNowLabel
  if (mins < 1) return options?.justNowLabel ?? 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (options?.alwaysShortDays || days < 7) return `${days}d ago`
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
