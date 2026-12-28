// A screen-space technical illustration, derived from the cover texture only.
// Neither pass samples a replay or pretends to be geometric ground truth.
export const sheetVertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0,1);
}`
export const sheetFragment = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform float sheet;
in vec2 uv;
out vec4 pixel;
float shade(vec2 p, float level) {
  return 1.-dot(textureLod(source,clamp(p,.001,.999),level).rgb,vec3(.299,.587,.114));
}
float gradientAt(vec2 h, float level) {
  vec2 a=vec2(h.x,0), b=vec2(0,h.y);
  return length(vec2(shade(uv+a,level)-shade(uv-a,level),shade(uv+b,level)-shade(uv-b,level)));
}
float lines(float x, float thickness){
  float width=max(.005,fwidth(x));
  return 1.-smoothstep(0.,width*thickness,abs(fract(x+.5)-.5));
}
void main(){
  float x=uv.x*1.5, y=uv.y;
  float border=1.2*sheet-.1;
  if(uv.x>border+.045) discard;
  vec3 rgb=textureLod(source,uv,.75).rgb;
  vec2 h=1./vec2(textureSize(source,0));
  float dark=shade(uv,.9);
  float form=shade(uv,3.);
  float object=smoothstep(.018,.11,form);
  float warm=smoothstep(.085,.45,rgb.r-rgb.b);
  float edge=gradientAt(h*1.75,.75)*2.9+gradientAt(h*4.,2.1)*.57;
  float grid=min(1.,max(lines(12.*x,.9),lines(12.*y,.9))*.2+max(lines(60.*x,.82),lines(60.*y,.82))*.07);
  float hatch=lines((x+y)*104.,1.1);
  float contour=lines(form*9.+x*3.,.75);
  vec3 ink=mix(vec3(.066,.201,.32),vec3(.75,.232,.029),warm);
  vec3 soft=mix(vec3(.48,.685,.81),vec3(.995,.576,.206),warm);
  vec3 paper=mix(vec3(1.),vec3(.48,.66,.81),grid);
  vec3 drawing=mix(paper,soft,object*(.11+.62*dark));
  drawing=mix(drawing,ink,clamp(edge+.18*hatch*dark+.22*contour*object,.0,.98));
  float beam=1.-smoothstep(.0,.002,abs(uv.x-border));
  drawing=mix(drawing,vec3(1.,.38,.095),beam);
  float opacity=1.-smoothstep(border,border+.044,uv.x);
  pixel=vec4(drawing,opacity);
}`
