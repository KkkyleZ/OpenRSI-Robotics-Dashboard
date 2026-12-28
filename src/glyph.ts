// Print a moving field of type from the same cover texture used by the particles.
// An atlas keeps the pass to a single triangle at any viewport size.
export function alphabet() {
  const chars = ' .:-+i1ltrX%#8MW'
  const atlas = document.createElement('canvas')
  atlas.width = 32 * chars.length
  atlas.height = 48
  const ctx = atlas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 42px monospace'
  Array.from(chars).forEach((char, i) => ctx.fillText(char, 32 * i + 16, 24))
  return atlas
}
export const glyphFragment = `#version 300 es
precision highp float;
uniform sampler2D source, letters;
uniform float reveal, seconds;
uniform vec2 grid;
in vec2 uv;
out vec4 pixel;
float darkness(vec3 c){return 1.-dot(c,vec3(.299,.587,.114));}
float ripple(vec2 p){return sin(19.*p.x-3.*seconds+11.*p.y)*.5+.5;}
void main(){
  vec2 cell=floor(grid*uv);
  vec2 center=(cell+.5)/grid;
  float seed=fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
  float sweep=1.4*reveal-.19-(1.-center.x)+.10*(center.y-.5);
  float edge=sweep+.065*(seed-.5);
  if(edge<-.12)discard;
  vec3 rgb=textureLod(source,center,2.).rgb;
  float v=darkness(rgb);
  vec2 d=1./grid;
  float detail=abs(v-darkness(textureLod(source,center+d*vec2(.62,.3),1.).rgb));
  float hot=1.-smoothstep(.0,.10,abs(edge));
  float tone=clamp(pow(max(v-.017,0.),.64)*1.12+detail*.7,0.,1.);
  float wave=ripple(center);
  float glyph=floor(clamp(tone*(14.+wave*1.5)+(seed-.45)*1.6+hot*6.,0.,15.));
  vec2 at=fract(uv*grid);
  float alpha=textureLod(letters,vec2((glyph+at.x)/16.,at.y),1.05).a;
  float amber=smoothstep(.08,.38,rgb.r-rgb.b);
  vec3 ink=mix(vec3(.065,.114,.155),vec3(1.,.32,.01),max(amber,hot));
  vec3 base=mix(vec3(1.),ink,clamp((v*v+.2*amber)*.7,0.,1.));
  vec3 color=mix(base,ink,alpha);
  pixel=vec4(color,smoothstep(-.095,.08,edge));
}`
