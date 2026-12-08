import { Color, type Texture } from 'three'
import { essences, findEssence } from '../content/essences'
import type { EssenceId } from '../content/essences'
import { awakeningRegions } from '../world/awakening'
import { createShadowMaterial } from './figures'

function accent(id: EssenceId) {
  const essence = findEssence(id)!
  return { region: awakeningRegions[id].region, color: new Color(essence.color), power: { value: 0 }, sweep: { value: 1 } }
}

export function awakeningMaterial(id: EssenceId, weave: Texture) {
  const mark = accent(id)
  const waist = id === 'projects' ? accent('achievements') : undefined
  const master = { value: 0 }
  const cloth = id === 'vision' || id === 'education'
  const material = createShadowMaterial(cloth)
  material.color.set(cloth ? '#25232c' : '#201f25')
  material.bumpMap = weave
  material.bumpScale = cloth ? 0.021 : 0.012
  material.roughness = cloth ? 0.86 : 0.66
  material.userData.awakening = waist ? [mark, waist] : [mark]
  material.onBeforeCompile = (shader) => {
    shader.uniforms.essenceColor = { value: mark.color }
    shader.uniforms.essencePower = mark.power
    shader.uniforms.essenceSweep = mark.sweep
    shader.uniforms.waistColor = { value: waist?.color ?? mark.color }
    shader.uniforms.waistPower = waist?.power ?? mark.power
    shader.uniforms.waistSweep = waist?.sweep ?? mark.sweep
    shader.uniforms.masterPower = master
    shader.uniforms.masterSpectrum = { value: essences.map(({ color }) => new Color(color)) }
    shader.uniforms.essenceShape = { value: id === 'education' ? 1 : id === 'projects' ? 2 : id === 'vision' ? 3 : id === 'leadership' ? 4 : 0 }
    shader.vertexShader = 'varying vec3 vAwakening;\nvarying vec2 vGarmentUv;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvAwakening = position;\nvGarmentUv = uv;')
    shader.fragmentShader = /* glsl */ `
      varying vec3 vAwakening;
      varying vec2 vGarmentUv;
      uniform vec3 essenceColor;
      uniform float essencePower;
      uniform float essenceSweep;
      uniform vec3 waistColor;
      uniform float waistPower;
      uniform float waistSweep;
      uniform float masterPower;
      uniform vec3 masterSpectrum[7];
      uniform float essenceShape;

      float stitch(float distanceToLine, float width) {
        return 1.0 - smoothstep(width * 0.42, width, abs(distanceToLine));
      }

      float lozenge(vec2 p, vec2 size, float lineWidth) {
        return stitch(abs(p.x) / size.x + abs(p.y) / size.y - 1.0, lineWidth);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      vec2 weave = vGarmentUv * vec2(146.0, 117.0);
      float threads = sin(weave.x) * sin(weave.y) * 0.19 + cos(weave.y * 0.31 + weave.x * 0.14) * 0.07;
      diffuseColor.rgb *= 1.04 + threads;
    `).replace('#include <emissivemap_fragment>', /* glsl */ `
      #include <emissivemap_fragment>
      vec3 p = vAwakening;
      vec2 uv = vGarmentUv;
      float belt = essenceShape == 2.0 ? step(p.y, 1.105) : 0.0;
      float cloak = essenceShape == 3.0 ? 1.0 : 0.0;
      float sides = min(uv.x, 1.0 - uv.x);
      float repetitions = essenceShape == 4.0 ? 3.0 : 2.0;
      vec2 cuff = vec2(fract(uv.x * repetitions) - 0.5, uv.y - 0.185);
      float band = max(stitch(cuff.y + 0.065, 0.016), stitch(cuff.y - 0.064, 0.011) * 0.7);
      float cuffSeal = lozenge(cuff, vec2(0.23, 0.062), 0.16);
      float channels = stitch(fract(uv.x * repetitions + 0.08 * sin(uv.y * 8.8)) - 0.5, 0.055) *
        smoothstep(0.30, 0.49, uv.y) * (1.0 - smoothstep(0.81, 0.95, uv.y));
      float pattern = max(0.78 * band, max(cuffSeal, channels * 0.67));
      if (essenceShape == 1.0) {
        float edgePiping = stitch(sides - 0.024, 0.022);
        float seam = stitch(sides - 0.133 - sin(uv.y * 3.14) * 0.048, 0.012);
        float crown = lozenge(vec2(uv.x - 0.5, uv.y - 0.62), vec2(0.13, 0.2), 0.14);
        pattern = max(0.81 * edgePiping, max(seam * 0.72, crown));
      }
      if (essenceShape == 2.0) {
        float front = 1.0 - smoothstep(-0.18, -0.078, p.z);
        float crest = lozenge(vec2(p.x, p.y - 1.394), vec2(0.115, 0.185), 0.13);
        float inner = lozenge(vec2(p.x, p.y - 1.394), vec2(0.055, 0.094), 0.16);
        float diagonals = stitch(abs(p.x) - (p.y - 1.15) * 0.49, 0.011) *
          smoothstep(1.19, 1.25, p.y) * (1.0 - smoothstep(1.49, 1.58, p.y));
        pattern = max(max(crest, inner * 0.65) * front, 0.68 * diagonals);
        float beltEdge = max(stitch(p.y - 1.073, 0.006), stitch(p.y - 1.021, 0.006));
        float beltMarks = lozenge(vec2(fract(uv.x * 9.0) - 0.5, p.y - 1.047), vec2(0.26, 0.025), 0.23);
        pattern = mix(pattern, max(beltEdge * 0.68, beltMarks), belt);
      }
      if (cloak > 0.5) {
        float edging = max(stitch(sides - 0.028, 0.011), stitch(sides - 0.056, 0.008) * 0.62);
        float seam = stitch(abs(uv.x - 0.5) - 0.105 - sin(uv.y * 3.14) * 0.045, 0.013);
        float tallCrest = lozenge(vec2(uv.x - 0.5, uv.y - 0.55), vec2(0.173, 0.28), 0.10);
        float stitchRun = lozenge(vec2(sides - 0.083, fract(uv.y * 11.0) - 0.5), vec2(0.026, 0.36), 0.24);
        float hem = stitch(uv.y - 0.962, 0.014) * 0.7;
        pattern = max(max(edging, hem), max(max(seam * 0.61, tallCrest), stitchRun * 0.73));
      }
      float edgeFold = stitch(sides - 0.058, 0.022) * smoothstep(0.04, 0.25, uv.y);
      float goldThread = max(pattern * (0.35 + 0.12 * sin(uv.y * 116.0)), cloak * edgeFold * 0.38);
      vec3 lining = vec3(0.101, 0.030, 0.038);
      diffuseColor.rgb = mix(diffuseColor.rgb, lining, 0.83 * cloak * float(!gl_FrontFacing));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.122, 0.069), min(0.68, goldThread));
      float travel = mix(1.0 - uv.y, uv.y, cloak);
      float sweep = mix(essenceSweep, waistSweep, belt);
      float revealed = 1.0 - smoothstep(sweep - 0.12, sweep + 0.045, travel);
      float pulse = stitch(travel - sweep + 0.06, 0.11) * (1.0 - step(1.0, sweep));
      float inlay = max(pattern * (0.78 + pulse * 0.93), pulse * 0.19) * revealed;
      vec3 tint = mix(essenceColor, waistColor, belt);
      totalEmissiveRadiance += mix(tint, vec3(1.0), inlay * 0.13) * mix(essencePower, waistPower, belt) * inlay;
      float arc = fract((uv.x + sin(uv.y * 4.2) * 0.062) * 7.0);
      float stripe = stitch(arc - 0.5, 0.094) * smoothstep(0.08, 0.23, uv.y);
      int tone = int(mod(floor((uv.x + sin(uv.y * 4.2) * 0.062) * 7.0), 7.0));
      float goldHem = cloak * max(stitch(sides - 0.014, 0.013), stitch(uv.y - 0.982, 0.017));
      totalEmissiveRadiance += masterPower * (masterSpectrum[tone] * stripe * (0.66 + cloak * 0.48) + vec3(1.0, 0.43, 0.09) * goldHem);
    `)
  }
  return { material, mark, waist, master }
}
