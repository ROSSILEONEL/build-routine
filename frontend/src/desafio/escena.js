// La escena 3D del sobre: flota, se rasga siguiendo el dedo, explota en cubitos y los cubitos arman la carta.
// Se carga aparte (import dinámico) porque three.js pesa y solo hace falta al abrir el desafío.
// No sabe nada de React: avisa en qué fase está con onFase.
//
// Fases: cerrado → rasgando → estallido → dorso → girando → revelada
import {
  AdditiveBlending, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, PointLight, RingGeometry, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CARTA, PALETAS, SOBRE } from './dibujos.js';
import { crearCubos, crearLuces } from './particulas.js';

const ANCHO = 2.2;
const ALTO = (ANCHO * SOBRE.alto) / SOBRE.ancho;
const ALTO_CARTA = (ANCHO * CARTA.alto) / CARTA.ancho;
const Y_CORTE = ALTO / 2 - ALTO * SOBRE.corte;
const CONFETI = 220;

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (t) => t * t * (3 - 2 * t);
const azar = (a, b) => a + Math.random() * (b - a);

// Panza del sobre: inflado al medio, chato en los sellos, con arrugas que nacen en los bordes.
function relieve(x, y) {
  const u = Math.min(1, Math.abs(x / (ANCHO / 2)));
  const v = Math.min(1, Math.abs(y / (ALTO / 2)));
  const panza = 0.2 * (1 - u ** 3) * (1 - v ** 5);
  const cercaSello = v ** 4 * (1 - v ** 14);
  return panza
    + Math.sin(x * 17 + Math.sin(y * 3) * 1.5) * 0.02 * cercaSello
    + Math.sin(x * 4 + y * 6.5) * 0.009 * (1 - v ** 4);
}

// Un pedazo del sobre entre dos alturas, con la parte de la textura que le corresponde.
function pedazoDeSobre(yAbajo, yArriba, filas) {
  const geo = new PlaneGeometry(ANCHO, yArriba - yAbajo, 72, filas);
  geo.translate(0, (yArriba + yAbajo) / 2, 0);
  const { position: pos, uv } = geo.attributes;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, relieve(x, y));
    uv.setXY(i, x / ANCHO + 0.5, y / ALTO + 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

// Textura de luz: un halo redondo, o un abanico de rayos que sale del punto medio de abajo.
function texturaDeLuz(tipo) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  if (tipo === 'halo') {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgb(255 255 255 / 90%)');
    g.addColorStop(0.3, 'rgb(255 255 255 / 30%)');
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  } else {
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(128, 256, 0, 128, 256, 250);
    g.addColorStop(0, 'rgb(255 255 255 / 55%)');
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    for (let i = 0; i < 13; i += 1) {
      const angulo = -Math.PI / 2 + (i - 6) * 0.17 + azar(-0.05, 0.05);
      const ancho = azar(0.015, 0.06);
      c.beginPath();
      c.moveTo(128, 256);
      c.arc(128, 256, 250, angulo - ancho, angulo + ancho);
      c.fill();
    }
  }
  return new CanvasTexture(canvas);
}

const luz = (geometria, color, textura = null) => new Mesh(geometria, new MeshBasicMaterial({
  map: textura, color, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
}));

function texturaDe(dibujo) {
  const textura = new CanvasTexture(dibujo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

// contenedor: donde se monta el canvas (ocupa todo). marco: el elemento donde tiene que quedar centrado el sobre.
export function crearEscena({ contenedor, marco, dibujoSobre, dibujoDorso, tipo, onFase }) {
  const paleta = PALETAS[tipo];
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const { domElement: canvas } = renderer;
  canvas.setAttribute('aria-hidden', 'true');
  contenedor.append(canvas);

  const escena = new Scene();
  const camara = new PerspectiveCamera(32, 1, 0.1, 60);
  // Un "cuarto" con luces para que la lámina tenga qué reflejar.
  const pmrem = new PMREMGenerator(renderer);
  const cuarto = new RoomEnvironment();
  escena.environment = pmrem.fromScene(cuarto, 0.03).texture;
  escena.environmentIntensity = 0.75;
  cuarto.dispose();
  pmrem.dispose();
  const foco = new PointLight('#ffffff', 14);

  const todo = new Group(); // se ubica sobre el marco
  const objeto = new Group(); // el sobre o la carta: flota y se inclina
  escena.add(foco, todo);

  // --- Sobre: cuerpo + tira de arriba ---
  const lamina = new MeshPhysicalMaterial({
    map: texturaDe(dibujoSobre), metalness: 0.5, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25,
    iridescence: 0.7, iridescenceIOR: 1.6, alphaTest: 0.5, side: DoubleSide, emissive: paleta.luz, emissiveIntensity: 0,
  });
  const tira = new Mesh(pedazoDeSobre(Y_CORTE, ALTO / 2, 8), lamina);
  const tiraOriginal = tira.geometry.attributes.position.array.slice();
  const sobre = new Group();
  sobre.add(new Mesh(pedazoDeSobre(-ALTO / 2, Y_CORTE, 90), lamina), tira);

  // --- Carta (dorso) y los cubitos que la arman ---
  const carta = new Mesh(new PlaneGeometry(ANCHO, ALTO_CARTA), new MeshPhysicalMaterial({
    map: texturaDe(dibujoDorso), metalness: 0.25, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15,
    iridescence: 0.8, transparent: true, side: DoubleSide, emissive: paleta.luz, emissiveIntensity: 0,
  }));
  carta.visible = false;
  const cubos = crearCubos(
    { dibujo: dibujoSobre, ancho: ANCHO, alto: ALTO, relieve },
    { dibujo: dibujoDorso, ancho: ANCHO, alto: ALTO_CARTA },
  );

  // --- Luces ---
  const halo = luz(new PlaneGeometry(7, 7), paleta.medio, texturaDeLuz('halo'));
  halo.position.z = -1;
  const rayos = luz(new PlaneGeometry(4.6, 3.4).translate(0, 1.7, 0), PALETAS.serie.chispa, texturaDeLuz('rayos'));
  rayos.position.set(0, Y_CORTE, -0.15);
  const filo = luz(new PlaneGeometry(0.5, ALTO_CARTA * 1.5), paleta.chispa, texturaDeLuz('halo'));
  const onda = luz(new RingGeometry(0.93, 1, 96), paleta.luz);
  const piso = new Group();
  for (const radio of [1.35, 1.75]) {
    const aro = luz(new RingGeometry(radio - 0.008, radio, 128), PALETAS.serie.luz);
    aro.material.opacity = 0.35;
    piso.add(aro);
  }
  piso.rotation.x = -Math.PI / 2 + 0.16;
  piso.position.y = -ALTO / 2 - 0.12;
  const chispas = crearLuces(420, PALETAS.serie.luz, 0.07, 2.6);
  const confeti = crearLuces(CONFETI, paleta.luz, 0.11, 1.6);

  objeto.add(sobre, carta, cubos, rayos);
  todo.add(objeto, halo, filo, onda, piso, chispas.puntos, confeti.puntos);

  // --- Estado ---
  let fase = 'cerrado';
  let reloj = 0; // segundos dentro de la fase
  let total = 0;
  let rasgado = 0; // 0 = cerrado, 1 = la tira se arrancó entera
  let sigueSolo = false; // se está rasgando sin el dedo
  let terminada = false;
  let cuadro = 0;
  let anterior = 0;
  let arrastre = null;
  let anchoEnPantalla = 300;
  const puntero = { x: 0, y: 0, sx: 0, sy: 0 };

  function pasarA(nueva) {
    fase = nueva;
    reloj = 0;
    onFase(nueva);
  }

  function medir() {
    const w = contenedor.clientWidth || 1;
    const h = contenedor.clientHeight || 1;
    const base = contenedor.getBoundingClientRect();
    const caja = marco.getBoundingClientRect();
    // Que el sobre entre en el marco, a lo alto y a lo ancho, y no sea gigante en pantallas grandes.
    const alto = Math.max(80, Math.min(caja.height * 0.82, (caja.width * 0.74 * ALTO) / ANCHO, 560));
    const unidad = alto / ALTO; // píxeles por unidad
    const tangente = Math.tan((camara.fov * Math.PI) / 360);
    renderer.setSize(w, h);
    camara.aspect = w / h;
    camara.position.z = h / unidad / (2 * tangente);
    camara.updateProjectionMatrix();
    todo.position.x = (caja.left + caja.width / 2 - base.left - w / 2) / unidad;
    todo.position.y = -(caja.top + caja.height / 2 - base.top - h / 2) / unidad;
    anchoEnPantalla = ANCHO * unidad;
    const escala = (h * renderer.getPixelRatio()) / (2 * tangente);
    chispas.escalar(escala);
    confeti.escalar(escala);
  }

  // La tira se despega de izquierda a derecha: lo que ya pasó la punta del corte se levanta y se enrula.
  function deformarTira() {
    const pos = tira.geometry.attributes.position;
    const punta = -ANCHO / 2 + rasgado * ANCHO * 1.05;
    for (let i = 0; i < pos.count; i += 1) {
      const x = tiraOriginal[i * 3];
      const z = tiraOriginal[i * 3 + 2];
      const alto = tiraOriginal[i * 3 + 1] - Y_CORTE;
      const d = Math.max(0, punta - x);
      const a = Math.min(d * 0.95, 1.9);
      pos.setXYZ(i, x + d * 0.13, Y_CORTE + alto * Math.cos(a) + d * d * 0.1 + d * 0.05, z + alto * Math.sin(a) + d * 0.22);
    }
    pos.needsUpdate = true;
    tira.geometry.computeVertexNormals();
  }

  function rasgarHasta(valor) {
    const avance = limitar(valor) - rasgado;
    rasgado = limitar(valor);
    if (fase === 'cerrado' && rasgado > 0.01) pasarA('rasgando');
    const x = -ANCHO / 2 + rasgado * ANCHO;
    for (let i = 0; i < Math.min(26, avance * 260); i += 1) {
      chispas.emitir(
        [x + azar(-0.12, 0.05), Y_CORTE + azar(-0.03, 0.05), 0.2],
        [azar(-1.6, 1.1), azar(0.6, 3.4), azar(-0.4, 1.6)],
        azar(0.4, 1.1),
      );
    }
    deformarTira();
  }

  function arrancarTira(dt, t) {
    tira.position.x += dt * (2 + t * 5);
    tira.position.y += dt * (2.2 - t * 3);
    tira.position.z += dt * 2;
    tira.rotation.z -= dt * 1.5;
  }

  // Qué pasa en cada cuadro de cada fase.
  const avances = {
    cerrado() {},

    rasgando(dt) {
      if (sigueSolo) rasgarHasta(rasgado + dt / 0.55);
      else if (!arrastre) rasgarHasta(rasgado - dt * 2.2); // soltó antes de tiempo: vuelve
      rayos.material.opacity = rasgado * 0.75;
      rayos.scale.set(0.4 + rasgado * 0.6, 0.3 + rasgado * 0.7, 1);
      if (rasgado === 0) pasarA('cerrado');
      if (rasgado === 1) {
        navigator.vibrate?.(30);
        pasarA('estallido');
      }
    },

    estallido(dt) {
      const CARGA = 0.5; // el sobre tiembla y sale luz antes de explotar
      const VUELO = 2.1;
      if (reloj < CARGA) {
        const t = reloj / CARGA;
        arrancarTira(dt, t);
        objeto.position.x = Math.sin(reloj * 75) * 0.025 * t;
        rayos.material.opacity = 0.75 + t * 0.25;
        rayos.scale.set(1 + t * 0.4, 1 + t * 0.6, 1);
        lamina.emissiveIntensity = t ** 3 * 0.45;
        for (let i = 0; i < 4; i += 1) {
          chispas.emitir([azar(-1, 1), Y_CORTE, 0], [azar(-1.2, 1.2), azar(2, 5), azar(-0.5, 1)], azar(0.4, 1));
        }
        return;
      }
      if (sobre.visible) {
        sobre.visible = false;
        cubos.visible = true;
        objeto.position.x = 0;
        navigator.vibrate?.([20, 30, 60]);
      }
      const t = limitar((reloj - CARGA) / VUELO);
      cubos.material.uniforms.uT.value = t;
      rayos.material.opacity = Math.max(0, 1 - t * 4);
      halo.material.opacity = Math.sin(Math.PI * Math.min(t * 1.15, 1)) * 0.9 + t * 0.35;
      halo.scale.setScalar(0.7 + t * 0.7);
      if (t < 1) return;
      cubos.visible = false;
      carta.visible = true;
      for (let i = 0; i < 90; i += 1) {
        const a = azar(0, Math.PI * 2);
        const [cx, cy] = [Math.cos(a), Math.sin(a)];
        chispas.emitir([cx * 1.1, cy * 1.5, 0.1], [cx * azar(0.6, 3), cy * azar(0.6, 3), azar(0, 1)], azar(0.4, 1.2));
      }
      pasarA('dorso');
    },

    dorso() {
      const t = limitar(reloj / 0.7);
      carta.material.emissiveIntensity = (1 - t) ** 2 * 0.9;
      carta.scale.setScalar(1 + Math.sin(limitar(reloj / 0.35) * Math.PI) * 0.06);
      onda.scale.setScalar(1.2 + suave(t) * 3.4);
      onda.material.opacity = (1 - t) * 0.9;
      halo.material.opacity = 0.35 + Math.sin(total * 2.2) * 0.08;
    },

    // Gira cada vez más rápido y termina de canto: ahí la reemplaza la carta de verdad (HTML).
    girando() {
      const t = limitar(reloj / 0.85);
      carta.rotation.y = t ** 2.6 * Math.PI * 4.5;
      carta.scale.setScalar(1 - Math.sin(t * Math.PI) * 0.08);
      filo.material.opacity = limitar((t - 0.65) / 0.35);
      halo.material.opacity = 0.35 + t * 0.6;
      if (t < 1) return;
      carta.visible = false;
      for (let i = 0; i < CONFETI; i += 1) {
        const a = azar(0, Math.PI * 2);
        const fuerza = azar(1.5, 6);
        confeti.emitir([0, azar(-1, 1), 0.3], [Math.cos(a) * fuerza, Math.sin(a) * fuerza + 1.2, azar(-1, 2.5)], azar(0.8, 2.2));
      }
      navigator.vibrate?.(40);
      pasarA('revelada');
    },

    revelada() {
      filo.material.opacity = Math.max(0, 1 - reloj * 5);
      filo.scale.x = 1 + reloj * 6;
      halo.material.opacity = Math.max(0, 0.95 - reloj * 0.6);
      onda.scale.setScalar(1 + reloj * 5);
      onda.material.opacity = Math.max(0, 0.9 - reloj * 1.4);
      for (const aro of piso.children) aro.material.opacity = Math.max(0, 0.35 - reloj);
      // Se terminó el confeti: queda la carta HTML y no tiene sentido seguir dibujando.
      terminada = reloj > 2 && !confeti.hayVivas();
    },
  };

  function dibujar(ahora) {
    const dt = Math.min((ahora - anterior) / 1000, 0.05);
    anterior = ahora;
    total += dt;
    reloj += dt;
    avances[fase](dt);
    chispas.avanzar(dt);
    confeti.avanzar(dt);

    const seguir = 1 - Math.exp(-7 * dt);
    puntero.sx += (puntero.x - puntero.sx) * seguir;
    puntero.sy += (puntero.y - puntero.sy) * seguir;
    const flota = fase === 'girando' ? 1 - limitar(reloj / 0.4) : 1; // al girar se endereza
    objeto.rotation.y = flota * (Math.sin(total * 0.9) * 0.2 + puntero.sx * 0.35);
    objeto.rotation.x = flota * (Math.sin(total * 0.7) * 0.06 + puntero.sy * 0.22);
    objeto.rotation.z = flota * Math.sin(total * 0.6) * 0.025;
    objeto.position.y = Math.sin(total * 1.3) * 0.06;
    foco.position.set(todo.position.x + Math.sin(total * 0.8) * 2.6, todo.position.y + 1.6, 3.2);

    renderer.render(escena, camara);
    if (!terminada) cuadro = requestAnimationFrame(dibujar);
  }

  // Un toque (o el botón): abre el sobre, o da vuelta la carta.
  function tocar() {
    if (fase === 'cerrado' || fase === 'rasgando') {
      sigueSolo = true;
      if (fase === 'cerrado') rasgarHasta(0.02);
    } else if (fase === 'dorso' && reloj > 0.25) pasarA('girando');
  }

  // --- Dedo / mouse ---
  function alMover(event) {
    const caja = contenedor.getBoundingClientRect();
    puntero.x = limitar(((event.clientX - caja.left) / caja.width) * 2 - 1, -1, 1);
    puntero.y = limitar(((event.clientY - caja.top) / caja.height) * 2 - 1, -1, 1);
    if (!arrastre || sigueSolo || (fase !== 'cerrado' && fase !== 'rasgando')) return;
    const recorrido = Math.abs(event.clientX - arrastre.x);
    arrastre.movio ||= recorrido > 8;
    if (arrastre.movio) rasgarHasta(arrastre.desde + recorrido / (anchoEnPantalla * 0.85));
  }
  function alBajar(event) {
    arrastre = { x: event.clientX, desde: rasgado, movio: false };
    contenedor.setPointerCapture(event.pointerId);
  }
  function alSoltar(event) {
    if (!arrastre) return;
    const fueToque = !arrastre.movio && event.type === 'pointerup';
    arrastre = null;
    if (fueToque) tocar();
    else if (rasgado > 0.4) sigueSolo = true; // casi la mitad: se termina de abrir solo
  }

  const eventos = { pointermove: alMover, pointerdown: alBajar, pointerup: alSoltar, pointercancel: alSoltar };
  for (const [nombre, fn] of Object.entries(eventos)) contenedor.addEventListener(nombre, fn);
  const observador = new ResizeObserver(() => { medir(); renderer.render(escena, camara); });
  observador.observe(contenedor);
  observador.observe(marco);

  medir();
  deformarTira();
  cuadro = requestAnimationFrame((ahora) => { anterior = ahora; dibujar(ahora); });

  return {
    tocar,
    destruir() {
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      for (const [nombre, fn] of Object.entries(eventos)) contenedor.removeEventListener(nombre, fn);
      escena.traverse((nodo) => {
        nodo.geometry?.dispose();
        nodo.material?.map?.dispose();
        nodo.material?.dispose();
      });
      escena.environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
