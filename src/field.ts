import { alphabet, glyphFragment } from './glyph'
import { sheetVertex, sheetFragment } from './drawing'
// Editorial illustration only. Each particle has a perspective projection and
// a stylized depth, never an estimated pose from a benchmark recording.
const vertex = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec2 grid;
uniform vec2 cursor;
uniform float clock, cut, strength, spacing, motion;
out vec4 tint;
vec3 hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
float luma(vec3 rgb){return dot(rgb,vec3(.34,.5,.16));}
void main() {
  float id=float(gl_VertexID);
  vec2 cell=vec2(mod(id,grid.x),floor(id/grid.x));
  vec3 seed=hash(cell);
  vec2 uv=(cell+.5+(seed.xy-.5)*.36)/grid;
  vec3 rgb=textureLod(photo,uv,.9).rgb;
  float light=1.-luma(rgb);
  float d=uv.x-cut;
  if(light<.043||d<-.088) {
    gl_Position=vec4(3.,3.,0.,1.);
    gl_PointSize=1.;
    tint=vec4(0.);
    return;
  }
  float edge=abs(1.-light-luma(textureLod(photo,uv+vec2(1.6,-1.2)/grid,.8).rgb));
  float warm=smoothstep(.13,.55,rgb.r-rgb.b);
  float band=1.-smoothstep(.0,.13,abs(d));
  float line=exp(-abs(d)*160.);
  vec2 xy=(uv-.5)*vec2(1.5,-1.);
  vec2 delta=(uv-cursor)*vec2(1.5,-1.);
  float radius=length(delta);
  float nearMouse=exp(-radius*radius*42.)*strength;
  float wave=sin(15.*uv.y+clock*1.7+uv.x*8.);
  float fleck=pow(seed.z,10.);
  float lift=band*band*(.05+fleck*.93)+fleck*.035+nearMouse*.09;
  float z=(.09*light+.04*edge+.011*wave)*motion+lift*(seed.y-.32);
  vec3 p=vec3(xy,z);
  p.xy+=lift*vec2(.21+seed.y*.45,(seed.x-.5)*.85+.12*wave);
  p.xy+=normalize(delta+vec2(.0001))*nearMouse*(.009+.068*seed.z);
  float yaw=motion*(.145*sin(clock*.67)+.29*(cursor.x-.5)*strength);
  p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
  p.y+=motion*.004*sin(3.7*p.x+clock)*light;
  float perspective=2.9/(2.9-p.z);
  gl_Position=vec4(p.xy*vec2(1.33333,2.)*perspective,0.,1.);
  float intensity=pow(light,.68)+edge*.74;
  vec3 silver=mix(vec3(.35,.43,.51),vec3(.045,.06,.09),min(1.,intensity*1.65));
  vec3 amber=vec3(1.,.285,.025);
  float shimmer=.88+.12*sin(clock*1.9+seed.x*5.+wave);
  vec3 color=mix(silver,amber,max(warm,band*.92));
  color=mix(color,vec3(1.,.46,.055),line);
  float alpha=smoothstep(-.086,-.008,d)*(.72+seed.z*.43);
  tint=vec4(color,alpha*min(1.,intensity*1.85+.09+band*.38+line*.63)*shimmer);
  gl_PointSize=max(1.,spacing*perspective*(.57+intensity*.5+seed.x*.32+band*.46));
}`
const fragment = `#version 300 es
precision highp float;
in vec4 tint;
out vec4 pixel;
void main(){
  float distanceToCenter=length(gl_PointCoord-.5);
  float opacity=1.-smoothstep(.19,.50,distanceToCenter);
  pixel=vec4(tint.rgb,opacity*tint.a);
}`
export function createField(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: true,
    depth: false,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  const compile = (vertex: string, fragment: string) => {
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader) ?? 'Shader compilation failed')
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program) ?? 'Program link failed')
    return program
  }
  const program = compile(vertex, fragment),
    drawing = compile(sheetVertex, sheetFragment),
    type = compile(sheetVertex, glyphFragment)
  const rule = gl.getUniformLocation(drawing, 'sheet')
  const typeGrid = gl.getUniformLocation(type, 'grid')
  const reveal = gl.getUniformLocation(type, 'reveal')
  const seconds = gl.getUniformLocation(type, 'seconds')
  gl.useProgram(type)
  gl.uniform1i(gl.getUniformLocation(type, 'letters'), 1)
  const font = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, font)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, alphabet())
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  gl.useProgram(program)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const uniform = (key: string) => gl.getUniformLocation(program, key)
  const time = uniform('clock'),
    cut = uniform('cut'),
    mouse = uniform('cursor'),
    weight = uniform('strength'),
    move = uniform('motion'),
    grid = uniform('grid'),
    spacing = uniform('spacing')
  let size = 0
  return {
    resize(w: number) {
      const width = Math.round(w * Math.min(devicePixelRatio, 2))
      if (width === canvas.width && size) return
      canvas.width = width
      canvas.height = Math.round((width * 2) / 3)
      gl.viewport(0, 0, width, canvas.height)
      const cols = Math.max(180, Math.min(480, Math.floor(w / 2.05)))
      const rows = Math.floor((cols * 2) / 3)
      const count = Math.round(Math.max(102, Math.min(196, w / 5)))
      gl.useProgram(type)
      gl.uniform2f(typeGrid, count, Math.round(count / 2.25))
      gl.useProgram(program)
      size = cols * rows
      gl.uniform2f(grid, cols, rows)
      gl.uniform1f(spacing, width / cols)
    },
    draw(
      t: number,
      boundary: number,
      x: number,
      y: number,
      intensity: number,
      angle: number,
      sheet: number,
      print: number,
    ) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (sheet > 0.001) {
        gl.useProgram(drawing)
        gl.uniform1f(rule, sheet)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.useProgram(program)
      }
      if (print > 0.001) {
        gl.useProgram(type)
        gl.uniform1f(reveal, print)
        gl.uniform1f(seconds, t)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.useProgram(program)
      }
      if (boundary > 1.09) return
      gl.uniform1f(time, t)
      gl.uniform1f(cut, boundary)
      gl.uniform2f(mouse, x, y)
      gl.uniform1f(weight, intensity)
      gl.uniform1f(move, angle)
      gl.drawArrays(gl.POINTS, 0, size)
    },
    // Swap the cover picture. All three passes sample this one texture.
    picture(next: HTMLImageElement) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, next)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    dispose() {
      gl.deleteTexture(tex)
      gl.deleteTexture(font)
      gl.deleteProgram(type)
      gl.deleteProgram(program)
      gl.deleteProgram(drawing)
    },
  }
}
