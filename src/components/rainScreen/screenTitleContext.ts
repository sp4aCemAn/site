'use client'

import { createContext, useContext } from 'react'
import type { BigFont } from '@/components/text/bigText'

export interface ScreenTitleContextValue {
  title: string
  fonts: BigFont[]
  /** True when a FramedCard on the screen can carry the title as its rail label on mobile. */
  cardCarriesTitle: boolean
}

export const ScreenTitleContext = createContext<ScreenTitleContextValue | null>(null)

export function useScreenTitle() {
  return useContext(ScreenTitleContext)
}
