/** The shader behind every surface. See docs/art-bible.md for the rules it enforces. */

/** Built position to world position. Shared by the colour pass and the shadow pass. */
const TO_WORLD = /* glsl */ `
  vec3 at = position;
  vec3 facing = normal;
  float size = 1.0;
  #ifdef PLACED
    place(at, facing);
  #else
    mat4 model = modelMatrix;
    #ifdef USE_INSTANCING
      model = modelMatrix * instanceMatrix;
    #endif
    #ifdef SWINGS
      // Only what hangs down. On a machine that hangs from its run, the lamp stands on its collar.
      if (sway.w > 0.0 && model[1].y > 0.0) swing(at, facing, model[3].xyz);
    #endif
    vec3 scale = vec3(dot(model[0].xyz, model[0].xyz), dot(model[1].xyz, model[1].xyz), dot(model[2].xyz, model[2].xyz));
    size = sqrt(scale.x);
    at = (model * vec4(at, 1.0)).xyz;
    facing = mat3(model) * (facing / scale);
  #endif
`;

export const vertexShader = (placement: string) => /* glsl */ `
  /** How far to each side a thing swings when the hall shakes its hardest, in radians. */
  #define SWING 0.075
  attribute vec4 ink;
  attribute vec2 livery;
  attribute vec4 instanceLook;

  flat varying ivec2 vInks;
  varying vec2 vToneBlend;
  varying vec3 vGrainAt;
  varying vec3 vGrainFacing;
  varying vec3 vWorld;
  varying vec3 vFacing;
  /** x: lamps and windows lit, y: snow, z: highlight. */
  flat varying vec3 vLook;

  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
    varying vec3 vShadowAt;
  #endif

  /** A placement may set this, to have what it places printed like a chosen thing. */
  float placedHighlight = 0.0;
  ${placement}

  #ifndef PLACED
    #define SWINGS
    /** Where a vertex hangs from, as built, and on what length. Nothing swings without a length. */
    attribute vec4 sway;
    /** x: how hard the hall shakes, 0 to 1 and a little over. y: seconds, counted round and round. */
    uniform vec2 uSway;

    /** What hangs swings like a pendulum of its length, each thing at its own moment. */
    void swing(inout vec3 at, inout vec3 facing, vec3 where) {
      // The pace is rounded to tenths, so that the seconds can begin again after 20 pi without a jump.
      float pace = max(0.1, floor(31.3 / sqrt(sway.w) + 0.5) * 0.1);
      // Each thing has its own moment, by where it hangs. Lamps stand a bay apart, and no two bays may agree.
      // The height it hangs from is left out, so that a sandbag keeps its moment while it is hauled up.
      float turn = uSway.y * pace + fract(sin(dot(where + vec3(sway.x, 0.0, sway.z), vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 6.2832;
      // Mostly along the hall, and a little towards the audience, so that the weight goes round and not to and fro.
      vec2 angle = uSway.x * SWING * vec2(sin(turn), 0.35 * cos(turn + 0.9));
      vec2 c = cos(angle);
      vec2 s = sin(angle);
      mat3 turned = mat3(c.x, s.x, 0.0, -s.x, c.x, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, c.y, s.y, 0.0, -s.y, c.y);
      at = sway.xyz + turned * (at - sway.xyz);
      facing = turned * facing;
    }
  #endif

  int pickInk(float number) {
    if (number > 254.5) return int(livery.y + 0.5);
    if (number > 253.5) return int(livery.x + 0.5);
    return int(number + 0.5);
  }

  void main() {
    ${TO_WORLD}
    vInks = ivec2(pickInk(ink.x), pickInk(ink.z));
    vToneBlend = vec2((ink.y - 128.0) / 127.0 + (instanceLook.w - 0.5) * 0.12, ink.w / 255.0);
    vLook = vec3(instanceLook.xy, max(instanceLook.z, placedHighlight));
    // Grain sticks to the surface it was sprayed on, so it is laid out before moving.
    vGrainAt = position * size;
    vGrainFacing = normal;

    vWorld = at;
    vFacing = normalize(facing);
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vShadowAt = (directionalShadowMatrix[0] * vec4(vWorld + vFacing * 0.03, 1.0)).xyz;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

export const fragmentShader = (paper: number, lit: readonly (readonly [off: number, on: number])[]) => /* glsl */ `
  precision highp int;

  uniform sampler2D uPalette;
  uniform sampler2D uGrain;
  uniform sampler2D uLamps;
  /** Pixels per texel of the grain tile. */
  uniform float uDot;
  uniform vec3 uSun;
  uniform vec3 uStageMin;
  uniform vec3 uStageMax;
  /** Width in metres of the grain where the stage ends. */
  uniform float uStageFade;
  #ifdef LET_DOWN
    /** A cloth that is let down shows only below this height: it comes out under the gallery. */
    uniform float uSlot;
  #endif
  /** The great doors. x: their plane, with day beyond it, y: how far the day comes in, z: the floor. */
  uniform vec3 uDoor;
  /** Their arch. x: the middle, y: half the width, z: where the curve begins, w: the crown. */
  uniform vec4 uArch;
  uniform vec3 uCabinMin;
  uniform vec3 uCabinMax;
  /** x: left end of the lamp rows, y: their length, z: how fast a cone widens, w: how far it reaches. */
  uniform vec4 uLampRows;
  /** x: how wide the edge of a pool of lamplight is sprayed, yzw: by how much a ball of it is squeezed along x, y and z. */
  uniform vec4 uLampPool;
  /** How far below the middle of its ball the light of a lamp stops. Above it, where the lamp shines up. */
  uniform float uLampStop;
  /** The light that calls the player to a bay: where it hangs, and its power, which is below nothing if it shines up. */
  uniform vec4 uCall;
  /** The lamp row of the run that it lights. None, if no light calls. */
  uniform float uCallRow;
  /** Heights that separate the lamp rows, from the top. Each run of the strip has its own. */
  uniform vec3 uLampLevels;
  #ifdef MOONLIT
    /** Towards the moon, whose light falls through tall windows that nobody sees. */
    uniform vec3 uMoon;
    /**
     * Where a spot lies in the window that lights it: xyz · position + w is across it, counted in windows, and up
     * it, in metres. The rows of windows below the main one are counted across with a measure of their own.
     */
    uniform vec4 uMoonAcross;
    uniform vec4 uMoonAcrossLow;
    uniform vec4 uMoonUp;
    /** In metres. x: half a window, y: where its arch begins, z: from one window to the next, w: half the bar up its middle. */
    uniform vec4 uMoonWindow;
    uniform vec4 uMoonWindowLow;
    /** x: how wide the edge of a patch is sprayed, y: from one row of windows to the row above, z: the lowest main row, w: how much higher the patches of the rows below it lie. */
    uniform vec4 uMoonRows;
    /** How high above its foot a window has a cross bar: in the main rows, and in those below. */
    uniform vec2 uMoonCross;
    /** As far as the moon reaches, and a room inside that where it does not. */
    uniform vec3 uMoonMin;
    uniform vec3 uMoonMax;
    uniform vec3 uDarkMin;
    uniform vec3 uDarkMax;
  #endif

  flat varying ivec2 vInks;
  varying vec2 vToneBlend;
  varying vec3 vGrainAt;
  varying vec3 vGrainFacing;
  varying vec3 vWorld;
  varying vec3 vFacing;
  flat varying vec3 vLook;

  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    uniform sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
    varying vec3 vShadowAt;
  #endif

  const int LIGHT = 0;
  const int BODY = 1;
  const int SHADE = 2;
  const int LAMP = 3;
  const int NIGHT_BODY = 4;
  const int NIGHT_SHADE = 5;
  const int MOON = 6;

  /** Bulbs and panes are two inks each, one for off and one for on. */
  int switched(int ink) {
    ${lit.map(([off, on]) => `if (ink == ${off} && vLook.x > 0.5) return ${on};`).join('\n    ')}
    return ink;
  }

  /** How far inside a box, in metres. Below 0 it is outside. */
  float within(vec3 low, vec3 high) {
    vec3 depth = min(vWorld - low, high - vWorld);
    return min(depth.x, min(depth.y, depth.z));
  }

  /**
   * How far inside the daylight of the stage. Its floor counts eightfold, which makes the sprayed edge there
   * an eighth as wide, so that it stays below the deck under the rails and does not speckle it.
   */
  float onStage() {
    vec3 low = vWorld - uStageMin;
    vec3 depth = min(vec3(low.x, low.y * 8.0, low.z), uStageMax - vWorld);
    return min(depth.x, min(depth.y, depth.z));
  }

  /** How far inside the beam of day that comes in through the great doors. */
  float throughDoors() {
    float up = clamp((vWorld.y - uArch.z) / (uArch.w - uArch.z), 0.0, 1.0);
    float across = uArch.y * sqrt(1.0 - up * up) - abs(vWorld.z - uArch.x);
    return min(min(across, uArch.w - vWorld.y), min(vWorld.y - uDoor.z, uDoor.y - vWorld.x));
  }

  #ifdef MOONLIT
    /**
     * How much of a spot the moon finds through the windows. The outline of a patch is sprayed. Its glazing bar and
     * the ends of the moon's reach are clean, so that a wall is flat inside a patch and flat outside it.
     */
    float throughWindows(float grain) {
      float reach = min(within(uMoonMin, uMoonMax), -within(uDarkMin, uDarkMax));
      float reached = clamp(reach / max(fwidth(reach), 1e-4) + 0.5, 0.0, 1.0);
      if (reached <= 0.0) return 0.0;
      float up = dot(vWorld, uMoonUp.xyz) + uMoonUp.w;
      // Rows of windows, one above the other. The sprayed edge reaches a little below a window's foot.
      float row = floor((up + 2.0) / uMoonRows.y);
      bool low = row < uMoonRows.z;
      up -= uMoonRows.y * row + (low ? uMoonRows.w : 0.0);
      vec4 axis = low ? uMoonAcrossLow : uMoonAcross;
      vec4 window = low ? uMoonWindowLow : uMoonWindow;
      float across = (fract(dot(vWorld, axis.xyz) + axis.w) - 0.5) * window.z;
      // A straight part with half a circle on top. Above where the arch begins, the middle of the circle counts.
      float pane = min(window.x - length(vec2(across, max(up - window.y, 0.0))), up);
      float outline = clamp((pane + grain * uMoonRows.x) / 0.06 + 0.5, 0.0, 1.0);
      float bar = min(abs(across), abs(up - (low ? uMoonCross.y : uMoonCross.x))) - window.w;
      return reached * outline * clamp(bar / max(fwidth(bar), 1e-4) + 0.5, 0.0, 1.0);
    }
  #endif

  vec3 plate(int ink, int row) {
    return texelFetch(uPalette, ivec2(ink, row), 0).rgb;
  }

  /** Grain in [-0.5, 0.5], fixed to the surface, with dots that stay the same size on screen. */
  vec2 grainHere() {
    vec3 side = abs(vGrainFacing);
    vec2 at = side.y > side.x && side.y > side.z ? vGrainAt.xz : side.x > side.z ? vGrainAt.zy : vGrainAt.xy;
    float perPixel = max(length(dFdx(at)), length(dFdy(at)));
    float level = log2(max(perPixel * uDot, 1e-6));
    float whole = floor(level);
    float dot_ = exp2(whole);
    vec2 uv = at / (dot_ * 128.0);
    vec2 fine = vec2(texture2D(uGrain, uv).r, texture2D(uGrain, uv.yx + 0.371).r);
    vec2 coarse = vec2(texture2D(uGrain, uv * 0.5).r, texture2D(uGrain, uv.yx * 0.5 + 0.371).r);
    // Averaging two grains flattens them, so the middle of the blend is stretched back.
    float t = level - whole;
    vec2 mixed = mix(fine, coarse, t) - 0.5;
    return mixed / sqrt(t * t + (1.0 - t) * (1.0 - t));
  }

  /**
   * Where a value crosses an edge: 0 below, 1 above. The crossing is a band of grain
   * about \`band\` pixels wide. A flat plane has no crossing, so it never gets speckled.
   */
  float sprayed(float value, float edge, float band, float most, float grain) {
    float slope = length(vec2(dFdx(value), dFdy(value)));
    float spread = min(slope * band, most);
    float v = value - edge + grain * spread;
    float soft = max(slope, spread / max(uDot, 1.0) * 0.55) + 1e-5;
    return clamp(v / soft + 0.5, 0.0, 1.0);
  }

  void main() {
    #ifdef LET_DOWN
      // The rest of the cloth is still up in the dark.
      if (vWorld.y > uSlot) discard;
    #endif
    vec3 n = normalize(gl_FrontFacing ? vFacing : -vFacing);
    vec2 grain = grainHere();
    float tone = vToneBlend.x;

    #ifdef GHOST
      // Dots of a single ink, close together at the outline and thin inside. The gaps are
      // real holes, so a ghost needs no blending and never has to be sorted.
      float turned = 1.0 - abs(dot(n, normalize(cameraPosition - vWorld)));
      if (grain.x + 0.5 > 0.3 + 0.65 * turned * turned) discard;
      gl_FragColor = vec4(plate(vLook.z > 0.5 ? GHOST_FITS : GHOST_BLOCKED, LIGHT), 1.0);
      return;
    #endif

    float open = 1.0;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec2 texel = 1.0 / vec2(textureSize(directionalShadowMap[0], 0));
      open = texture(directionalShadowMap[0], vec3(vShadowAt.xy + grain.yx * texel * 3.2, vShadowAt.z - 0.0004));
      // Nothing is known beyond the edge of the shadow map, so nothing is shaded there.
      vec3 beyond = abs(vShadowAt - 0.5);
      if (max(beyond.x, max(beyond.y, beyond.z)) > 0.5) open = 1.0;
    #endif

    // The carriage takes its light along, wherever it goes: its roof keeps out the sun, and the lamps.
    bool indoors = within(uCabinMin, uCabinMax) > 0.0;
    if (indoors) open = 0.0;

    float sun = dot(n, uSun) + tone;
    float lit = sprayed(sun, 0.1, 34.0, 0.3, grain.x) * open;
    float bright = sprayed(sun, 0.66, 44.0, 0.34, grain.x);

    // How far inside the daylight: the stage, the beam through the doors, and all that lies
    // outside them. Each has sprayed walls.
    float depth = max(onStage(), max(uDoor.x - vWorld.x, throughDoors()));
    float day = clamp((depth + grain.y * uStageFade) / 0.06 + 0.5, 0.0, 1.0);

    if (indoors) day = 1.0;

    vec3 weightsDay;
    vec4 weightsNight;
    {
      float body = lit;
      if (indoors) {
        // Indoors, light comes back in from the view, so faces toward the window show form.
        float view = dot(n, vec3(0.0, 0.42, -0.907)) + tone;
        body = max(body, sprayed(view, 0.3, 34.0, 0.3, grain.x));
      }
      weightsDay = vec3(lit * bright, body - lit * bright, 1.0 - body);
    }
    {
      float row = dot(step(vWorld.yyy, uLampLevels), vec3(1.0));
      float along = (vWorld.x - uLampRows.x) / uLampRows.y;
      vec4 lamp = texture2D(uLamps, vec2(along, (row + 0.5) / 8.0));
      // A lamp over land shines down. One under a hanging run shines up at it.
      float away = (lamp.y - vWorld.y) * sign(lamp.w);
      float cone = away * uLampRows.z * abs(lamp.w) - length(lamp.xz - vWorld.xz);
      float reach = min(cone, uLampRows.w - away);
      // Around what the lamp is for, its light fills a ball: the tool, and the land under it.
      vec4 pool = texture2D(uLamps, vec2(along, (row + 4.5) / 8.0));
      reach = max(reach, pool.w - length((vWorld - pool.xyz) * uLampPool.yzw));
      // Such a lamp stops at a height, and in a line: the edge of the ball lies along a rail there, and sprayed all of it.
      float stops = (uLampStop - (pool.y - vWorld.y) * sign(lamp.w)) * 8.0;
      reach = min(reach, pool.w < -1.0 ? 1e6 : stops);
      // The light that calls is one of its own, on top of the lamps of its run. Sharing their places, it ended in a
      // straight line halfway to the next lamp.
      float callAway = (uCall.y - vWorld.y) * sign(uCall.w);
      float call = min(callAway * uLampRows.z * abs(uCall.w) - length(uCall.xz - vWorld.xz), uLampRows.w - callAway);
      bool called = row == uCallRow && call > reach;
      if (called) reach = call;
      float inCone = clamp((reach + grain.y * uLampPool.x) / 0.05 + 0.5, 0.0, 1.0);
      vec3 lampSun = vec3(uSun.x, uSun.y * sign(called ? uCall.w : lamp.w), uSun.z);
      float lamplit = inCone * sprayed(dot(n, lampSun) + tone, 0.3, 34.0, 0.3, grain.x);

      // Backstage has two weak lights: one from above, and the moon from below, which
      // finds the hanging land and the undersides of machines.
      float above = dot(n, vec3(-0.36, 0.48, 0.8)) + tone;
      float beneath = dot(n, vec3(-0.34, -0.7, 0.62)) + tone;
      // Both come from the left. Past the right end of the stage a third one comes from the right, or land
      // that goes down over the Great Wheel would lose its folds. It never lifts anything above the body.
      float past = clamp((vWorld.x - uStageMax.x + grain.y * uStageFade) / 0.06 + 0.5, 0.0, 1.0);
      float aside = dot(n, vec3(0.75, 0.15, 0.64)) + tone - 2.0 * (1.0 - past);
      float body = sprayed(max(max(above, beneath), aside), 0.34, 34.0, 0.3, grain.x);
      float moon = sprayed(beneath, 0.67, 40.0, 0.3, grain.x);
      weightsNight = vec4(lamplit, 0.0, 0.0, 0.0);
      weightsNight.w = (1.0 - lamplit) * moon;
      weightsNight.y = (1.0 - lamplit) * (1.0 - moon) * body;
      weightsNight.z = 1.0 - weightsNight.x - weightsNight.y - weightsNight.w;

      #ifdef MOONLIT
        // Moonlight through the windows is one flat step, on whatever part of the hall it finds.
        float pane = throughWindows(grain.y);
        if (pane > 0.0) {
          float found = pane * (1.0 - weightsNight.x) * sprayed(dot(n, uMoon), 0.12, 34.0, 0.3, grain.x);
          weightsNight.yzw = mix(weightsNight.yzw, vec3(0.0, 0.0, 1.0 - weightsNight.x), found);
        }
      #endif
    }

    if (vLook.z > 0.0) {
      // A chosen thing is printed one plate lighter, wherever it stands.
      weightsDay = mix(weightsDay, vec3(weightsDay.x + weightsDay.y, weightsDay.z, 0.0), vLook.z);
      weightsNight = mix(weightsNight, vec4(weightsNight.x + weightsNight.y + weightsNight.w, weightsNight.z, 0.0, 0.0), vLook.z);
    }

    float blend = clamp((vToneBlend.y - 0.5 + grain.y * 0.98) / 0.2 + 0.5, 0.0, 1.0);
    if (vToneBlend.y <= 0.004) blend = 0.0;
    if (vToneBlend.y >= 0.996) blend = 1.0;

    // Snow lies on whatever faced up when the model was built, and thins toward the slopes.
    float snow = vLook.y > 0.0 ? clamp((vGrainFacing.y - 1.05 + vLook.y * 0.75 + grain.y * 0.3) / 0.05 + 0.5, 0.0, 1.0) : 0.0;

    vec3 color = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float share = i == 2 ? snow : (1.0 - snow) * (i == 0 ? 1.0 - blend : blend);
      if (share <= 0.0) continue;
      int ink = i == 0 ? switched(vInks.x) : i == 1 ? switched(vInks.y) : ${paper};
      vec3 dayColor = plate(ink, LIGHT) * weightsDay.x + plate(ink, BODY) * weightsDay.y + plate(ink, SHADE) * weightsDay.z;
      vec3 nightColor = plate(ink, LAMP) * weightsNight.x + plate(ink, NIGHT_BODY) * weightsNight.y
        + plate(ink, NIGHT_SHADE) * weightsNight.z + plate(ink, MOON) * weightsNight.w;
      color += share * mix(nightColor, dayColor, day);
    }

    // Ink never lies perfectly even on paper. The paper does not move, so neither does this.
    float paper = texelFetch(uGrain, ivec2(gl_FragCoord.xy / max(1.0, uDot * 0.5)) & 127, 0).r - 0.5;
    color *= 1.0 + paper * 0.022;

    // The palette is written for the screen, so there is no lighting space to convert from.
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const shadowVertexShader = (placement: string) => /* glsl */ `
  float placedHighlight = 0.0;
  ${placement}
  void main() {
    ${TO_WORLD}
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

/** Three.js reads the depth buffer, so the colour does not matter. */
export const shadowFragmentShader = /* glsl */ `
  void main() {
    gl_FragColor = vec4(1.0);
  }
`;

/** The far wall of the light that calls the player. Solid ink that only frays toward the land. */
export const callFragmentShader = /* glsl */ `
  uniform sampler2D uGrain;
  uniform float uDot;
  uniform vec3 uColor;
  varying float vDown;

  void main() {
    float grain = texture2D(uGrain, gl_FragCoord.xy / (uDot * 128.0)).r;
    if ((1.0 - vDown) * 9.0 < grain) discard;
    gl_FragColor = vec4(uColor, 1.0);
  }
`;

export const beamVertexShader = /* glsl */ `
  varying float vDown;
  varying float vAcross;
  void main() {
    vDown = 1.0 - uv.y;
    mat4 model = modelMatrix;
    #ifdef USE_INSTANCING
      model = modelMatrix * instanceMatrix;
    #endif
    vec4 world = model * vec4(position, 1.0);
    vec3 toEye = normalize(cameraPosition - world.xyz);
    vec3 n = normalize(mat3(model) * normal);
    vAcross = dot(n.xz, normalize(toEye.xz + vec2(1e-5)));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
