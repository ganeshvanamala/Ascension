import { makeRandom } from '../utils/random'

const profiles = {
  courtyard: { wind: 0.27, water: 0.18, drone: 0.06, space: 0.13, cutoff: 560 },
  passage: { wind: 0.115, water: 0.055, drone: 0.12, space: 0.34, cutoff: 328 },
  chamber: { wind: 0.065, water: 0.027, drone: 0.155, space: 0.52, cutoff: 280 },
}

export type SoundZone = keyof typeof profiles
type SoundCue = 'blessing' | 'door' | 'essence-claim' | 'ascension'
const themes: Record<SoundCue, number[]> = {
  blessing: [196, 293.66, 392],
  door: [49, 73.42, 98],
  'essence-claim': [261.63, 392, 523.25, 659.25],
  ascension: [130.81, 196, 261.63, 329.63, 392, 523.25, 659.25],
}

export function createSoundscape() {
  const context = new AudioContext()
  const random = makeRandom(19972)
  const { sampleRate } = context
  const bus = context.createGain()
  const space = context.createGain()
  const reverb = context.createConvolver()
  const wind = context.createGain()
  const water = context.createGain()
  const drone = context.createGain()
  const windFilter = context.createBiquadFilter()
  const waterFilter = context.createBiquadFilter()
  const windMotion = context.createGain()
  const master = context.createDynamicsCompressor()
  const noise = context.createBuffer(2, Math.ceil(sampleRate * 5.25), sampleRate)
  const impulse = context.createBuffer(2, Math.ceil(sampleRate * 2.3), sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const grains = noise.getChannelData(channel), tail = impulse.getChannelData(channel)
    let brown = 0
    for (let sample = 0; sample < grains.length; sample++) {
      const white = random() * 2 - 1
      brown = (brown + white * 0.024) / 1.024
      const edge = Math.min(1, sample / 720, (grains.length - 1 - sample) / 720)
      grains[sample] = (brown * 2.8 + white * 0.31) * edge
    }
    for (let sample = 0; sample < tail.length; sample++) {
      const t = sample / sampleRate
      const swell = Math.min(1, Math.max(0, (t - 0.034) * 25))
      tail[sample] = (random() * 2 - 1) * swell * Math.exp(-t * 3.2) * 0.42
    }
  }
  reverb.buffer = impulse
  windFilter.type = 'lowpass'
  windFilter.Q.value = 0.48
  waterFilter.type = 'bandpass'
  waterFilter.frequency.value = 932
  waterFilter.Q.value = 0.49
  master.threshold.value = -20
  master.ratio.value = 3
  for (const level of [wind, water, drone, space]) level.gain.value = 0
  bus.gain.value = 0
  bus.connect(master).connect(context.destination)
  space.connect(reverb).connect(bus)
  windFilter.connect(wind).connect(bus)
  wind.connect(space)
  waterFilter.connect(water).connect(bus)
  water.connect(space)
  drone.connect(bus)
  drone.connect(space)
  const air = context.createBufferSource()
  air.buffer = noise
  air.loop = true
  air.connect(windFilter)
  air.connect(waterFilter)
  air.start()
  const breeze = context.createOscillator()
  breeze.frequency.value = 0.15
  windMotion.gain.value = 46
  breeze.connect(windMotion).connect(windFilter.frequency)
  breeze.start()
  for (const [frequency, volume] of [[49, 0.19], [73.37, 0.14], [98.11, 0.12], [146.93, 0.047]]) {
    const voice = context.createOscillator()
    const harmonic = context.createGain()
    voice.frequency.value = frequency
    harmonic.gain.value = volume
    voice.connect(harmonic).connect(drone)
    voice.start()
  }

  return {
    context,
    setZone(zone: SoundZone) {
      const mix = profiles[zone], now = context.currentTime
      wind.gain.setTargetAtTime(mix.wind, now, 0.54)
      water.gain.setTargetAtTime(mix.water, now, 0.72)
      drone.gain.setTargetAtTime(mix.drone, now, 0.67)
      space.gain.setTargetAtTime(mix.space, now, 0.6)
      windFilter.frequency.setTargetAtTime(mix.cutoff, now, 0.66)
    },
    play() {
      bus.gain.setTargetAtTime(0.73, context.currentTime, 0.12)
      return context.resume()
    },
    cue(cue: SoundCue) {
      const now = context.currentTime
      for (const [index, frequency] of themes[cue].entries()) {
        const start = now + (cue === 'door' ? 0.17 : 0.24) * index
        const decay = cue === 'ascension' ? 3.3 : 1.8
        const note = context.createOscillator()
        const level = context.createGain()
        note.type = cue === 'door' ? 'triangle' : 'sine'
        note.frequency.value = frequency
        level.gain.setValueAtTime(0.0003, start)
        level.gain.exponentialRampToValueAtTime((cue === 'ascension' ? 0.065 : 0.046) * 0.89 ** index, start + 0.105)
        level.gain.exponentialRampToValueAtTime(0.0003, start + decay)
        note.connect(level).connect(bus)
        level.connect(space)
        note.addEventListener('ended', () => { note.disconnect(); level.disconnect() }, { once: true })
        note.start(start)
        note.stop(start + decay + 0.015)
      }
    },
  }
}
