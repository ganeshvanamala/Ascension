export const energyRibbonVertex = /* glsl */ `
  varying vec2 vRibbon;
  void main() {
    vRibbon = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const energyRibbonFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  uniform float flowTime;
  varying vec2 vRibbon;
  void main() {
    float across = abs(vRibbon.y * 2.0 - 1.0);
    float falloff = (1.0 - smoothstep(0.56, 1.0, across)) * exp(-3.0 * across * across);
    float wick = exp(-34.0 * across * across);
    float surge = pow(0.5 + 0.5 * sin(vRibbon.x * 33.0 - flowTime * 17.0 + across * 2.6), 2.0);
    float breath = 0.68 + 0.32 * sin(vRibbon.x * 6.5 - flowTime * 6.0);
    float ends = smoothstep(0.0, 0.13, vRibbon.x) * (1.0 - smoothstep(0.84, 1.0, vRibbon.x));
    vec3 light = mix(tint, vec3(1.0, 0.94, 0.85), wick * (0.42 + surge * 0.31));
    float opacity = strength * ends * (falloff * (0.19 + breath * 0.12) + wick * (0.30 + surge * 0.34));
    gl_FragColor = vec4(light, opacity);
    #include <colorspace_fragment>
  }
`

export const energySparkVertex = /* glsl */ `
  uniform float pixelScale;
  attribute float sparkSize;
  attribute float sparkOpacity;
  varying float vSparkOpacity;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(295.0 * sparkSize / max(1.0, -viewPosition.z), 1.4, 13.0) * pixelScale;
    vSparkOpacity = sparkOpacity;
  }
`

export const energySparkFragment = /* glsl */ `
  uniform vec3 tint;
  varying float vSparkOpacity;
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r = dot(uv, uv);
    float center = exp(-13.0 * r);
    float glow = (1.0 - smoothstep(0.60, 1.0, r)) * exp(-3.5 * r);
    gl_FragColor = vec4(mix(tint, vec3(1.0, 0.96, 0.91), center * 0.73), vSparkOpacity * (glow * 0.47 + center * 0.53));
    #include <colorspace_fragment>
  }
`
