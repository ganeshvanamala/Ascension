import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const origin = new URL(process.env.ASCENSION_TEST_URL || 'http://127.0.0.1:5173/')
const cdp = process.env.ASCENSION_BROWSER || 'http://127.0.0.1:9227'
const output = 'test-results/phase-2'
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))
const tab = await (await fetch(cdp + '/json/new?about:blank', { method: 'PUT' })).json()
const socket = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})
const pending = new Map()
const browserErrors = []
const warnings = new Set()
let serial = 0

socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data)
  if (pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(JSON.stringify(message.error)))
    else resolve(message.result)
  }
  if (message.method === 'Runtime.exceptionThrown') browserErrors.push(message.params.exceptionDetails.text)
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') browserErrors.push(message.params.entry.text)
  if (message.method === 'Runtime.consoleAPICalled') {
    const { args, type } = message.params
    const line = args.map((arg) => arg.value ?? arg.description).join(' ')
    if (type === 'error') browserErrors.push(line)
    if (type === 'warning') warnings.add(line)
  }
})

function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression) {
  const response = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text)
  return response.result.value
}

async function until(expression, description, timeout = 30_000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try { if (await evaluate(expression)) return } catch { /* The page may still be loading. */ }
    await wait(100)
  }
  throw new Error(`${description} timed out. ${JSON.stringify(await evaluate(`({ sample: window.__ascensionWorld?.sample(), body: document.body.innerText })`))}. ${browserErrors.join('\n')}`)
}

async function navigate(hash = '', debug = true) {
  const url = new URL(origin)
  if (debug) url.searchParams.set('world-debug', '1')
  url.hash = hash
  await command('Page.navigate', { url: 'about:blank' })
  await command('Page.navigate', { url: url.href })
}

function viewport(width, height, mobile = false) {
  return command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
}

async function screenshot(name) {
  const result = await command('Page.captureScreenshot', { format: 'png', fromSurface: true })
  await writeFile(`${output}/${name}.png`, Buffer.from(result.data, 'base64'))
}

const sample = 'window.__ascensionWorld?.sample()'
const no3d = "!document.querySelector('canvas') && !performance.getEntriesByType('resource').some(entry => ['JourneyCanvas', 'PalaceWorld', '/.vite/deps/three'].some(fragment => entry.name.includes(fragment)))"
const entry = "document.querySelector('.entry-button')"
const arrival = "Boolean(document.querySelector('.entrance--arrival'))"
const keyCodes = {
  KeyW: ['w', 87], KeyA: ['a', 65], KeyS: ['s', 83], KeyD: ['d', 68], KeyQ: ['q', 81],
  ArrowDown: ['ArrowDown', 40], ArrowRight: ['ArrowRight', 39], ShiftLeft: ['Shift', 16], Space: [' ', 32],
}

function key(code, down, modifiers = 0) {
  const [key, virtual] = keyCodes[code]
  return command('Input.dispatchKeyEvent', { type: down ? 'rawKeyDown' : 'keyUp', key, code, modifiers,
    windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual })
}

async function hold(codes, expression, description) {
  const sprint = codes.includes('ShiftLeft')
  for (const code of codes) await key(code, true, sprint ? 8 : 0)
  try { await until(expression, description) }
  finally { for (const code of [...codes].reverse()) await key(code, false) }
}

async function place(x, y, z, valid = true) {
  assert.equal(await evaluate(`window.__ascensionWorld.relocate(${JSON.stringify({ x, y, z })})`), valid, `relocate ${x}, ${y}, ${z}`)
}

async function drag(fromX, fromY, toX, toY) {
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, x: fromX, y: fromY, clickCount: 1 })
  await command('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, x: toX, y: toY })
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, x: toX, y: toY, clickCount: 1 })
}

async function touchSelector(selector, offsetY = 0) {
  const target = await evaluate(`(() => { const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }; })()`)
  await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [target] })
  if (offsetY) await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: target.x, y: target.y + offsetY }] })
}

const meter = "(() => { window.qaFrames = []; let last = 0; const start = performance.now(); function frame(time) { if (last) window.qaFrames.push(time - last); last = time; if (time - start < 3500) requestAnimationFrame(frame); }; requestAnimationFrame(frame); })()"

try {
  await mkdir(output, { recursive: true })
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await command(`${domain}.enable`)
  await command('Page.bringToFront')
  await viewport(1100, 700)
  await navigate('portfolio', false)
  await until("document.querySelectorAll('.portfolio-section').length === 7", 'direct portfolio')
  assert.equal(await evaluate(no3d), true)
  await evaluate("localStorage.removeItem('ascension.journey'); localStorage.removeItem('ascension.settings')")
  await navigate()
  await until("document.querySelector('main')?.dataset.sceneReady === 'true'", 'approved landing')
  await screenshot('landing-regression')
  await evaluate(`${entry}.click()`)
  await until("Boolean(document.querySelector('.entrance--crossing .entry-button:disabled'))", 'cinematic starts')
  await until(sample, 'controller receives control')
  await until(`${sample}.route >= 2`, 'initial route')
  assert.equal(await evaluate("document.querySelector('.movement-tutorial').getAttribute('aria-hidden')"), 'false')
  const renderer = await evaluate(`(() => { const gl = document.querySelector('canvas').getContext('webgl2'); const info = gl.getExtension('WEBGL_debug_renderer_info'); return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })()`)
  await screenshot('approach')

  await evaluate(meter)
  await hold(['KeyW'], `${sample}.position.z < 13.35`, 'walk forward')
  const walk = await evaluate(sample)
  assert.ok(walk.speed > 1.9 && walk.speed <= 3.4)
  await until("document.querySelector('.movement-tutorial').getAttribute('aria-hidden') === 'true'", 'tutorial fades')
  await place(-1.15, 0, 15.5)
  await hold(['KeyW', 'KeyD'], `${sample}.position.x > 0.15 && ${sample}.position.z < 14.2`, 'diagonal movement')
  const diagonal = await evaluate(sample)
  assert.ok(diagonal.position.x > -1.15 && diagonal.position.z < 15.5)
  assert.ok(diagonal.speed <= 3.4)
  await place(-1.15, 0, 15.5)
  await hold(['ShiftLeft', 'KeyW'], `${sample}.speed > 5.35`, 'sprinting')
  assert.ok((await evaluate(sample)).speed < 6.48)
  await place(-1.15, 0, 15.5)
  await drag(720, 406, 555, 420)
  await until(`${sample}.cameraYaw > 0.55`, 'mouse orbit')
  await hold(['KeyW'], `${sample}.position.x < -2.23 && ${sample}.position.z < 14.25`, 'camera-relative movement')
  await drag(555, 420, 720, 406)
  await until(`Math.abs(${sample}.cameraYaw + 0.018) < 0.002`, 'restore orbit')

  await place(0, 0, -4)
  await hold(['ShiftLeft', 'KeyW'], `${sample}.position.z < -10.75 && ${sample}.speed < 0.45`, 'sprint up the stairs and stop at door')
  const door = await evaluate(sample)
  assert.ok(door.position.z > -10.96)
  assert.equal(door.position.y, 2.52)
  await screenshot('sealed-gate')
  await hold(['ArrowDown'], `${sample}.position.z > -5.1 && ${sample}.position.y < 0.02`, 'descend stairs')

  await place(9.66, 0, 3.1)
  await hold(['KeyW'], `${sample}.position.z < 2.25 && ${sample}.speed < 0.35`, 'statue collider')
  assert.ok((await evaluate(sample)).position.z > 2.0)
  await place(9.66, 0, -3.1)
  await until(`${sample}.cameraDistance < 2.8`, 'camera retracts behind statue')
  await place(0.1, 0, 13.0)
  await until(`${sample}.cameraDistance > 6.85`, 'restore camera clearance')

  await place(-12.329, 0, 22.15)
  await hold(['ShiftLeft', 'KeyW'], `${sample}.contact === 'courtyard-rock-1'`, 'rock collider at sprint speed')
  const rock = (await evaluate(sample)).position
  assert.ok(Math.hypot(rock.x + 12.3, rock.z - 19) > 1.55, JSON.stringify(rock))
  await drag(522, 410, 709, 392)
  await until(`${sample}.cameraYaw < -0.52`, 'look along the ruined cloister')
  await screenshot('western-cloister')
  await drag(709, 392, 522, 410)
  await until(`Math.abs(${sample}.cameraYaw + 0.018) < 0.028`, 'settle camera before boundary test')
  await place(15.6, 0, 28.8)
  await hold(['ArrowRight'], `${sample}.position.x > 19.8 && ${sample}.speed < 0.35`, 'exterior wall collision')
  assert.ok((await evaluate(sample)).position.x < 20.55)
  await place(5.4, 0, 31)
  await hold(['KeyS'], `${sample}.position.z > 32.8 && ${sample}.speed < 0.35`, 'south boundary')
  assert.ok((await evaluate(sample)).position.z < 33.2)
  await place(0, -3, 300, false)
  assert.equal((await evaluate(sample)).position.z, 15.5)

  await key('KeyW', true)
  await until(`${sample}.position.z < 14.8`, 'moving before focus loss')
  await evaluate("window.dispatchEvent(new Event('blur'))")
  await until(`${sample}.speed < 0.03`, 'blur resets movement')
  await key('KeyW', false)
  await place(-3.65, 0, -5)
  await hold(['KeyW'], `${sample}.guide === 'reached'`, 'guardian proximity')
  assert.match(await evaluate("document.querySelector('.objective [role=status]').textContent"), /reached the Ancient Guardian/)
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('ascension.journey')).value.tutorialCompleted"), true)
  assert.equal(await evaluate("Object.keys(JSON.parse(localStorage.getItem('ascension.journey')).value).join(',')"), 'checkpoint,tutorialCompleted')
  const frameTimes = await evaluate('window.qaFrames.slice().sort((a, b) => a - b)')
  console.log('Desktop and collisions passed.', JSON.stringify({ renderer, metrics: walk, frameCallbacks: frameTimes.length,
    p95FrameCallbackMs: frameTimes[Math.floor(frameTimes.length * 0.95)], door }))

  await viewport(390, 844, true)
  await command('Emulation.setTouchEmulationEnabled', { enabled: true })
  await navigate()
  await until(`${entry}?.textContent.includes('Continue Journey')`, 'resume entry')
  await touchSelector('.entry-button')
  await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await until(sample, 'mobile resume')
  assert.equal((await evaluate(sample)).position.z, 15.5)
  await until("Boolean(document.querySelector('[data-world-joystick]'))", 'mobile joystick')
  await touchSelector('[data-world-joystick]', -39)
  await until(`${sample}.position.z < 13.4`, 'mobile joystick moves the player')
  await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await until(`${sample}.speed < 0.05`, 'mobile input ends')
  await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 325, y: 464 }] })
  await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 260, y: 464 }] })
  await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await until(`${sample}.cameraYaw > 0.15`, 'touch camera rotation')
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth && window.scrollY === 0'), true)
  await screenshot('mobile-courtyard')

  await viewport(960, 640)
  await command('Emulation.setTouchEmulationEnabled', { enabled: false })
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await navigate()
  await until(`Boolean(${entry})`, 'reduced landing')
  assert.equal(await evaluate(no3d), true)
  await evaluate(`${entry}.focus()`)
  await key('Space', true)
  await key('Space', false)
  await until(arrival, 'reduced-motion keyboard arrival')
  await evaluate("document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  await until("Boolean(document.querySelector('.portfolio-intro [role=status]'))", 'lost-context fallback')
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('ascension.journey')).value.checkpoint"), 'courtyard')
  await command('Page.addScriptToEvaluateOnNewDocument', { source: "const getContext = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...rest) { return type.startsWith('webgl') ? null : getContext.call(this, type, ...rest) }" })
  await navigate()
  await until(`Boolean(${entry})`, 'landing with unavailable WebGL')
  await evaluate(`${entry}.click()`)
  await until("Boolean(document.querySelector('.portfolio-intro [role=status]'))", 'unsupported WebGL fallback')
  assert.equal(await evaluate(no3d), true)
  assert.deepEqual(browserErrors, [])
  console.log('Mobile, resume, reduced motion and fallback passed.', JSON.stringify({ warnings: [...warnings] }))
} finally {
  socket.close()
  await fetch(cdp + '/json/close/' + tab.id).catch(() => {})
}
