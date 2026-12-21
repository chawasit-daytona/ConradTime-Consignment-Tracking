/**
 * The homepage's watermark stars, drawn by WebGL so each star reacts to the
 * fabric pixel by pixel: as a fold's crest sweeps across a star, only the part
 * under the crest lifts and swells, starting at the edge the wave reaches
 * first and rolling through to the far edge, while a band of gold light (the
 * crest's own colours, matched to the old glint artwork) lights the part of
 * the star it covers. In the shadow just below a crest the star dims.
 *
 * Cost is kept low for integrated GPUs: pixels away from a star are dropped by
 * a box test, folds whose crest band is nowhere near a pixel are skipped before
 * any sine or exponential (and folds off the canvas are dropped on the CPU),
 * and the canvas only covers the viewport plus a lead in the scroll direction.
 * The canvas scrolls with the page, so stars never lag behind the fabric; it
 * is re-placed on every draw, snapped to whole device pixels.
 */

/** A fold box in backdrop pixels (top-left, size) and its opacity. */
export interface FoldBox {
  x: number
  y: number
  width: number
  height: number
  opacity: number
}

export const STAR = {
  /** Stars every 160px, with a second set offset half a step across and down. */
  step: 160,
  size: 36,
  /** Watermark opacity at rest. */
  rest: 0.12,
}

const MAX_FOLDS = 8
const MARGIN = 200 // px of canvas beyond the viewport, split towards the scroll direction

/*
 * The crest in the fold artwork (silk-png.py, 3200 × 640 canvas):
 * y = 300 + 90·sin(2πx / 1600), with both ends fading out over a quarter of
 * the width; the crest band therefore lies between 0.33 and 0.61 of the fold
 * box height. The shader reads crests from this, so it must match the bitmap.
 */
const VERTEX = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`

const FRAGMENT = `
precision highp float;
uniform vec2 u_canvas;          // canvas size in device pixels
uniform float u_dpr;
uniform float u_top;            // canvas top, in backdrop pixels
uniform vec4 u_fold[${MAX_FOLDS}];      // fold box: x, y, 1 / width, height (backdrop pixels)
uniform float u_foldOpacity[${MAX_FOLDS}]; // 0 when the fold is absent or nowhere near the canvas
uniform sampler2D u_star;

const float STEP = ${STAR.step.toFixed(1)};
const float HALF = ${(STAR.step / 2).toFixed(1)};
const float SIZE = ${STAR.size.toFixed(1)};
const float REACH = ${(STAR.size / 2 + 12).toFixed(1)};  // star half-size plus the most the bulge can pull in
const float REST = ${STAR.rest.toFixed(3)};
const float TAU2 = 12.566370614;  // 2π × (3200 / 1600): crest phase per unit of fold width
const float LIFT = 8.0;           // px a star's surface rises under a crest
const float GROW = 0.24;          // local swelling under a crest
const vec3 GOLD = vec3(0.616, 0.482, 0.361);       // #9d7b5c, the crest glow
const vec3 GOLD_CORE = vec3(0.965, 0.914, 0.784);  // #f6e9c8, its bright core

float gauss(float d, float sigma) { return exp(-(d * d) / (2.0 * sigma * sigma)); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_canvas.y - gl_FragCoord.y) / u_dpr + vec2(0.0, u_top);

  // The box around each star lies inside that star's own lattice cell, so testing both
  // lattices' nearest points is exact; most pixels are near neither and stop here.
  vec2 a = floor(p / STEP + 0.5) * STEP;
  vec2 b = floor((p - HALF) / STEP + 0.5) * STEP + HALF;
  vec2 da = abs(p - a), db = abs(p - b);
  vec2 c;
  if (max(da.x, da.y) <= REACH) c = a;
  else if (max(db.x, db.y) <= REACH) c = b;
  else discard;

  float ridge = 0.0, trough = 0.0, glow = 0.0, core = 0.0;
  vec2 up = vec2(0.0, -1.0);
  for (int i = 0; i < ${MAX_FOLDS}; i++) {
    float opacity = u_foldOpacity[i];
    if (opacity <= 0.0) continue;
    vec4 f = u_fold[i];
    float h = f.w;
    // Skip folds whose crest band (0.33–0.61 of the box, plus the bands' reach) is far from this pixel.
    float dy = p.y - f.y;
    if (dy < 0.26 * h - 40.0 || dy > 0.78 * h + 40.0) continue;
    float u = (p.x - f.x) * f.z;
    if (u <= 0.0 || u >= 1.0) continue;
    float phase = TAU2 * u;
    float k = h / 640.0;
    float below = dy - (300.0 + 90.0 * sin(phase)) * k;
    if (below < -max(0.064 * h, 40.0) || below > max(0.17 * h, 40.0)) continue;
    float reach = smoothstep(0.0, 0.25, u) * smoothstep(0.0, 0.25, 1.0 - u) * opacity;

    // The bulge is at least 10px wide whatever the fold's size, so the warp never folds over on a
    // small fold, yet narrow enough against a 36px star to roll through it from edge to edge.
    float r = gauss(below, max(0.016 * h, 10.0)) * reach;
    if (r > ridge) {
      ridge = r;
      float slope = 90.0 * k * cos(phase) * TAU2 * f.z;
      up = normalize(vec2(slope, -1.0));
    }
    trough = max(trough, gauss(below - 0.05 * h, 0.03 * h) * reach * (1.0 - r));

    // The light follows the old glint artwork's profile: a flat-topped gold band with a cream core.
    float tg = below / (0.0265 * h);
    float g = exp(-abs(tg * tg * tg)) * reach;
    if (g > glow) {
      glow = g;
      float tc = below / (0.0091 * h);
      core = exp(-abs(tc * tc * tc));
    }
  }

  // Each pixel samples the star from where the fabric under it has moved from: lifted along the
  // crest's normal and magnified where it bulges, so the star bends only where the crest is.
  vec2 moved = p - up * (LIFT * ridge);
  vec2 uv = (moved - c) / (1.0 + GROW * ridge) / SIZE + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
  vec4 star = texture2D(u_star, uv);
  if (star.a < 0.004) discard;

  // Faint gold watermark at rest, dimmed a little in a crest's shadow; where the crest's light falls,
  // the star is lit like the crest itself.
  float alpha = star.a * mix(REST * (1.0 - 0.4 * trough), 1.0, glow);
  vec3 colour = mix(star.rgb / star.a, mix(GOLD, GOLD_CORE, core), glow);
  gl_FragColor = vec4(colour * alpha, alpha);
}
`

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader failed')
  return shader
}

/** Program, geometry and texture: everything that has to be rebuilt after a lost context comes back. */
function setup(gl: WebGLRenderingContext, image: HTMLImageElement) {
  const program = gl.createProgram()!
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link failed')
  gl.useProgram(program)

  // One triangle that covers the whole canvas.
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'a_position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  // The star, redrawn onto a power-of-two square so it can be mipmapped and stays smooth when small.
  const square = document.createElement('canvas')
  square.width = square.height = 256
  square.getContext('2d')!.drawImage(image, 0, 0, 256, 256)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, square)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const at = {
    canvas: uniform('u_canvas'),
    dpr: uniform('u_dpr'),
    top: uniform('u_top'),
    fold: uniform('u_fold'),
    foldOpacity: uniform('u_foldOpacity'),
  }
  gl.uniform1i(uniform('u_star'), 0)
  return { program, buffer, texture, at }
}

export interface StarField {
  /** Places the canvas around the viewport and draws the stars for the given folds. */
  draw(folds: (FoldBox | null)[]): void
  destroy(): void
}

/**
 * Sets up the canvas inside `backdrop` (its positioned parent). Returns null
 * when WebGL is unavailable or would only run in software, in which case the
 * page simply has no watermark stars. A lost context is rebuilt when the
 * browser restores it; until then drawing is skipped.
 */
export function createStarField(canvas: HTMLCanvasElement, backdrop: HTMLElement, image: HTMLImageElement): StarField | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true,
  })
  if (!gl) return null

  let gpu: ReturnType<typeof setup> | null
  try {
    gpu = setup(gl, image)
  } catch {
    return null
  }

  const foldData = new Float32Array(MAX_FOLDS * 4)
  const opacityData = new Float32Array(MAX_FOLDS)
  let lastViewTop = Number.NaN
  const onLost = (event: Event) => {
    event.preventDefault()
    gpu = null
  }
  const onRestored = () => {
    try {
      gpu = setup(gl, image)
    } catch {
      gpu = null
    }
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  return {
    draw(folds) {
      if (!gpu) return
      const width = backdrop.offsetWidth, height = backdrop.offsetHeight
      // The layout viewport: stays right when pinch-zoomed, and covers iOS's collapsing toolbar.
      const viewHeight = Math.max(window.innerHeight, document.documentElement.clientHeight)
      const viewTop = -backdrop.getBoundingClientRect().top
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const canvasHeight = Math.min(height, viewHeight + 2 * MARGIN)

      // Re-place the canvas every draw, with more of the margin on the side the page is scrolling
      // towards, snapped to whole device pixels so the stars don't shimmer while scrolling.
      const scroll = Number.isNaN(lastViewTop) ? 0 : viewTop - lastViewTop
      lastViewTop = viewTop
      const lead = scroll > 0 ? 0.5 : scroll < 0 ? 1.5 : 1
      const top = Math.round(Math.max(0, Math.min(height - canvasHeight, viewTop - lead * MARGIN)) * dpr) / dpr
      canvas.style.transform = `translate3d(0, ${top}px, 0)`

      const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(canvasHeight * dpr)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
        canvas.style.height = `${canvasHeight}px`
      }

      // Hand over only folds whose crest band can reach the canvas; the rest cost the shader one branch.
      foldData.fill(0)
      opacityData.fill(0)
      folds.slice(0, MAX_FOLDS).forEach((fold, index) => {
        if (!fold) return
        const bandTop = fold.y + 0.26 * fold.height - 40, bandBottom = fold.y + 0.78 * fold.height + 40
        if (bandBottom < top || bandTop > top + canvasHeight || fold.x > width || fold.x + fold.width < 0) return
        foldData[index * 4] = fold.x
        foldData[index * 4 + 1] = fold.y
        foldData[index * 4 + 2] = 1 / fold.width
        foldData[index * 4 + 3] = fold.height
        opacityData[index] = fold.opacity
      })

      gl.viewport(0, 0, pixelWidth, pixelHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(gpu.at.canvas, pixelWidth, pixelHeight)
      gl.uniform1f(gpu.at.dpr, pixelWidth / width)
      gl.uniform1f(gpu.at.top, top)
      gl.uniform4fv(gpu.at.fold, foldData)
      gl.uniform1fv(gpu.at.foldOpacity, opacityData)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      if (gpu) {
        gl.deleteTexture(gpu.texture)
        gl.deleteBuffer(gpu.buffer)
        gl.deleteProgram(gpu.program)
      }
      // Release the drawing buffer now rather than at garbage collection.
      canvas.width = canvas.height = 0
    },
  }
}
