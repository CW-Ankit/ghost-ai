'use client'

import { useEffect, useState } from 'react'
import { consumeNodeAutoEdit } from '../lib/canvas-helpers'
import { subscribeEditNodeLabel } from '../lib/canvas-commands'

/** Tracks whether Shift is currently pressed while a resizable node is selected. */
export function useShiftKeyHeld(active: boolean): boolean {
  const [shiftHeld, setShiftHeld] = useState(false)

  useEffect(() => {
    if (!active) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      setShiftHeld(false)
    }
  }, [active])

  return active && shiftHeld
}

/**
 * Manages inline label editing state and wires one-shot post-placement auto-edit
 * plus imperative edit triggers (`Enter`, context menu) for unlocked editable nodes.
 */
export function useNodeLabelEditing(params: {
  id: string
  isReadOnly: boolean
  locked: boolean
}): [boolean, React.Dispatch<React.SetStateAction<boolean>>] {
  const { id, isReadOnly, locked } = params
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    if (!isReadOnly && !locked && consumeNodeAutoEdit(id)) {
      queueMicrotask(() => setIsEditing(true))
    }
  }, [id, isReadOnly, locked])

  useEffect(() => {
    if (isReadOnly || locked) return
    return subscribeEditNodeLabel(id, () => setIsEditing(true))
  }, [id, isReadOnly, locked])

  return [isEditing, setIsEditing]
}
