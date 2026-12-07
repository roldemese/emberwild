export const skyVertexShader = /* glsl */ `
  varying vec3 vDirection;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const skyFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uDaylight;
  uniform float uTwilight;
  uniform float uStars;
  uniform vec3 uSunDirection;
  varying vec3 vDirection;
  varying vec3 vWorldPosition;

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float miePhase(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
  }

  void main() {
    vec3 direction = normalize(vDirection);
    float altitude = direction.y;
    float horizon = pow(1.0 - clamp(altitude, 0.0, 1.0), 3.2);
    float mu = dot(direction, normalize(uSunDirection));

    vec3 nightZenith = vec3(0.008, 0.014, 0.045);
    vec3 nightHorizon = vec3(0.035, 0.040, 0.095);
    vec3 dayZenith = vec3(0.070, 0.270, 0.510);
    vec3 dayHorizon = vec3(0.620, 0.720, 0.770);
    vec3 duskZenith = vec3(0.035, 0.070, 0.170);
    vec3 duskHorizon = vec3(0.890, 0.255, 0.105);

    vec3 zenith = mix(nightZenith, dayZenith, uDaylight);
    zenith = mix(zenith, duskZenith, uTwilight * 0.62);
    vec3 horizonColor = mix(nightHorizon, dayHorizon, uDaylight);
    horizonColor = mix(horizonColor, duskHorizon, uTwilight);
    vec3 color = mix(zenith, horizonColor, horizon);

    float rayleighPhase = 0.0596831 * (1.0 + mu * mu);
    vec3 rayleigh = vec3(0.20, 0.42, 0.88) * rayleighPhase;
    color += rayleigh * uDaylight * (0.25 + horizon * 0.62);

    float mie = miePhase(mu, 0.78);
    vec3 warmScatter = vec3(1.0, 0.34, 0.10) * mie * (0.13 + uTwilight * 0.92);
    color += warmScatter * (0.28 + horizon) * smoothstep(-0.35, 0.18, uSunDirection.y);

    float sunCore = smoothstep(0.99945, 0.99982, mu);
    float sunHalo = pow(max(mu, 0.0), 96.0);
    color += vec3(1.0, 0.58, 0.20) * sunHalo * (0.25 + 1.5 * uTwilight);
    color += vec3(1.0, 0.82, 0.52) * sunCore * (1.0 + uDaylight);

    vec3 starCell = floor(direction * 720.0);
    float starSeed = hash13(starCell);
    float star = step(0.9972, starSeed) * pow(starSeed, 28.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + hash13(starCell + 7.0) * 2.2) + starSeed * 93.0);
    vec3 starTint = mix(vec3(0.64, 0.76, 1.0), vec3(1.0, 0.82, 0.62), hash13(starCell + 19.0));
    color += starTint * star * twinkle * uStars * smoothstep(-0.08, 0.22, altitude) * 3.2;

    float milkyBand = exp(-pow(direction.y + direction.x * 0.23 - 0.18, 2.0) * 28.0);
    float milkyNoise = hash13(floor(direction * 180.0));
    color += vec3(0.12, 0.16, 0.28) * milkyBand * milkyNoise * uStars * 0.12;

    color *= smoothstep(-0.28, -0.02, altitude);
    gl_FragColor = vec4(color, 1.0);
  }
`

export const waterVertexShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vLagoonUv;
  varying float vWave;

  float waveHeight(vec2 point) {
    float t = uTime;
    float h = 0.0;
    h += sin(dot(point, normalize(vec2(1.0, 0.34))) * 0.105 + t * 0.82) * 0.42;
    h += sin(dot(point, normalize(vec2(-0.46, 1.0))) * 0.174 + t * 1.13 + 1.9) * 0.22;
    h += sin(dot(point, normalize(vec2(0.76, -0.64))) * 0.295 + t * 1.56 + 4.1) * 0.10;
    h += sin(dot(point, normalize(vec2(-0.87, -0.22))) * 0.510 + t * 2.05) * 0.045;
    return h;
  }

  void main() {
    vec3 transformed = position;
    vec2 point = transformed.xy;
    float height = waveHeight(point);
    float epsilon = 0.36;
    float dx = waveHeight(point + vec2(epsilon, 0.0)) - height;
    float dy = waveHeight(point + vec2(0.0, epsilon)) - height;
    transformed.z += height;

    vec3 localNormal = normalize(vec3(-dx / epsilon, -dy / epsilon, 1.0));
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vWorldPosition = world.xyz;
    vLagoonUv = uv;
    vWave = height;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const waterFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uDaylight;
  uniform float uTwilight;
  uniform vec3 uSunDirection;
  uniform vec3 uLanternPosition;
  uniform vec3 uCameraPosition;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vLagoonUv;
  varying float vWave;

  float noise(vec2 point) {
    return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float cross2(vec2 a, vec2 b) {
    return a.x * b.y - a.y * b.x;
  }

  void main() {
    vec3 normal = normalize(vWorldNormal);
    vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
    float fresnel = pow(1.0 - max(dot(viewDirection, normal), 0.0), 3.6);

    vec3 nightWater = vec3(0.006, 0.023, 0.046);
    vec3 dayWater = vec3(0.025, 0.170, 0.215);
    vec3 deepColor = mix(nightWater, dayWater, uDaylight);
    deepColor = mix(deepColor, vec3(0.055, 0.075, 0.135), uTwilight * 0.72);

    vec3 reflected = reflect(-viewDirection, normal);
    float reflectedAltitude = clamp(reflected.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 skyHorizon = mix(vec3(0.035, 0.045, 0.105), vec3(0.60, 0.66, 0.68), uDaylight);
    skyHorizon = mix(skyHorizon, vec3(0.76, 0.20, 0.075), uTwilight);
    vec3 skyZenith = mix(vec3(0.008, 0.018, 0.055), vec3(0.08, 0.31, 0.53), uDaylight);
    vec3 reflectionColor = mix(skyHorizon, skyZenith, reflectedAltitude);

    vec3 halfSun = normalize(normalize(uSunDirection) + viewDirection);
    float sunSpecular = pow(max(dot(normal, halfSun), 0.0), 210.0);
    vec3 sunColor = mix(vec3(0.55, 0.67, 0.96), vec3(1.0, 0.44, 0.11), uTwilight);

    vec3 toLantern = normalize(uLanternPosition - vWorldPosition);
    vec3 halfLantern = normalize(toLantern + viewDirection);
    float lanternSpecular = pow(max(dot(normal, halfLantern), 0.0), 82.0);
    float lanternDistance = length(uLanternPosition.xz - vWorldPosition.xz);
    lanternSpecular *= 1.0 / (1.0 + lanternDistance * 0.016);

    vec2 pathDirection = normalize(uCameraPosition.xz - uLanternPosition.xz);
    vec2 fromLantern = vWorldPosition.xz - uLanternPosition.xz;
    float pathLateral = abs(cross2(fromLantern, pathDirection));
    float pathForward = dot(fromLantern, pathDirection);
    float lanternPath = exp(-pathLateral * 0.17) * smoothstep(-4.0, 18.0, pathForward);
    lanternPath *= 0.54 + 0.46 * sin(vWorldPosition.x * 1.7 + vWorldPosition.z * 0.43 + uTime * 4.1 + vWave * 5.0);
    lanternPath *= exp(-max(pathForward - 92.0, 0.0) * 0.024);

    vec2 ellipse = vec2(vWorldPosition.x / 114.0, vWorldPosition.z / 78.0);
    float shoreDistance = length(ellipse);
    float shoreline = smoothstep(0.76, 0.99, shoreDistance);
    float rippleBands = 0.5 + 0.5 * sin(shoreDistance * 118.0 - uTime * 2.4 + noise(floor(vWorldPosition.xz * 0.8)));
    float foam = shoreline * smoothstep(0.48, 0.84, rippleBands) * (0.52 + 0.48 * noise(floor(vWorldPosition.xz * 1.25)));

    vec3 color = mix(deepColor, reflectionColor, 0.18 + fresnel * 0.74);
    color += sunColor * sunSpecular * (0.25 + uDaylight + uTwilight);
    color += vec3(1.0, 0.38, 0.065) * (lanternSpecular * 3.8 + lanternPath * 0.48) * (0.45 + uTwilight);
    color += vec3(0.62, 0.76, 0.76) * foam * 0.34;
    color += vec3(0.05, 0.13, 0.18) * vWave * 0.13;

    gl_FragColor = vec4(color, 0.98);
  }
`

export const glowVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const glowFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    float rim = pow(1.0 - abs(dot(normalize(vWorldNormal), viewDirection)), 2.2);
    float pulse = 0.92 + sin(uTime * 2.1) * 0.08;
    gl_FragColor = vec4(uColor, rim * uStrength * pulse);
  }
`

export const emberVertexShader = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  varying float vHeat;

  void main() {
    vec3 animated = position;
    float age = mod(uTime * (0.22 + aScale * 0.08) + aPhase, 1.0);
    animated.y += age * 8.5;
    animated.x += sin(uTime * 1.7 + aPhase * 19.0) * (0.35 + age);
    animated.z += cos(uTime * 1.2 + aPhase * 13.0) * (0.22 + age * 0.55);
    vec4 viewPosition = modelViewMatrix * vec4(animated, 1.0);
    gl_PointSize = (5.0 + aScale * 7.0) * (1.0 - age * 0.68) * (80.0 / -viewPosition.z);
    vHeat = 1.0 - age;
    gl_Position = projectionMatrix * viewPosition;
  }
`

export const emberFragmentShader = /* glsl */ `
  precision highp float;
  varying float vHeat;

  void main() {
    vec2 centered = gl_PointCoord - 0.5;
    float glow = smoothstep(0.5, 0.0, length(centered));
    vec3 color = mix(vec3(0.95, 0.12, 0.015), vec3(1.0, 0.78, 0.20), vHeat);
    gl_FragColor = vec4(color, glow * vHeat);
  }
`
