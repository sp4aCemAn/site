'use client'

import { useEffect } from 'react'
import TextButton from '@/components/text/textButton'
import { useMonoSurface } from '@/components/text/monoSurface'

/** Box height (3 rows) plus the one-row clearance the MENU control uses. */
const FOOTER_ROWS = 4

/**
 * Bottom-anchored bridge from /projects to /coolstuff. Reserves its footprint
 * like the MENU controls so flowing prose stops above it.
 */
export default function ProjectsCoolStuffButton() {
  const { reserveFooter } = useMonoSurface()

  useEffect(() => {
    reserveFooter('projects-cool-stuff', FOOTER_ROWS)
    return () => reserveFooter('projects-cool-stuff', 0)
  }, [reserveFooter])

  return (
    <TextButton
      id="projects-cool-stuff"
      label="COOL STUFF"
      href="/coolstuff/"
      col={0}
      row={1}
      anchor="bottom"
      align="center"
      pad={2}
    />
  )
}
