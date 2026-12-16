// Las dos nubes de la escena: los cubitos en que se deshace el sobre (y arman la carta) y las chispas/confeti.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, Points, ShaderMaterial, Vector2,
} from 'three';

const COLUMNAS = 44;
const FILAS = 62;

// Achica un dibujo a la grilla de cubitos → sus colores (RGBA de 0 a 255).
function pixelar(canvas) {
  const chico = document.createElement('canvas');
  chico.width = COLUMNAS;
  chico.height = FILAS;
  const c = chico.getContext('2d', { willReadFrequently: true });
  c.drawImage(canvas, 0, 0, COLUMNAS, FILAS);
  return c.getImageData(0, 0, COLUMNAS, FILAS).data;
}

const VERTICE_CUBOS = /* glsl */`
  attribute vec3 aInicio; attribute vec3 aFin; attribute vec3 aColorA; attribute vec3 aColorB; attribute vec4 aAzar;
  uniform float uT; uniform float uAlto; uniform vec2 uCelda;
  varying vec3 vColor; varying vec3 vNormal2;
  mat3 girar(vec3 e, float a) {
    float s = sin(a), c = cos(a), o = 1.0 - c;
    return mat3(o*e.x*e.x+c, o*e.x*e.y-e.z*s, o*e.z*e.x+e.y*s,
                o*e.x*e.y+e.z*s, o*e.y*e.y+c, o*e.y*e.z-e.x*s,
                o*e.z*e.x-e.y*s, o*e.y*e.z+e.x*s, o*e.z*e.z+c);
  }
  void main() {
    // Cada cubito sale y llega a su tiempo: estalla de arriba hacia abajo, como se abrió el sobre.
    float demora = aAzar.x * 0.16 + (0.5 - aInicio.y / uAlto) * 0.16;
    float t = clamp((uT - demora) / 0.68, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    float vuelo = sin(3.14159 * pow(t, 0.62));
    vec3 p = mix(aInicio, aFin, e);
    vec3 afuera = normalize(vec3(aInicio.xy * 1.1, 0.0) + (aAzar.yzw - 0.5) * 2.6);
    p += afuera * vuelo * (0.35 + aAzar.y * 1.5);
    float remolino = vuelo * (0.9 + aAzar.z * 0.8);
    float cs = cos(remolino), sn = sin(remolino);
    p.xz = mat2(cs, -sn, sn, cs) * p.xz;
    mat3 giro = girar(normalize(aAzar.yzw - 0.5 + 0.001), vuelo * (3.0 + aAzar.w * 7.0));
    float tam = mix(1.0, 0.5 + aAzar.z * 0.8, vuelo);
    vec3 local = position * vec3(uCelda, uCelda.x) * tam;
    vNormal2 = normalMatrix * (giro * normal);
    vColor = mix(aColorA, aColorB, smoothstep(0.25, 0.7, t));
    // En el aire se encienden, algunos casi blancos.
    vColor += vuelo * (0.12 + step(0.82, aAzar.x) * 0.75) * (0.35 + vColor);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p + giro * local, 1.0);
  }`;

const FRAGMENTO_CUBOS = /* glsl */`
  varying vec3 vColor; varying vec3 vNormal2;
  void main() {
    float luz = 0.45 + 0.6 * max(dot(normalize(vNormal2), normalize(vec3(0.25, 0.5, 0.85))), 0.0);
    gl_FragColor = vec4(vColor * luz, 1.0);
  }`;

// desde / hasta: { dibujo, ancho, alto, relieve? } — la forma de la que salen y la que arman.
// El avance se maneja con malla.material.uniforms.uT (0 = sobre, 1 = carta).
export function crearCubos(desde, hasta) {
  const a = pixelar(desde.dibujo);
  const b = pixelar(hasta.dibujo);
  const total = COLUMNAS * FILAS;
  const datos = { aInicio: [], aFin: [], aColorA: [], aColorB: [], aAzar: [] };
  for (let i = 0; i < total; i += 1) {
    const x = ((i % COLUMNAS) + 0.5) / COLUMNAS - 0.5;
    const y = 0.5 - (Math.floor(i / COLUMNAS) + 0.5) / FILAS;
    datos.aInicio.push(x * desde.ancho, y * desde.alto, desde.relieve(x * desde.ancho, y * desde.alto));
    datos.aFin.push(x * hasta.ancho, y * hasta.alto, 0);
    datos.aColorA.push(a[i * 4] / 255, a[i * 4 + 1] / 255, a[i * 4 + 2] / 255);
    datos.aColorB.push(b[i * 4] / 255, b[i * 4 + 1] / 255, b[i * 4 + 2] / 255);
    datos.aAzar.push(Math.random(), Math.random(), Math.random(), Math.random());
  }
  const caja = new BoxGeometry(1, 1, 1);
  const geo = new InstancedBufferGeometry();
  geo.index = caja.index;
  geo.setAttribute('position', caja.attributes.position);
  geo.setAttribute('normal', caja.attributes.normal);
  for (const [nombre, lista] of Object.entries(datos)) {
    geo.setAttribute(nombre, new InstancedBufferAttribute(new Float32Array(lista), nombre === 'aAzar' ? 4 : 3));
  }
  geo.instanceCount = total;
  const malla = new Mesh(geo, new ShaderMaterial({
    vertexShader: VERTICE_CUBOS,
    fragmentShader: FRAGMENTO_CUBOS,
    uniforms: {
      uT: { value: 0 },
      uAlto: { value: desde.alto },
      uCelda: { value: new Vector2(desde.ancho / COLUMNAS, desde.alto / FILAS) },
    },
  }));
  malla.frustumCulled = false;
  malla.visible = false;
  return malla;
}

// Cuadraditos de luz con física simple (gravedad + freno). tamano: en unidades de la escena.
export function crearLuces(cantidad, color, tamano, gravedad) {
  const pos = new Float32Array(cantidad * 3);
  const vel = new Float32Array(cantidad * 3);
  const vidas = new Float32Array(cantidad); // 1 = recién nacida, 0 = apagada
  const duracion = new Float32Array(cantidad).fill(1);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aVida', new BufferAttribute(vidas, 1));
  geo.setAttribute('aTono', new BufferAttribute(new Float32Array(cantidad).map(() => Math.random()), 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color(color).convertLinearToSRGB() }, uTam: { value: tamano }, uEscala: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aVida; attribute float aTono; uniform float uTam; uniform float uEscala;
      varying float vVida; varying float vTono;
      void main() {
        vVida = aVida; vTono = aTono;
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uTam * uEscala * (0.35 + aTono) * sqrt(max(aVida, 0.0)) / -p.z;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying float vVida; varying float vTono;
      void main() {
        if (vVida <= 0.0) discard;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), step(0.6, vTono) * 0.75), min(vVida * 1.6, 1.0));
      }`,
  });
  const puntos = new Points(geo, material);
  puntos.frustumCulled = false;
  let siguiente = 0;
  let vivas = 0;
  return {
    puntos,
    hayVivas: () => vivas > 0,
    // píxeles por unidad a distancia 1 de la cámara
    escalar(escala) { material.uniforms.uEscala.value = escala; },
    emitir(posicion, velocidad, segundos) {
      pos.set(posicion, siguiente * 3);
      vel.set(velocidad, siguiente * 3);
      vidas[siguiente] = 1;
      duracion[siguiente] = segundos;
      siguiente = (siguiente + 1) % cantidad;
    },
    avanzar(dt) {
      vivas = 0;
      const freno = Math.exp(-1.5 * dt);
      for (let i = 0; i < cantidad; i += 1) {
        if (vidas[i] <= 0) continue;
        vivas += 1;
        vidas[i] -= dt / duracion[i];
        vel[i * 3 + 1] -= gravedad * dt;
        for (let k = i * 3; k < i * 3 + 3; k += 1) {
          vel[k] *= freno;
          pos[k] += vel[k] * dt;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aVida.needsUpdate = true;
    },
  };
}
