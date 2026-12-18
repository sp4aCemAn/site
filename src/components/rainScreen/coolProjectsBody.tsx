'use client'

import { Fragment, useMemo } from 'react'
import { resolveEmbed } from '@/components/text/embedUrl'
import GridEmbed from '@/components/text/gridEmbed'
import GridText from '@/components/text/gridText'
import MarkdownFlow, { flowHeight, flowTextCols } from '@/components/text/markdownFlow'
import { wrapLines } from '@/components/text/markdownGrid'
import { useMonoSurface } from '@/components/text/monoSurface'
import TextButton, { textButtonRows } from '@/components/text/textButton'
import { TITLE_TOP } from '@/components/rainScreen/screenBody'
import type { CoolProject, ScreenContent } from '@/data/siteConfig'

const NO_BLURB: string[] = []
const FRAME_ASPECT = 16 / 9
const FRAME_MAX_COLS = 54
const FRAME_MIN_COLS = 12
const PROJECT_GAP = 3
/** Gap between an embed and its credit row. */
const CREDIT_GAP = 1
/** Gap between a credit row and the repo row below it. */
const REPO_GAP = 1
/** TextButton box height: label row plus one pad row above and below. */
const CREDIT_ROWS = textButtonRows()

type CoolMetrics = {
  cols: number
  charWidth: number
  lineHeight: number
}

function isValidSize(size: unknown): size is [number, number] {
  return (
    Array.isArray(size) &&
    size.length === 2 &&
    Number.isInteger(size[0]) &&
    Number.isInteger(size[1]) &&
    size[0] > 0 &&
    size[1] > 0
  )
}

/**
 * Resolve a project's frame size in cells. Explicit valid [cols, rows] sizes
 * are clamped to fit the surface (borders included); missing or invalid sizes
 * fall back to the original aspect-based sizing. Returns null when the
 * surface metrics are not ready or the fallback frame does not fit.
 */
export function resolveCoolSize(
  size: CoolProject['size'],
  metrics: CoolMetrics,
): { cols: number; rows: number } | null {
  if (metrics.cols <= 0 || metrics.charWidth <= 0 || metrics.lineHeight <= 0) return null
  if (isValidSize(size)) {
    // Columns are clamped to `metrics.cols - 2`, so the upper fit bound always
    // holds; the lower bound can only miss at `metrics.cols <= 5`, which is
    // unreachable while `flowTextCols` floors at 24 (WP2/§4.4 item 1).
    return {
      cols: Math.max(3, Math.min(size[0], metrics.cols - 2)),
      rows: Math.max(3, size[1]),
    }
  }
  const cols = Math.max(FRAME_MIN_COLS, Math.min(FRAME_MAX_COLS, metrics.cols - 4))
  if (cols <= 3 || cols > metrics.cols - 2) return null
  const innerWidth = (cols - 2) * metrics.charWidth
  const innerRows = Math.max(1, Math.round(innerWidth / FRAME_ASPECT / metrics.lineHeight))
  return { cols, rows: innerRows + 2 }
}

/**
 * /coolstuff body: the intro prose, then one block per live project — title,
 * blurb and a frame embed — flowing down the character grid. Projects with an
 * empty URL or one `resolveEmbed` rejects are skipped entirely.
 */
export default function CoolProjectsBody({
  screen,
  projects,
  prefix = 'coolstuff',
  top = TITLE_TOP,
}: {
  screen: ScreenContent
  projects: CoolProject[]
  prefix?: string
  top?: number
}) {
  const { metrics } = useMonoSurface()
  const { cols, charWidth, lineHeight } = metrics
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

  const introRows = useMemo(
    () => flowHeight(blurb, { cols: metrics.cols }, { gap: 1 }),
    [blurb, metrics.cols],
  )

  const placed = useMemo(() => {
    if (textCols <= 0) return []
    const sizeMetrics = { cols, charWidth, lineHeight }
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
      creditRow: number | null
      repoRow: number | null
    }[] = []
    let cursor = top + introRows + 2
    live.forEach((project, index) => {
      const size = resolveCoolSize(project.size, sizeMetrics)
      if (!size) return
      const titleLines = wrapLines(project.title, textCols)
      const blurbLines = project.blurb.trim() ? wrapLines(project.blurb, textCols) : []
      const titleRow = cursor
      const blurbRow = titleRow + titleLines.length + 1
      const embedRow = blurbRow + blurbLines.length + (blurbLines.length ? 1 : 0)
      const creditRow = project.credit ? embedRow + size.rows + CREDIT_GAP : null
      // With no credit, the repo row takes the credit row's place below the embed.
      const repoRow = project.repo
        ? creditRow !== null
          ? creditRow + CREDIT_ROWS + REPO_GAP
          : embedRow + size.rows + CREDIT_GAP
        : null
      items.push({
        project,
        index,
        titleLines,
        blurbLines,
        titleRow,
        blurbRow,
        embedRow,
        embedCols: size.cols,
        embedRows: size.rows,
        creditRow,
        repoRow,
      })
      const blockBottom =
        repoRow !== null
          ? repoRow + CREDIT_ROWS
          : creditRow !== null
            ? creditRow + CREDIT_ROWS
            : embedRow + size.rows
      cursor = blockBottom + PROJECT_GAP
    })
    return items
  }, [introRows, live, cols, charWidth, lineHeight, textCols, top])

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
          creditRow,
          repoRow,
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
            {creditRow !== null && project.credit ? (
              <TextButton
                id={`${prefix}-project-${index}-credit`}
                label={project.credit.label}
                href={project.credit.href}
                external
                row={creditRow}
                // Left-align the box with the prose; `col` is the label, pad shifts the border.
                col={left + 2}
                align="start"
                pad={2}
              />
            ) : null}
            {repoRow !== null && project.repo ? (
              <TextButton
                id={`${prefix}-project-${index}-repo`}
                label={project.repo.label}
                href={project.repo.href}
                external
                row={repoRow}
                col={left + 2}
                align="start"
                pad={2}
              />
            ) : null}
          </Fragment>
        ),
      )}
    </>
  )
}
