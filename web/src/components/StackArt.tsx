import { useEffect, useRef } from 'react'

const WIDTH = 1240
const HEIGHT = 940

/** The stack of sheets on the home page. Drawing by Lucía Paz. */
export function StackArt() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = canvas.current?.getContext('2d')
    if (g) draw(g)
  }, [])
  return <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
}

function draw(g: CanvasRenderingContext2D) {
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, WIDTH, HEIGHT)
  g.scale(1.84, 1.84)
  g.translate(299, 230)
  g.transform(0.86, -0.43, 0.86, 0.43, 0, 0)
  slab(g, -175, -112, 350, 224, '#c89865', -53, true)
  slab(g, -174, -111, 348, 222, '#913923', -30)
  slab(g, -174, -111, 196, 222, '#e8b980', -6, true)
  slab(g, 29, -111, 145, 119, '#b5c99a', -6)
  slab(g, 29, 15, 145, 96, '#f6c451', -6)
  slab(g, -151, -93, 121, 128, '#c6a6db', 39)
  slab(g, -151, 42, 121, 51, '#ef663f', 39)
}

function slab(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, lift: number, grain = false) {
  g.save()
  g.translate(x - lift, y - lift)
  g.fillStyle = color
  g.shadowColor = '#43220945'
  g.shadowBlur = 32
  g.shadowOffsetY = 30
  g.fillRect(0, 0, w, h)
  g.shadowColor = 'transparent'
  for (let edge = 12; edge >= 0; edge--) {
    g.fillStyle = color
    g.fillRect(edge, edge, w, h)
    g.fillStyle = 'rgba(50,20,10,.25)'
    g.fillRect(edge, edge, w, h)
  }
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  g.beginPath()
  g.rect(0, 0, w, h)
  g.clip()
  for (let i = 0; i < (w * h) / 3; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#fff7e625' : '#3a180d15'
    g.fillRect(Math.random() * w, Math.random() * h, 1, 0.8)
  }
  if (grain) {
    for (let i = 0; i < h * 2; i++) {
      g.beginPath()
      g.strokeStyle = '#6b340d20'
      g.lineWidth = Math.random() * 1.5
      g.moveTo(0, i / 2)
      g.bezierCurveTo(w * 0.45, i / 2 + 15 * Math.sin(i / 28), w * 0.55, i / 2 - 14, w, i / 2)
      g.stroke()
    }
  }
  g.restore()
}
