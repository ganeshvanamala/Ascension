export const orbVaryings = /* glsl */ `
  varying vec3 vOrbSurface;
  varying vec3 vOrbNormal;
  varying vec3 vOrbView;
`

export const orbNoise = /* glsl */ `
  float orbHash(vec3 q) {
    q = fract(q * 0.3183099 + vec3(0.13, 0.39, 0.73)) * 17.0;
    return fract(q.x * q.y * q.z * (q.x + q.y + q.z));
  }
  float orbNoise(vec3 q) {
    vec3 i = floor(q);
    vec3 f = smoothstep(0.0, 1.0, fract(q));
    return mix(
      mix(mix(orbHash(i), orbHash(i + vec3(1, 0, 0)), f.x),
        mix(orbHash(i + vec3(0, 1, 0)), orbHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(orbHash(i + vec3(0, 0, 1)), orbHash(i + vec3(1, 0, 1)), f.x),
        mix(orbHash(i + vec3(0, 1, 1)), orbHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
`

export const orbLighting = /* glsl */ `
  vec3 tint = diffuseColor.rgb;
  vec3 surface = normalize(vOrbSurface);
  vec3 n = normalize(vOrbNormal);
  vec3 view = normalize(vOrbView);
  vec3 lamp = normalize(vec3(-0.48, 0.61, 0.78));
  vec3 edgeLamp = normalize(vec3(0.64, -0.45, 0.65));
  float key = max(dot(n, lamp), 0.0);
  float facing = max(dot(n, view), 0.0);
  float rim = pow(1.0 - facing, 3.6);
  vec3 drift = vec3(orbPhase * 0.15, -orbPhase * 0.17, orbPhase * 0.074);
  vec3 inside = surface * (0.56 + 0.26 * (1.0 - facing));
  float curl = orbNoise(inside * 4.8 + drift);
  float clouds = 0.59 * orbNoise(inside * 7.2 + curl) + 0.29 * orbNoise(inside * 14.2 - drift + curl);
  float strand = sin(inside.y * 14.1 + inside.z * 10.8 + clouds * 9.0 - orbPhase * 0.45);
  float filaments = pow(1.0 - abs(strand), 3.0) * smoothstep(0.34, 0.65, clouds) * facing;
  float innerLight = smoothstep(0.41, 0.7, clouds) * (0.31 + facing * 0.69);
  vec3 mineral = tint * (0.17 + key * 0.16 + rim * 0.35 + innerLight * 1.05);
  vec3 ion = mix(tint, vec3(0.95, 0.98, 1.0), 0.54);
  mineral += ion * (filaments * 0.43 + rim * 0.24 + pow(innerLight, 2.0) * 0.39);

  float window = pow(key, 75.0) * 0.92 + pow(key, 18.0) * 0.13;
  float reflectedRim = pow(max(dot(n, edgeLamp), 0.0), 48.0) * 0.39;
  diffuseColor.rgb = mix(mineral, vec3(1.0, 0.955, 0.87), min(0.98, window + reflectedRim));
`
