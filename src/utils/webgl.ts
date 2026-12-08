export type GraphicsTier = 'standard' | 'low'

export function checkWorldGraphics(): GraphicsTier | null {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) return null
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return typeof renderer === 'string' && /swiftshader|llvmpipe|software/i.test(renderer) ? 'low' : 'standard'
  } catch {
    return null
  }
}
