// Canvas renderer for studio element lists. Interprets the exact
// same elements that the SVG serializer writes, so the on-screen
// canvas, the PNG download, and the SVG download never diverge.

const TAU = Math.PI * 2

function tracePath(ctx, d) {
  const tokens = String(d).match(/[MLQCZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []
  let i = 0
  let command = null
  const num = () => Number.parseFloat(tokens[i++])
  ctx.beginPath()
  while (i < tokens.length) {
    if (/^[MLQCZ]$/i.test(tokens[i])) {
      command = tokens[i].toUpperCase()
      i += 1
      if (command === 'Z') {
        ctx.closePath()
        continue
      }
    }
    if (command === 'M') {
      ctx.moveTo(num(), num())
      command = 'L'
    } else if (command === 'L') {
      ctx.lineTo(num(), num())
    } else if (command === 'Q') {
      ctx.quadraticCurveTo(num(), num(), num(), num())
    } else if (command === 'C') {
      ctx.bezierCurveTo(num(), num(), num(), num(), num(), num())
    } else {
      i += 1
    }
  }
}

function paint(ctx, el) {
  if (el.fill && el.fill !== 'none') {
    ctx.fillStyle = el.fill
    ctx.fill()
  }
  if (el.stroke && el.stroke !== 'none') {
    ctx.strokeStyle = el.stroke
    ctx.lineWidth = el.strokeWidth ?? 1
    ctx.stroke()
  }
}

function drawElement(ctx, el) {
  ctx.save()
  ctx.globalAlpha = el.opacity ?? 1
  if (el.lineCap) ctx.lineCap = el.lineCap
  if (el.lineJoin) ctx.lineJoin = el.lineJoin

  if (el.type === 'circle') {
    ctx.beginPath()
    ctx.arc(el.cx, el.cy, el.r, 0, TAU)
    paint(ctx, el)
  } else if (el.type === 'ellipse') {
    ctx.beginPath()
    ctx.ellipse(el.cx, el.cy, el.rx, el.ry, ((el.rotate ?? 0) * Math.PI) / 180, 0, TAU)
    paint(ctx, el)
  } else if (el.type === 'rect') {
    ctx.beginPath()
    ctx.rect(el.x, el.y, el.width, el.height)
    paint(ctx, el)
  } else if (el.type === 'line') {
    ctx.beginPath()
    ctx.moveTo(el.x1, el.y1)
    ctx.lineTo(el.x2, el.y2)
    ctx.strokeStyle = el.stroke
    ctx.lineWidth = el.strokeWidth ?? 1
    ctx.stroke()
  } else if (el.type === 'polygon') {
    ctx.beginPath()
    el.points.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
    paint(ctx, el)
  } else if (el.type === 'path') {
    tracePath(ctx, el.d)
    paint(ctx, el)
  } else if (el.type === 'text') {
    ctx.font = `${el.fontWeight ?? 'normal'} ${el.fontSize}px ${el.fontFamily}`
    ctx.textAlign = el.anchor === 'middle' ? 'center' : el.anchor === 'end' ? 'right' : 'left'
    ctx.textBaseline = 'middle'
    try {
      if (el.letterSpacing) ctx.letterSpacing = `${el.letterSpacing}px`
    } catch {
      // Letter spacing is decorative; older engines may omit it.
    }
    ctx.fillStyle = el.fill
    ctx.fillText(el.text, el.x, el.y)
  }
  ctx.restore()
}

export function drawArtwork(ctx, artwork) {
  const { width, height } = artwork
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  for (const stop of artwork.backgroundStops) gradient.addColorStop(stop.offset, stop.color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  for (const el of artwork.elements) drawElement(ctx, el)
}
