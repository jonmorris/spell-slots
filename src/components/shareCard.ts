import { NAME_LENGTH, starRings, winLines, wrapText, type Win } from '../game/share'

/* Draws a win as a picture, on the device. Everything is drawn by hand on the canvas,
   the crest included, so the page's rules never have to allow made-up image addresses. */

/** Four by five, the tallest shape a feed shows whole. */
export const CARD = { width: 1080, height: 1350 }

const MIDDLE = CARD.width / 2
const CENTER = 500

/** The app's own colors, so the picture follows them. */
const color = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()

function star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4
    const r = i % 2 ? size * 0.3 : size
    ctx.lineTo(x + r * Math.sin(angle), y - r * Math.cos(angle))
  }
  ctx.fill()
}

function rays(ctx: CanvasRenderingContext2D, count: number, length: number) {
  for (let i = 0; i < count; i++) {
    ctx.save()
    ctx.translate(MIDDLE, CENTER)
    ctx.rotate((i * 2 * Math.PI) / count)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-24, -length * (i % 2 ? 0.82 : 1))
    ctx.lineTo(24, -length * (i % 2 ? 0.82 : 1))
    ctx.fill()
    ctx.restore()
  }
}

function outlineOf(el: SVGElement): Path2D | null {
  const n = (name: string) => Number(el.getAttribute(name) ?? 0)
  if (el instanceof SVGPathElement) return new Path2D(el.getAttribute('d') ?? '')
  const path = new Path2D()
  if (el instanceof SVGCircleElement) path.arc(n('cx'), n('cy'), n('r'), 0, 2 * Math.PI)
  else if (el instanceof SVGRectElement) {
    const [x, y, w, h, r] = [n('x'), n('y'), n('width'), n('height'), n('rx')]
    path.moveTo(x + r, y)
    path.arcTo(x + w, y, x + w, y + h, r)
    path.arcTo(x + w, y + h, x, y + h, r)
    path.arcTo(x, y + h, x, y, r)
    path.arcTo(x, y, x + w, y, r)
    path.closePath()
  } else return null
  return path
}

/** Copies the crest from the page, `size` across, in the style the player picked. */
function drawCrest(ctx: CanvasRenderingContext2D, crest: SVGSVGElement, size: number) {
  const scale = size / crest.clientWidth
  for (const el of crest.querySelectorAll<SVGGraphicsElement>('path, circle, rect')) {
    const path = outlineOf(el)
    const at = el.getCTM()
    if (!path || !at) continue
    const { fill, stroke, strokeWidth } = getComputedStyle(el)
    ctx.save()
    ctx.translate(MIDDLE - size / 2, CENTER - size / 2)
    ctx.scale(scale, scale)
    ctx.transform(at.a, at.b, at.c, at.d, at.e, at.f)
    ctx.lineJoin = 'round'
    if (fill !== 'none') {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
    if (stroke !== 'none') {
      ctx.strokeStyle = stroke
      ctx.lineWidth = parseFloat(strokeWidth)
      ctx.stroke(path)
    }
    ctx.restore()
  }
}

/** Draws the whole card. A level needs its crest, taken from the page. */
export function drawCard(canvas: HTMLCanvasElement, win: Win, crest: SVGSVGElement | null) {
  canvas.width = CARD.width
  canvas.height = CARD.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const family = getComputedStyle(document.body).fontFamily
  const write = (text: string, y: number, size: number, fill: string, weight = 500) => {
    ctx.font = `${weight} ${size}px ${family}`
    ctx.fillStyle = fill
    ctx.fillText(text, MIDDLE, y)
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = color('bg')
  ctx.fillRect(0, 0, CARD.width, CARD.height)

  if (win.kind === 'level') {
    ctx.fillStyle = color('violet-deep')
    rays(ctx, 24, 470)
    if (crest) drawCrest(ctx, crest, 480)
    write(String(win.level), CENTER, 150, color('text'))
  } else {
    const { size, rings } = starRings(win.days, 230, 430)
    ctx.save()
    // A few days fill the picture as much as a year does.
    const zoom = Math.min(1.5, 430 / (rings[rings.length - 1]?.radius ?? 430))
    ctx.translate(MIDDLE, CENTER)
    ctx.scale(zoom, zoom)
    ctx.translate(-MIDDLE, -CENTER)
    ctx.fillStyle = color('violet-deep')
    ctx.beginPath()
    ctx.arc(MIDDLE, CENTER, 178, 0, 2 * Math.PI)
    ctx.fill()
    ctx.strokeStyle = color('violet-line')
    ctx.lineWidth = 2
    for (const ring of rings) {
      ctx.beginPath()
      ctx.arc(MIDDLE, CENTER, ring.radius, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.fillStyle = color('gold')
    rings.forEach((ring, i) => {
      for (let n = 0; n < ring.stars; n++) {
        // Every other ring is turned by half a step, so the stars don't line up in spokes.
        const angle = ((n + (i % 2) / 2) * 2 * Math.PI) / ring.stars
        star(ctx, MIDDLE + ring.radius * Math.sin(angle), CENTER - ring.radius * Math.cos(angle), size)
      }
    })
    write(win.days.toLocaleString(), CENTER - 24, win.days > 999 ? 110 : 150, color('text'))
    write('days', CENTER + 82, 48, color('muted'))
    ctx.restore()
  }

  const { title, under } = winLines(win)
  const fits = (size: number) => {
    ctx.font = `500 ${size}px ${family}`
    return wrapText(title.slice(0, NAME_LENGTH), CARD.width - 160, (text) => ctx.measureText(text).width)
  }
  // Smaller only when the name needs it.
  const size = [76, 64, 52].find((s) => fits(s).length <= 2) ?? 44
  const lines = fits(size).slice(0, 4)
  const step = size * 1.2
  const middle = under ? 1045 : 1090
  lines.forEach((line, i) => write(line, middle + (i - (lines.length - 1) / 2) * step, size, color('text')))
  if (under) write(under, 1135, 48, color('gold'))

  write('Spell Slots', 1272, 34, color('muted'))
}
