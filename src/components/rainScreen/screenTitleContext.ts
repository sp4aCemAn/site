'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { BigFont } from '@/components/text/bigText'

export interface ScreenTitleContextValue {
  title: string
  fonts: BigFont[]
  /** True when the screen opts into its FramedCard carrying the title as its rail label on mobile. */
  cardCarriesTitle: boolean
  /** Narrow-viewport layout: the top title is dropped in favour of the card rail label. */
  mobile: boolean
}

export const ScreenTitleContext = createContext<ScreenTitleContextValue | null>(null)

const MOBILE_QUERY = '(max-width: 767px)'

/** Viewport-width mobile breakpoint (CSS px), matching Tailwind's `md` edge. */
export function useMobileLayout(): boolean {
  const [mobile, setMobile] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const apply = () => setMobile(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  return mobile
}

export function useScreenTitle() {
  return useContext(ScreenTitleContext)
}
