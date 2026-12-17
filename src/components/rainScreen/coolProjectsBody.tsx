'use client'

import { Fragment, useMemo } from 'react'
import { resolveEmbed } from '@/components/text/embedUrl'
import GridEmbed from '@/components/text/gridEmbed'
import GridText from '@/components/text/gridText'
import MarkdownFlow, { flowHeight, flowTextCols } from '@/components/text/markdownFlow'
import { wrapLines } from '@/components/text/markdownGrid'
import { useMonoSurface } from '@/components/text/monoSurface'
import type { CoolProject, ScreenContent } from '@/data/siteConfig'

const NO_BLURB: string[] = []
const FRAME_ASPECT = 16 / 9
const FRAME_MAX_COLS = 54
const FRAME_MIN_COLS = 12
const PROJECT_GAP = 3

/**
 * /coolstuff body: the intro prose, then one block per live project — title,
 * blurb and a frame embed — flowing down the character grid. Projects with an
 * empty URL or one `resolveEmbed` rejects are skipped entirely.
 */
export default function CoolProjectsBody({
  screen,
  projects,
  prefix = 'coolstuff',
  top = 17,
}: {
  screen: ScreenContent
  projects: CoolProject[]
  prefix?: string
  top?: number
}) {
  const { metrics } = useMonoSurface()
  const blurb = screen.blurb ?? NO_BLURB
  const textCols = flowTextCols(metrics)
  const left = Math.max(2, Math.floor((metrics.cols - textCols) / 2))

  const live = useMemo(
    () =>
      projects.filter(
        (project) =>
          project.url.trim() !== '' && resolveEmbed(project.url, 'frame') !== null,
      ),
    [projects],
  )

  const embedSize = useMemo(() => {
    if (metrics.cols <= 0 || metrics.charWidth <= 0 || metrics.lineHeight <= 0) return null
    const cols = Math.max(FRAME_MIN_COLS, Math.min(FRAME_MAX_COLS, metrics.cols - 4))
    if (cols <= 3 || cols > metrics.cols - 2) return null
    const innerWidth = (cols - 2) * metrics.charWidth
    const innerRows = Math.max(1, Math.round(innerWidth / FRAME_ASPECT / metrics.lineHeight))
    return { cols, rows: innerRows + 2 }
  }, [metrics.cols, metrics.charWidth, metrics.lineHeight])

  const introRows = useMemo(
    () => flowHeight(blurb, { cols: metrics.cols }),
    [blurb, metrics.cols],
  )

  const placed = useMemo(() => {
    if (!embedSize || textCols <= 0) return []
    const items: {
      project: CoolProject
      index: number
      titleLines: string[]
      blurbLines: string[]
      titleRow: number
      blurbRow: number
      embedRow: number
      embedCols: number
      embedRows: number
    }[] = []
    let cursor = top + introRows + 2
    live.forEach((project, index) => {
      const titleLines = wrapLines(project.title, textCols)
      const blurbLines = project.blurb.trim() ? wrapLines(project.blurb, textCols) : []
      const titleRow = cursor
      const blurbRow = titleRow + titleLines.length + 1
      const embedRow = blurbRow + blurbLines.length + (blurbLines.length ? 1 : 0)
      items.push({
        project,
        index,
        titleLines,
        blurbLines,
        titleRow,
        blurbRow,
        embedRow,
        embedCols: embedSize.cols,
        embedRows: embedSize.rows,
      })
      cursor = embedRow + embedSize.rows + PROJECT_GAP
    })
    return items
  }, [embedSize, introRows, live, textCols, top])

  if (metrics.cols <= 0 || textCols <= 0) return null

  return (
    <>
      <MarkdownFlow id={`${prefix}-intro`} content={blurb} top={top} />
      {placed.map(
        ({
          project,
          index,
          titleLines,
          blurbLines,
          titleRow,
          blurbRow,
          embedRow,
          embedCols,
          embedRows,
        }) => (
          <Fragment key={`${prefix}-project-${index}`}>
            <GridText
              id={`${prefix}-project-${index}-title`}
              text={titleLines}
              spacing={0}
              col={left}
              row={titleRow}
              cols={textCols}
              align="start"
              bold
            />
            {blurbLines.length > 0 ? (
              <GridText
                id={`${prefix}-project-${index}-blurb`}
                text={blurbLines}
                spacing={0}
                col={left}
                row={blurbRow}
                cols={textCols}
                align="start"
                opacity={0.85}
              />
            ) : null}
            <GridEmbed
              id={`${prefix}-project-${index}-embed`}
              src={project.url}
              title={project.title}
              kind="frame"
              cols={embedCols}
              rows={embedRows}
              align="center"
              row={embedRow}
            />
          </Fragment>
        ),
      )}
    </>
  )
}
