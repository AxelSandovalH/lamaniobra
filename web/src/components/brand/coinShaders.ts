/**
 * Sombreadores de la moneda. No hay focos: el oro y la gema brillan por sí mismos,
 * y lo único que los toca desde fuera son las 7 luces del fondo (aura.ts).
 */

export const MAX_PLANES = 96;

/** Lo que se ve al mirar en una dirección: carbón y las luces de los chakras. */
const AURA = /* glsl */ `
uniform vec4 uL[7]; // dirección en el mundo, potencia
uniform vec3 uC[7];
vec3 aura(vec3 d){
  vec3 c = vec3(.016, .0155, .017) * (1.3 + d.y);
  for (int i = 0; i < 7; i++){
    float a = max(dot(d, uL[i].xyz), 0.);
    float b = max(dot(d, uL[i].xyz * vec3(1., 1., -1.)), 0.);
    c += uC[i] * uL[i].w * (pow(a, 5.) * .9 + pow(a, 36.) * 1.8 + pow(b, 6.) * .45);
  }
  return c;
}`;

export const VERT = /* glsl */ `
varying vec3 vL;
varying vec3 vN;
varying vec3 vW;
varying vec3 vNl; // normal sin girar
void main(){
  vL = position;
  vNl = normal;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const GOLD_FRAG = /* glsl */ `
varying vec3 vL;
varying vec3 vN;
varying vec3 vW;
varying vec3 vNl;
uniform mat4 modelMatrix;
uniform float uT;
uniform float uHole; // hueco central donde va la gema
${AURA}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main(){
  float r = length(vL.xy);
  if (r < uHole) discard;
  // Desgaste: manchas suaves y grano de metal viejo.
  vec2 g = vL.xy + vL.z * vec2(.9, -.7);
  float worn = noise(g * .16) * .6 + noise(g * .5) * .4;
  float grain = noise(g * 2.6) - .5;
  // Cara ligeramente abombada y martillada, para que la luz resbale por ella.
  vec3 bump = vec3(vL.xy * .0042, 0.) + .10 * vec3(noise(vL.xy * .12) - .5, noise(vL.yx * .12 + 9.) - .5, 0.);
  vec3 Nl = normalize(vNl + bump);
  vec3 N = normalize(mat3(modelMatrix) * Nl);
  vec3 V = normalize(cameraPosition - vW);
  float ndv = clamp(dot(N, V), 0., 1.);

  // Esencia: nace en la gema y recorre el metal hacia las puntas, como un pulso.
  float breath = .5 + .5 * sin(uT * .8);
  float core = exp(-max(r - 16., 0.) / 30.);
  float wave = pow(.5 + .5 * sin(r * .075 - uT * 1.15 + worn * 1.8), 4.);
  float e = .17 + core * (.34 + .18 * breath) + wave * .34;
  e *= .84 + .26 * worn + grain * .10;
  vec3 metal = mix(vec3(.46, .185, .022), vec3(1., .60, .16), clamp(e * 1.15, 0., 1.));
  // Los cantos quedan en penumbra y el bisel pulido atrapa la luz: así se lee el relieve.
  float nz = abs(normalize(vNl).z);
  float face = smoothstep(.2, .95, nz);
  float bevel = smoothstep(.08, .4, nz) * (1. - smoothstep(.72, .985, nz));
  vec3 col = metal * e * (.35 + .65 * ndv) * mix(.34, 1., face);
  col += vec3(1., .70, .30) * bevel * (.16 + .75 * e) * (.3 + .7 * ndv);
  // La gema es la lámpara: alumbra los cantos que la miran.
  float lit = max(dot(normalize(vNl), normalize(vec3(-vL.xy, sign(vL.z) * 9.))), 0.);
  col += vec3(1., .56, .20) * lit * lit * (26. / (14. + r)) * (.26 + .20 * breath) * mix(1., .45, face);
  // Filo encendido, también propio.
  col += vec3(.85, .50, .16) * pow(1. - ndv, 3.) * (.10 + .10 * core + .14 * wave);
  // Lo que le llega de las luces del fondo, teñido por el oro.
  col += vec3(.95, .60, .22) * aura(reflect(-V, N)) * .50;
  // La gema tiñe su alrededor.
  col += vec3(.26, .03, .60) * exp(-max(r - 16., 0.) / 4.) * (.20 + .16 * breath);

  col = 1. - exp(-col * 1.9);
  gl_FragColor = vec4(mix(col * col * 1.25, col, .55), 1.);
  #include <colorspace_fragment>
}`;

/**
 * Gema transparente de verdad: cada rayo entra, se refracta, rebota contra las facetas
 * (reflexión interna total) y al salir ve lo que hay al otro lado.
 */
export const GEM_FRAG = /* glsl */ `
varying vec3 vL;
varying vec3 vW;
uniform mat4 modelMatrix;
uniform vec3 uCam; // cámara en el espacio de la gema
uniform vec4 uP[${MAX_PLANES}]; // facetas: normal, distancia
uniform int uN;
uniform float uT;
${AURA}
vec3 outside(vec3 d){
  // El engaste de oro se refleja desde los lados.
  vec3 gold = vec3(.95, .56, .18) * exp(-pow(d.z / .30, 2.)) * .42;
  vec3 w = normalize(mat3(modelMatrix) * d);
  // Tres chispas fijas muy finas: las facetas las atrapan al girar.
  float s = pow(max(dot(w, vec3(.48, .64, .60)), 0.), 90.) + pow(max(dot(w, vec3(-.70, .20, .686)), 0.), 120.)
          + pow(max(dot(w, vec3(.30, -.50, -.812)), 0.), 70.);
  return aura(w) * 1.9 + gold + vec3(1.2, 1., 1.5) * s * 2.2;
}
vec3 trace(vec3 p, vec3 d, float ior, out float path){
  path = 0.;
  for (int b = 0; b < 5; b++){
    float best = 1e5;
    vec3 n = vec3(0.);
    for (int i = 0; i < ${MAX_PLANES}; i++){
      if (i >= uN) break;
      float k = dot(d, uP[i].xyz);
      if (k < 1e-4) continue;
      float s = (uP[i].w - dot(p, uP[i].xyz)) / k;
      if (s < best){ best = s; n = uP[i].xyz; }
    }
    best = max(best, 0.);
    p += d * best;
    path += best;
    vec3 o = refract(d, -n, ior);
    if (dot(o, o) > 0.) return outside(o);
    d = reflect(d, n);
  }
  return outside(d) * .6;
}
void main(){
  vec3 rd = normalize(vL - uCam);
  vec3 n = vec3(0., 0., 1.);
  float best = -1e5;
  for (int i = 0; i < ${MAX_PLANES}; i++){
    if (i >= uN) break;
    float s = dot(vL, uP[i].xyz) - uP[i].w;
    if (s > best && dot(rd, uP[i].xyz) < 0.){ best = s; n = uP[i].xyz; }
  }
  float c = clamp(-dot(rd, n), 0., 1.);
  float fres = .10 + .90 * pow(1. - c, 5.);
  // Cada color se dobla distinto: los destellos se abren en arcoíris.
  float path, len;
  vec3 t;
  t.r = trace(vL, refract(rd, n, 1. / 1.86), 1.86, len).r;
  t.g = trace(vL, refract(rd, n, 1. / 1.92), 1.92, path).g;
  t.b = trace(vL, refract(rd, n, 1. / 1.99), 1.99, len).b;
  // El morado es el cristal: cuanto más camino recorre la luz, más se tiñe.
  t *= exp(-vec3(.026, .062, .004) * path);
  vec3 own = vec3(.20, .022, .62) * (.15 + .08 * sin(uT * .8)) * (.5 + path / 45.);
  vec3 col = t * (1. - fres) + outside(reflect(rd, n)) * fres + own;
  col = 1. - exp(-col * 2.1);
  gl_FragColor = vec4(col, clamp(.62 + max(col.r, col.b), 0., 1.));
  #include <colorspace_fragment>
}`;
