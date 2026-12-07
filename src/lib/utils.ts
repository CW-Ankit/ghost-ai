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
