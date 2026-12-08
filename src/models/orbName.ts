import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Essence } from '../content/essences'

export function createOrbName({ section, color }: Essence) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 192
  const ink = canvas.getContext('2d')
  if (!ink) return new CanvasTexture(canvas)

  const x = canvas.width / 2
  const y = 89
  ink.font = '600 80px "Palatino Linotype", Palatino, Georgia, serif'
  ink.textAlign = 'center'
  ink.textBaseline = 'middle'
  const half = Math.min(302, ink.measureText(section).width / 2)

  ink.save()
  ink.translate(x, y)
  ink.scale((half + 54) / 87, 0.68)
  const haze = ink.createRadialGradient(0, 0, 5, 0, 0, 87)
  haze.addColorStop(0, 'rgba(11,8,17,.92)')
  haze.addColorStop(0.69, 'rgba(11,8,17,.78)')
  haze.addColorStop(1, 'rgba(11,8,17,0)')
  ink.fillStyle = haze
  ink.fillRect(-87, -87, 174, 174)
  ink.restore()

  ink.shadowColor = color
  ink.shadowBlur = 25
  ink.lineWidth = 3.5
  ink.strokeStyle = color
  ink.strokeText(section, x, y, 604)
  ink.shadowBlur = 0
  ink.lineWidth = 5
  ink.strokeStyle = '#17111c'
  ink.strokeText(section, x, y, 604)
  ink.fillStyle = '#fff4e3'
  ink.fillText(section, x, y, 604)
  ink.globalAlpha = 0.70
  ink.fillStyle = color
  ink.fillText(section, x, y, 604)

  ink.shadowBlur = 12
  ink.strokeStyle = color
  ink.lineWidth = 2
  ink.beginPath()
  ink.moveTo(x - half * 0.69, 144)
  ink.lineTo(x - 13, 144)
  ink.moveTo(x + 13, 144)
  ink.lineTo(x + half * 0.69, 144)
  ink.stroke()
  ink.beginPath()
  ink.moveTo(x, 137)
  ink.lineTo(x + 7, 144)
  ink.lineTo(x, 151)
  ink.lineTo(x - 7, 144)
  ink.closePath()
  ink.fill()

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
