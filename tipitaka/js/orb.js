// The light: a slowly moving cloud of light, drawn on the graphics card. It is the one control for talking.
// states: rest (a dim, still dot), listen (breathes slowly), think (turns), speak (moves with the voice: level(x), 0 to 1).
// bump(x) makes it swell for a moment, as when a word is heard.
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;uniform vec2 r;uniform float t,e,s,k;uniform vec3 a,b,c;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float v=0.,w=.5;for(int i=0;i<3;i++){v+=w*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;w*=.42;}return v*1.12;}
void main(){
 vec2 p=(gl_FragCoord.xy/r*2.-1.);float R=length(p);
 float an=s*(1.-R)*2.2;mat2 m=mat2(cos(an),-sin(an),sin(an),cos(an));vec2 q=m*p*(.85+.25*s);
 vec2 w=vec2(f(q+vec2(0.,t*.20)),f(q+vec2(5.2-t*.17,1.3)))-.47;
 vec2 v=vec2(f(q+1.7*w+vec2(1.7,9.2+t*.13)),f(q+1.7*w+vec2(8.3-t*.11,2.8)))-.47;
 float g=clamp(.5+(f(q+2.*v+t*.05)-.47)*2.4,0.,1.);
 float edge=.62+.08*e+v.x*(.26+.4*e);
 float body=1.-smoothstep(edge-.42,edge+.26,R);
 float halo=exp(-R*R*4.6)*(.5+.4*e);
 vec2 l=normalize(vec2(sin(t*.21),cos(t*.21)+.4));
 float z=clamp(.5+dot(p,l)*.60+(g-.5)*.2,0.,1.);
 vec3 col=z<.5?mix(a,c,smoothstep(.05,.5,z)):mix(c,b,smoothstep(.5,1.02,z));
 vec2 o=p+v*.55+l*.04;float core=exp(-dot(o,o)*(7.-2.5*e));
 col=mix(col,vec3(1.,.985,.955),core*mix(.72,.86,k));
 col=mix(pow(col,vec3(1.25)),col,mix(core,1.,k));
 float al=clamp(max(body*(.92+.08*core),halo),0.,1.)*(1.-smoothstep(.74,1.,R));
 gl_FragColor=vec4(col*al,al);}`;
export function createOrb(cv, colors) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let gl = null; try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch {}
  const O = { state: 'rest', set(s) { O.state = s; cv.parentElement.dataset.mode = s; wake(); }, level(x) { lv = Math.max(lv, Math.min(1, x * 4.5)); lvAt = performance.now(); wake(); }, bump(x = .5) { boost = Math.min(1.2, boost + x); wake(); }, dark(v) { K = v ? 1 : 0; wake(); } };
  cv.parentElement.dataset.mode = 'rest';
  let boost = 0, lv = 0, lvAt = -9e9, E = .1, SW = 0, T = 40, K = 0, last = 0, raf = 0;
  if (!gl) { cv.parentElement.classList.add('flat'); return O; }
  const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.parentElement.classList.add('flat'); return O; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const x of 'rteskabc') U[x] = gl.getUniformLocation(pr, x); const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255);
  gl.uniform3fv(U.a, rgb(colors[0])); gl.uniform3fv(U.b, rgb(colors[1])); gl.uniform3fv(U.c, rgb(colors[2]));
  function draw(now) {
    raf = 0; if (document.hidden) return; const b = document.body.classList; if (last && !b.contains('up') && !b.contains('talking')) { raf = -1; setTimeout(() => { raf = requestAnimationFrame(draw); }, 160); return; } const dt = Math.min(.05, (now - last) / 1000 || .016), rest = O.state === 'rest', heard = now - lvAt < 500;
    if (rest && now - last < 32 && last) { raf = requestAnimationFrame(draw); return; } last = now;
    const goal = { rest: .04, listen: .26 + .17 * Math.sin(now / 640), think: .22, speak: heard ? .12 + .8 * lv : .34 + .15 * Math.sin(now / 310) * Math.sin(now / 1170) }[O.state]; lv *= Math.exp(-dt * 7); boost *= Math.exp(-dt * 3.2);
    E += (goal + boost - E) * Math.min(1, dt * (O.state === 'speak' ? 12 : 6)); SW += ((O.state === 'think' ? 1 : 0) - SW) * Math.min(1, dt * 2.5); T += dt * (.34 + E * 1.0 + SW * 1.1);
    const dpr = Math.min(2, devicePixelRatio || 1), box = cv.getBoundingClientRect().width, px = Math.round(Math.min(480, Math.max(150, box * dpr))); if (Math.abs(cv.width - px) > 24) cv.width = cv.height = px;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.r, cv.width, cv.height); gl.uniform1f(U.t, T); gl.uniform1f(U.e, E); gl.uniform1f(U.s, SW); gl.uniform1f(U.k, K); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still.matches && !(rest && Math.abs(E - goal) < .01 && SW < .02)) raf = requestAnimationFrame(draw); else last = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }
  document.addEventListener('visibilitychange', () => { last = 0; wake(); }); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.parentElement.classList.add('flat'); }); wake(); return O;
}
