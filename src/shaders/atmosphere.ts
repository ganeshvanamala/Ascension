export const skyVertex = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const skyFragment = /* glsl */ `
  varying vec3 vDirection;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
  }

  void main() {
    vec3 direction = normalize(vDirection);
    vec3 sun = normalize(vec3(0.51, 0.27, -1.0));
    float alignment = max(dot(direction, sun), 0.0);
    float horizon = smoothstep(-0.02, 0.6, direction.y);
    float afterglow = pow(max(0.0, 1.0 - abs(direction.y - 0.11) * 2.5), 3.0);
    vec3 color = mix(vec3(0.24, 0.181, 0.19), vec3(0.039, 0.048, 0.103), horizon);
    color += vec3(0.10, 0.049, 0.06) * afterglow;
    color += vec3(0.32, 0.115, 0.023) * pow(alignment, 10.0);
    color += vec3(0.61, 0.276, 0.081) * pow(alignment, 66.0);

    float yaw = atan(direction.x, -direction.z);
    vec2 uv = vec2(yaw * 4.2 + direction.y * 2.0, direction.y * 11.3) + vec2(2.2, 1.7);
    vec2 w = vec2(noise(uv * 1.19), noise(uv * 0.88 + 4.12));
    vec2 p = uv + w * 1.4;
    float clouds = noise(p) * 0.57 + noise(p * 2.1) * 0.26 + noise(p * 4.8) * 0.12 + noise(p * 9.6) * 0.05;
    float bank = smoothstep(0.39, 0.67, clouds) * smoothstep(0.016, 0.22, direction.y);
    float silverLining = smoothstep(0.25, 0.59, clouds) * (1.0 - smoothstep(0.51, 0.69, clouds));
    vec3 shadow = vec3(0.035, 0.032, 0.061) + vec3(0.24, 0.101, 0.028) * pow(alignment, 24.0);
    color = mix(color, shadow, bank * 0.81);
    color += vec3(0.35, 0.165, 0.067) * pow(alignment, 30.0) * silverLining;
    color += vec3(0.95, 0.68, 0.39) * smoothstep(0.9986, 0.9996, alignment) * (1.0 - bank * 0.7);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

export const lightVeilVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const lightVeilFragment = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    float falloff = max(1.0 - dot(uv, uv), 0.0);
    gl_FragColor = vec4(color, strength * falloff * falloff * falloff);
    #include <colorspace_fragment>
  }
`

export const waterfallFragment = /* glsl */ `
  uniform float time;
  varying vec2 vUv;
  void main() {
    float x = vUv.x - 0.5;
    float y = vUv.y;
    float threads = sin(x * 131.0 + sin(x * 28.0 + y * 17.0) * 1.6);
    float spray = sin(x * 48.0 + sin(y * 13.0 + time * 0.24) * 2.0);
    float falling = sin(y * 223.0 + time * 15.0 + threads * 3.2 + spray) * 0.5 + 0.5;
    float width = 0.20 + 0.29 * pow(1.0 - y, 1.5) + 0.026 * sin(y * 24.0);
    float edge = 1.0 - smoothstep(width * 0.25, width, abs(x));
    float opacity = edge * (0.49 + threads * 0.17 + spray * 0.19 + falling * 0.12);
    opacity *= smoothstep(0.0, 0.15, y) * (1.0 - smoothstep(0.92, 1.0, y));
    vec3 water = mix(vec3(0.17, 0.29, 0.41), vec3(0.66, 0.84, 0.89), pow(falling, 2.0) * 0.48 + 0.29);
    gl_FragColor = vec4(water, opacity);
    #include <colorspace_fragment>
  }
`

export const templeShaftFragment = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    float x = abs(vUv.x - 0.5);
    float y = vUv.y;
    float width = mix(0.46, 0.16, y);
    float curtain = 1.0 - smoothstep(0.0, width, x);
    float ribbing = 0.56 + 0.28 * sin(x * 47.0 + y * 6.0) + 0.16 * sin(x * 101.0 + y * 13.0);
    float taper = smoothstep(0.03, 0.34, y) * (1.0 - smoothstep(0.85, 1.0, y));
    gl_FragColor = vec4(color, strength * curtain * curtain * taper * ribbing);
    #include <colorspace_fragment>
  }
`
