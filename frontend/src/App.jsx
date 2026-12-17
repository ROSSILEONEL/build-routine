import { useEffect, useRef, useState } from 'react';
import {
  SIN_SERVIDOR, actualizarEjercicio, iniciarSesion, reemplazarEjercicio, obtenerMiRutina, obtenerUsuarioActual, registrar,
  sesion, terminarSesion,
} from './api.js';
import AdminEjercicios from './components/AdminEjercicios.jsx';
import CambiarEjercicio from './components/CambiarEjercicio.jsx';
import ArmarRutina from './components/ArmarRutina.jsx';
import Constancia from './components/Constancia.jsx';
import { SeccionDesafio } from './components/Desafio.jsx';
import { FichaModal } from './components/FichaEjercicio.jsx';
import TemporizadorDescanso, { prepararSonido } from './components/TemporizadorDescanso.jsx';
import { textoReps } from './armar/armar.js';
import { fechaLocal } from './desafio/desafios.js';
import { parseDescanso } from './utils/descanso.js';
import GruposMusculares from './components/GruposMusculares.jsx';
import Perfil from './components/Perfil.jsx';
import Progreso from './components/Progreso.jsx';
import { formatoKg, resumirSeries } from './utils/fuerza.js';

const goalLabels = {
  strength: 'Ganar fuerza',
  muscle: 'Ganar masa muscular',
  lose: 'Bajar de peso',
  wellness: 'Mejorar mi salud',
};

// Devuelve la rutina con un ejercicio cambiado (sin modificar la original).
function withExercise(rutina, exerciseId, changes) {
  return {
    ...rutina,
    dias: rutina.dias.map((dia) => ({
      ...dia,
      ejercicios: dia.ejercicios.map((ej) => (ej.id === exerciseId ? { ...ej, ...changes } : ej)),
    })),
  };
}

// "4 series · 10 reps · 40 seg descanso", salteando lo que no venga en el catálogo.
function exerciseDetail(ej) {
  return [
    ej.series && `${ej.series} series`,
    ej.repeticiones && textoReps(ej.repeticiones),
    ej.descanso && `${ej.descanso} descanso`,
  ].filter(Boolean).join(' · ');
}

// Campos que el usuario carga en cada serie: cómo se validan y cómo se convierten.
const LOG_FIELDS = {
  pesoKg: {
    parse: (texto) => Number(texto),
    valid: (n) => Number.isFinite(n) && n >= 0 && n <= 1000,
    error: 'El peso tiene que estar entre 0 y 1000 kg.',
  },
  reps: {
    parse: (texto) => Number(texto),
    valid: (n) => Number.isInteger(n) && n >= 1 && n <= 100,
    error: 'Las repeticiones tienen que ser un número entero entre 1 y 100.',
  },
};
const MAX_SERIES = 20;
const DEFAULT_REST_SECONDS = 60;
const draftKey = (exerciseId, index, field) => `${exerciseId}:${index}:${field}`;
const SERIE_VACIA = { pesoKg: null, reps: null };

// Cuántas filas de series mostrar: las del plan, las ya cargadas o las que el usuario sumó con "+ Serie".
const seriesRows = (exercise, requested = 0) => Math.min(
  MAX_SERIES,
  Math.max(exercise.series ?? 1, exercise.seriesHechas?.length ?? 0, requested),
);

// Las series para mandar al servidor: sin las vacías del final.
function trimSeries(series) {
  const copia = [...series];
  while (copia.length && copia.at(-1).pesoKg === null && copia.at(-1).reps === null) copia.pop();
  return copia;
}

// Sin servidor no hay cuentas: se entra con tus datos, sin correo ni contraseña.
const MODO_INICIAL = SIN_SERVIDOR ? 'register' : 'login';

const warmupText = (lista) => lista.map((t) => (t.duracion ? `${t.nombre} (${t.duracion})` : t.nombre)).join(', ');

// Secciones de la barra inferior (celular). Cada ícono es un trazo SVG simple.
const MOBILE_SECTIONS = [
  { id: 'inicio', label: 'Inicio', icon: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z' },
  { id: 'desafio', label: 'Desafío', icon: 'M13 3 5 14h6l-1 7 8-11h-6z' },
  { id: 'mi-rutina', label: 'Mi rutina', icon: 'M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12' },
  { id: 'progreso', label: 'Progreso', icon: 'M4 19h16M6 15l4-4 3 3 5-6' },
  { id: 'grupos', label: 'Grupos', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { id: 'perfil', label: 'Perfil', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0' },
];
// Solo para cuentas admin: el panel del catálogo de ejercicios.
const ADMIN_SECTION = { id: 'admin', label: 'Admin', icon: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4' };
const sectionsFor = (user) => (user?.rol === 'admin' ? [...MOBILE_SECTIONS, ADMIN_SECTION] : MOBILE_SECTIONS);

// La sección que se está viendo: la última cuyo título ya pasó el 40% de alto de la pantalla.
// "inicio" es todo el <main> (siempre visible), así que es el valor por defecto, arriba de todo.
function visibleSection(sections) {
  const corte = window.innerHeight * 0.4;
  let actual = 'inicio';
  for (const { id } of sections.slice(1)) {
    const seccion = document.getElementById(id);
    if (seccion && seccion.getBoundingClientRect().top <= corte) actual = id;
  }
  return actual;
}

function BottomNav({ sections, active, onSelect }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {sections.map((section) => (
        <a
          key={section.id}
          href={`#${section.id}`}
          aria-current={active === section.id}
          onClick={() => onSelect(section.id)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={section.icon} /></svg>
          {section.label}
        </a>
      ))}
    </nav>
  );
}

// registroDesafios: cartas abiertas y cumplidas. onAbrirDesafio(fecha): abre la carta de ese día. Ver Raiz.jsx.
function App({ registroDesafios, onAbrirDesafio }) {
  const [user, setUser] = useState(null);
  // undefined = cargando, null = todavía no eligió, objeto = su rutina
  const [rutina, setRutina] = useState(undefined);
  const [rutinaError, setRutinaError] = useState('');
  const [rutinaIntento, setRutinaIntento] = useState(0);
  const [editingRoutine, setEditingRoutine] = useState(false);
  const [fieldDrafts, setFieldDrafts] = useState({});
  // Series extra que el usuario sumó con "+ Serie" y todavía no cargó: { [ejercicioId]: filas }
  const [requestedRows, setRequestedRows] = useState({});
  // Ejercicio cuya técnica se está mostrando en el pop-up: { codigo, nombre } o null.
  const [technique, setTechnique] = useState(null);
  // Descanso en curso: { id, terminaEn, total, ejercicio, serie, series } o null.
  const [rest, setRest] = useState(null);
  // Id del ejercicio de la rutina que se está por cambiar (pop-up "Cambiar ejercicio") o null.
  const [swappingId, setSwappingId] = useState(null);
  // Al abrir la app, si hay un token guardado lo validamos con el backend antes de mostrar nada.
  const [checkingSession, setCheckingSession] = useState(() => Boolean(sesion.token()));
  const [authMode, setAuthMode] = useState(MODO_INICIAL);
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDayId, setSelectedDayId] = useState('');
  const [notice, setNotice] = useState('');
  const [activeSection, setActiveSection] = useState('inicio');
  const [finishing, setFinishing] = useState(false);
  const [progressVersion, setProgressVersion] = useState(0);
  // Guardados que todavía no respondió el servidor: "Terminar sesión" los espera.
  const pendingSaves = useRef(new Set());

  const dias = rutina?.dias ?? [];
  const selectedDay = dias.find((dia) => dia.id === selectedDayId) || dias[0];
  const allExercises = dias.flatMap((dia) => dia.ejercicios);
  const completedCount = allExercises.filter((ej) => ej.completado).length;

  function enterApp(nextUser) {
    setUser(nextUser);
    setSelectedDayId('');
    setNotice('');
    setAuthError('');
  }

  function handleLogout() {
    sesion.borrar();
    setUser(null);
    setRutina(undefined);
    setEditingRoutine(false);
    setFieldDrafts({});
    setRequestedRows({});
    setRest(null);
    setAuthMode(MODO_INICIAL);
    setAuthError('');
    setNotice('');
  }

  // Si el backend dice 401 en cualquier momento, la sesión venció: volvemos al login.
  function handleApiError(error, message) {
    if (error.status === 401) {
      handleLogout();
      setAuthError('Tu sesión venció. Volvé a iniciar sesión.');
      return;
    }
    setNotice(`${message}: ${error.message}`);
  }

  useEffect(() => {
    if (!sesion.token()) return undefined;
    const control = new AbortController();
    obtenerUsuarioActual(control.signal)
      .then(({ usuario }) => enterApp(usuario))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        // 401 = token vencido o inválido: lo borramos. Si el backend está caído, lo conservamos.
        if (error.status === 401) sesion.borrar();
        else setAuthError(error.message);
      })
      .finally(() => {
        if (!control.signal.aborted) setCheckingSession(false);
      });
    return () => control.abort();
  }, []);

  // La barra inferior sigue el scroll (antes solo cambiaba al tocarla, y al entrar por #mi-rutina marcaba Inicio).
  // Medir son 4 getBoundingClientRect: barato, así que se mide en cada scroll; si la sección no cambia,
  // React no vuelve a renderizar.
  useEffect(() => {
    if (!user) return undefined;
    const sections = sectionsFor(user);
    const medir = () => setActiveSection(visibleSection(sections));
    medir();
    window.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    return () => {
      window.removeEventListener('scroll', medir);
      window.removeEventListener('resize', medir);
    };
    // Se vuelve a medir cuando aparece la rutina (y con ella Progreso), que cambia dónde cae cada sección.
  }, [user, user?.rol, rutina !== undefined]);

  // Cada vez que entra un usuario (o se pide reintentar), traemos su rutina.
  useEffect(() => {
    if (!user) return undefined;
    const control = new AbortController();
    setRutina(undefined);
    setRutinaError('');
    obtenerMiRutina(control.signal)
      .then(({ rutina: suya }) => setRutina(suya))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) handleApiError(error);
        else setRutinaError(error.message);
      });
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, rutinaIntento]);

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthError('');
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');

    try {
      const { token, usuario } = authMode === 'register'
        ? await registrar({
          name: String(formData.get('name')).trim(),
          ...(SIN_SERVIDOR ? {} : { email, password }),
          age: Number(formData.get('age')),
          weight: Number(formData.get('weight')),
          goal: String(formData.get('goal')),
        })
        : await iniciarSesion(email, password);
      sesion.guardar(token);
      enterApp(usuario);
    } catch (error) {
      setAuthError(error.message || 'No se pudo completar el acceso.');
    } finally {
      setIsSubmitting(false);
    }
  }

  // Actualización optimista: cambiamos la pantalla al toque y, si el servidor falla, volvemos atrás.
  function updateExercise(exercise, changes) {
    const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, exercise[key]]));
    setRutina((actual) => withExercise(actual, exercise.id, changes));
    setNotice('');
    const save = actualizarEjercicio(exercise.id, changes).catch((error) => {
      setRutina((actual) => actual && withExercise(actual, exercise.id, previous));
      handleApiError(error, 'No se guardó el cambio');
    });
    pendingSaves.current.add(save);
    save.finally(() => pendingSaves.current.delete(save));
  }

  async function handleFinish(day) {
    setFinishing(true);
    setNotice('');
    try {
      // Si recién escribiste un peso, el campo pierde el foco al tocar el botón y dispara el guardado:
      // lo esperamos para que la sesión salga con ese peso.
      await Promise.allSettled([...pendingSaves.current]);
      const { sesion: terminada, rutina: actualizada } = await terminarSesion(day.id);
      setRutina(actualizada);
      setFieldDrafts({});
      setRequestedRows({});
      setRest(null);
      setProgressVersion((v) => v + 1);
      setNotice(`¡Sesión guardada! ${terminada.completados}/${terminada.total} ejercicios. Los checks quedaron listos para la próxima; tus series quedan como referencia.`);
    } catch (error) {
      handleApiError(error, 'No se pudo terminar la sesión');
    } finally {
      setFinishing(false);
    }
  }

  // Peso y reps de cada serie se guardan al salir del campo (o con Enter), no en cada tecla.
  // Se manda la lista completa de series del ejercicio.
  function commitField(exercise, index, field) {
    const key = draftKey(exercise.id, index, field);
    const draft = fieldDrafts[key];
    setFieldDrafts(({ [key]: _descartado, ...resto }) => resto);
    if (draft === undefined) return;
    const { parse, valid, error } = LOG_FIELDS[field];
    const value = draft.trim() === '' ? null : parse(draft);
    if (value !== null && !valid(value)) {
      setNotice(error);
      return;
    }

    const filas = seriesRows(exercise, requestedRows[exercise.id]);
    const series = Array.from({ length: filas }, (_, i) => ({ ...SERIE_VACIA, ...exercise.seriesHechas?.[i] }));
    if (series[index][field] === value) return;
    // Cargar las reps de una serie que todavía no tenía = la serie se terminó: arranca el descanso.
    // Corregir reps ya cargadas no lo reinicia.
    const serieTerminada = field === 'reps' && value !== null && series[index].reps === null;
    series[index] = { ...series[index], [field]: value };
    // La próxima serie suele arrancar con el último peso usado: lo copiamos a las series siguientes
    // que todavía no se hicieron (sin reps). Así en una pirámide cada cambio de peso se arrastra hacia abajo.
    // Las reps no se copian, así una serie no suma volumen hasta que cargás sus reps.
    if (field === 'pesoKg' && value !== null) {
      for (let i = index + 1; i < series.length; i += 1) {
        if (series[i].reps === null) series[i] = { ...series[i], pesoKg: value };
      }
    }
    updateExercise(exercise, { seriesHechas: trimSeries(series) });
    // Sin descanso en el plan (cardio, planchas) no arranca solo; se puede iniciar con el botón.
    if (serieTerminada && parseDescanso(exercise.descanso)) startRest(exercise, index + 1, filas);
  }

  // Arranca (o reinicia) el temporizador con el descanso del ejercicio; 60 s si el plan no dice cuánto.
  function startRest(exercise, serie, series) {
    prepararSonido();
    const total = parseDescanso(exercise.descanso) ?? DEFAULT_REST_SECONDS;
    setRest({
      id: `${exercise.id}:${serie}:${Date.now()}`,
      terminaEn: Date.now() + total * 1000,
      total,
      ejercicio: exercise.nombre,
      serie,
      series,
    });
  }

  // ±15 s al descanso en curso, sin bajar de 5 s para no terminarlo de golpe.
  function adjustRest(segundos) {
    setRest((actual) => {
      if (!actual) return actual;
      const terminaEn = Math.max(Date.now() + 5000, actual.terminaEn + segundos * 1000);
      const restante = (terminaEn - Date.now()) / 1000;
      return { ...actual, terminaEn, total: Math.max(actual.total, Math.ceil(restante)) };
    });
  }

  // Cambia el ejercicio por otro del catálogo. No es optimista: esperamos al servidor (que borra las series
  // cargadas) y recién ahí actualizamos. Si falla, el error lo muestra el pop-up, que queda abierto.
  async function swapExercise(exercise, codigo) {
    try {
      const { ejercicio } = await reemplazarEjercicio(exercise.id, codigo);
      setRutina((actual) => actual && withExercise(actual, exercise.id, ejercicio));
      setFieldDrafts((drafts) => Object.fromEntries(
        Object.entries(drafts).filter(([key]) => !key.startsWith(`${exercise.id}:`)),
      ));
      setRequestedRows(({ [exercise.id]: _descartado, ...resto }) => resto);
      setSwappingId(null);
      setNotice(`Cambiaste ${exercise.nombre} por ${ejercicio.nombre}.`);
    } catch (error) {
      if (error.status === 401) {
        setSwappingId(null);
        handleApiError(error);
        return;
      }
      throw error;
    }
  }

  // Cuántas series del ejercicio ya tienen reps: el botón de descanso manual arranca "después de esa".
  const doneSeries = (exercise) => (exercise.seriesHechas ?? []).filter((s) => s.reps !== null).length;

  // Valor que muestra un campo: lo que estás escribiendo, o lo guardado.
  const fieldValue = (exercise, index, field) => (
    fieldDrafts[draftKey(exercise.id, index, field)] ?? exercise.seriesHechas?.[index]?.[field] ?? ''
  );
  const setDraft = (exercise, index, field, value) => setFieldDrafts((d) => ({ ...d, [draftKey(exercise.id, index, field)]: value }));
  const addSeriesRow = (exercise) => setRequestedRows((filas) => ({
    ...filas,
    [exercise.id]: Math.min(MAX_SERIES, seriesRows(exercise, filas[exercise.id]) + 1),
  }));

  function handleRoutineSaved(nueva) {
    setRutina(nueva);
    setEditingRoutine(false);
    // El armado es más largo que la rutina: se vuelve al comienzo de la sección.
    document.getElementById('mi-rutina')?.scrollIntoView();
    setSelectedDayId('');
    setFieldDrafts({});
    setRequestedRows({});
    setRest(null);
  }

  if (checkingSession) {
    return (
      <main className="auth-page">
        <p className="privacy-note" role="status">Cargando tu cuenta…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="auth-page">
        <section className="auth-panel" aria-labelledby="auth-title">
          <a className="brand brand-auth" href="#inicio" aria-label="Build Routine, inicio">
            <span className="brand-mark" aria-hidden="true">B</span>
            <span>build<span className="brand-accent">routine</span></span>
          </a>
          <div className="auth-copy">
            <p className="eyebrow">TU ENTRENAMIENTO, A TU RITMO</p>
            <h1 id="auth-title">{authMode === 'register' ? 'Empezá por vos.' : 'Qué bueno verte.'}</h1>
            <p>Guardá tus rutinas, registrá tus cargas y celebrá cada avance.</p>
          </div>
          {!SIN_SERVIDOR && (
            <div className="auth-tabs" role="tablist" aria-label="Acceso a la cuenta">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                className={authMode === 'login' ? 'active' : ''}
                onClick={() => { setAuthMode('login'); setAuthError(''); }}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'register'}
                className={authMode === 'register' ? 'active' : ''}
                onClick={() => { setAuthMode('register'); setAuthError(''); }}
              >
                Crear cuenta
              </button>
            </div>
          )}
          <form className="auth-form" onSubmit={handleAuthSubmit}>
            {authMode === 'register' && (
              <>
                <label>
                  Nombre
                  <input name="name" type="text" autoComplete="name" placeholder="¿Cómo te llamás?" required maxLength="60" />
                </label>
                <div className="form-row">
                  <label>
                    Edad
                    <input name="age" type="number" min="13" max="100" placeholder="Ej. 28" required />
                  </label>
                  <label>
                    Peso actual (kg)
                    <input name="weight" type="number" min="20" max="500" step="0.1" placeholder="Ej. 68" required />
                  </label>
                </div>
                <label>
                  ¿Cuál es tu objetivo?
                  <select name="goal" defaultValue="muscle" required>
                    {Object.entries(goalLabels).map(([value, label]) => (
                      <option value={value} key={value}>{label}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {!SIN_SERVIDOR && (
              <>
                <label>
                  Correo electrónico
                  <input name="email" type="email" autoComplete="email" placeholder="vos@correo.com" required />
                </label>
                <label>
                  Contraseña
                  <input
                    name="password"
                    type="password"
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    placeholder={authMode === 'register' ? 'Mínimo 8 caracteres' : 'Tu contraseña'}
                    minLength="8"
                    required
                  />
                </label>
              </>
            )}
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <button className="primary-button auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Un momento…' : SIN_SERVIDOR ? 'Entrar' : authMode === 'register' ? 'Crear mi cuenta' : 'Entrar a mi cuenta'}
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <p className="privacy-note">
            {SIN_SERVIDOR
              ? 'Tus datos quedan guardados solo en este navegador. No hace falta crear una cuenta.'
              : 'Tu cuenta y tu rutina se guardan en el servidor: entrá desde cualquier dispositivo.'}
          </p>
          <button type="button" className="ghost-button auth-desafio" onClick={() => onAbrirDesafio(fechaLocal())} aria-haspopup="dialog">
            Solo quiero el desafío de hoy
          </button>
        </section>
        <aside className="auth-art">
          <div className="art-glow" />
          <img src={`${import.meta.env.BASE_URL}images/woman-training.jpg`} alt="" />
          <div className="art-caption">
            <span className="art-label">UN DÍA A LA VEZ</span>
            <p>La constancia<br />se construye.</p>
          </div>
          <span className="art-index">01 — 04</span>
        </aside>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Build Routine, inicio">
          <span className="brand-mark" aria-hidden="true">B</span>
          <span>build<span className="brand-accent">routine</span></span>
        </a>
        <nav className="navbar" aria-label="Navegación principal">
          <a href="#inicio">Inicio</a>
          <a href="#desafio">Desafío</a>
          <a href="#mi-rutina">Mi rutina</a>
          <a href="#progreso">Progreso</a>
          <a href="#grupos">Grupos</a>
          <a href="#perfil">Perfil</a>
          {user.rol === 'admin' && <a href="#admin">Admin</a>}
        </nav>
        <div className="user-menu">
          <span className="user-avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
          <a className="user-name" href="#perfil">{user.name}</a>
          {!SIN_SERVIDOR && <button className="logout-button" type="button" onClick={handleLogout}>Salir</button>}
        </div>
      </header>
      <BottomNav sections={sectionsFor(user)} active={activeSection} onSelect={setActiveSection} />

      <main className="dashboard" id="inicio">
        <section className="welcome-section">
          <div className="welcome-copy">
            <p className="eyebrow">TU ESPACIO DE ENTRENAMIENTO</p>
            <h1>Hola, {user.name.split(' ')[0]} <span aria-hidden="true">✦</span></h1>
            <p>Un paso más cerca de tu objetivo. ¿Qué vas a entrenar hoy?</p>
          </div>
          <div className="goal-card">
            <span className="goal-icon" aria-hidden="true">◎</span>
            <div><span className="goal-label">MI OBJETIVO</span><strong>{goalLabels[user.goal]}</strong></div>
          </div>
        </section>

        {notice && <p className="storage-notice" role="status">{notice}</p>}

        <Constancia
          version={progressVersion}
          desafiosHechos={registroDesafios.hechas}
          onError={(error) => error.status === 401 && handleApiError(error)}
        />

        <SeccionDesafio registro={registroDesafios} onAbrir={onAbrirDesafio} />

        <section className="summary-grid" aria-label="Resumen de hoy">
          <article className="summary-card">
            <span className="summary-icon" aria-hidden="true">✓</span>
            <div><strong>{completedCount}<span>/{allExercises.length}</span></strong><p>Ejercicios marcados</p></div>
          </article>
          <article className="summary-card">
            <span className="summary-icon" aria-hidden="true">◷</span>
            <div><strong>{dias.length}</strong><p>Días en tu plan</p></div>
          </article>
          <article className="summary-card">
            <span className="summary-icon" aria-hidden="true">↗</span>
            <div><strong>{user.weight}<span> kg</span></strong><p>Peso corporal</p></div>
          </article>
        </section>

        <section className="routine-section" id="mi-rutina">
          <div className="section-heading">
            <div>
              <p className="eyebrow">DISEÑADO PARA VOS</p>
              <h2>Tu plan de entrenamiento</h2>
            </div>
            {rutina && !editingRoutine && (
              <button className="ghost-button" type="button" onClick={() => setEditingRoutine(true)}>Editar rutina</button>
            )}
          </div>

          {rutina === undefined && (
            rutinaError ? (
              <div className="storage-notice" role="alert">
                {rutinaError}{' '}
                <button className="ghost-button" type="button" onClick={() => setRutinaIntento((n) => n + 1)}>Reintentar</button>
              </div>
            ) : <p className="privacy-note" role="status">Cargando tu rutina…</p>
          )}

          {(rutina === null || editingRoutine) && (
            <ArmarRutina
              rutina={rutina}
              goal={user.goal}
              onGuardada={handleRoutineSaved}
              onCancelar={rutina ? () => setEditingRoutine(false) : undefined}
            />
          )}

          {rutina && !editingRoutine && (
            <div className="routine-layout">
              <aside className="routine-list" aria-label="Tus días de entrenamiento">
                {dias.map((dia, index) => {
                  const finished = dia.ejercicios.filter((ej) => ej.completado).length;
                  return (
                    <button
                      className={`routine-option${selectedDay?.id === dia.id ? ' selected' : ''}`}
                      type="button"
                      key={dia.id}
                      onClick={() => setSelectedDayId(dia.id)}
                      aria-pressed={selectedDay?.id === dia.id}
                    >
                      <span className="routine-number">0{index + 1}</span>
                      <span className="routine-option-copy">
                        <strong>{dia.nombre}</strong>
                        <small>{finished}/{dia.ejercicios.length} ejercicios</small>
                      </span>
                      <span className="routine-arrow" aria-hidden="true">→</span>
                    </button>
                  );
                })}
                <div className="coach-note">
                  <span aria-hidden="true">✦</span>
                  <p>Escuchá a tu cuerpo. La técnica siempre va primero.</p>
                </div>
              </aside>
              {selectedDay && (
                <div className="workout-panel">
                  <div className="workout-heading">
                    <div>
                      <span className="workout-kicker">TU SESIÓN</span>
                      <h3>{selectedDay.nombre}</h3>
                      {selectedDay.calentamiento.length > 0 && <p>Calentamiento: {warmupText(selectedDay.calentamiento)}</p>}
                    </div>
                    <span className="exercise-count">{selectedDay.ejercicios.length} ejercicios</span>
                  </div>
                  <div className="exercise-list">
                    {selectedDay.ejercicios.map((exercise, index) => {
                      const resumen = resumirSeries(exercise.seriesHechas);
                      const filas = seriesRows(exercise, requestedRows[exercise.id]);
                      return (
                        <article className={`exercise-card${exercise.completado ? ' completed' : ''}`} key={exercise.id}>
                          <label className="exercise-check">
                            <input
                              type="checkbox"
                              checked={exercise.completado}
                              onChange={(event) => updateExercise(exercise, { completado: event.target.checked })}
                              aria-label={`Hecho: ${exercise.nombre}`}
                            />
                            <span className="checkmark" aria-hidden="true">✓</span>
                          </label>
                          <span className="exercise-icon exercise-order" aria-hidden="true">{index + 1}</span>
                          <div className="exercise-main">
                            <span className="exercise-index">EJERCICIO {String(index + 1).padStart(2, '0')}</span>
                            <h4>{exercise.nombre}</h4>
                            <p>{exerciseDetail(exercise)}</p>
                            {exercise.reemplazaA && (
                              <p className="exercise-swapped">En lugar de {exercise.reemplazaA.nombre}</p>
                            )}
                            {(resumen?.rmEstimado || resumen?.volumenKg) && (
                              <p className="exercise-rm">
                                {[
                                  resumen.rmEstimado && `1RM est. ${formatoKg(resumen.rmEstimado)}`,
                                  resumen.volumenKg && `Vol. ${formatoKg(resumen.volumenKg)}`,
                                ].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                          <div className="exercise-actions">
                            {exercise.ejercicioId && (
                              <button
                                className="technique-button"
                                type="button"
                                onClick={() => setTechnique({ codigo: exercise.ejercicioId, nombre: exercise.nombre })}
                                aria-label={`Cómo se hace ${exercise.nombre}`}
                                aria-haspopup="dialog"
                              >
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" /></svg>
                                <span className="label-long">Cómo se hace</span>
                                <span className="label-short">Técnica</span>
                              </button>
                            )}
                            <button
                              className="technique-button"
                              type="button"
                              onClick={() => startRest(exercise, Math.max(1, doneSeries(exercise)), filas)}
                              aria-label={`Iniciar descanso de ${exercise.nombre}`}
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12 7v5l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM10 2h4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                              </svg>
                              Descanso
                            </button>
                            <button
                              className="technique-button"
                              type="button"
                              onClick={() => setSwappingId(exercise.id)}
                              aria-label={`Cambiar ${exercise.nombre} por otro ejercicio`}
                              aria-haspopup="dialog"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              Cambiar
                            </button>
                          </div>
                          <div className="series-log" role="group" aria-label={`Series de ${exercise.nombre}`}>
                            <div className="series-head" aria-hidden="true">
                              <span>SERIE</span><span>PESO</span><span /><span>REPS</span>
                            </div>
                            {Array.from({ length: filas }, (_, serie) => (
                              <div className="series-row" key={serie}>
                                <span className="series-number" aria-hidden="true">{serie + 1}</span>
                                {[
                                  { field: 'pesoKg', unit: 'kg', step: '0.5', min: '0', max: '1000', aria: 'Peso', mode: 'decimal' },
                                  { field: 'reps', unit: 'rep', step: '1', min: '1', max: '100', aria: 'Reps', mode: 'numeric' },
                                ].map(({ field, unit, step, min, max, aria, mode }, i) => (
                                  <span className="series-cell" key={field}>
                                    {i === 1 && <span className="series-times" aria-hidden="true">×</span>}
                                    <span className="weight-field">
                                      <input
                                        type="number"
                                        inputMode={mode}
                                        min={min}
                                        max={max}
                                        step={step}
                                        value={fieldValue(exercise, serie, field)}
                                        onChange={(event) => setDraft(exercise, serie, field, event.target.value)}
                                        onBlur={() => commitField(exercise, serie, field)}
                                        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                                        aria-label={`${aria} de la serie ${serie + 1} en ${exercise.nombre}`}
                                        placeholder="—"
                                      />
                                      <span>{unit}</span>
                                    </span>
                                  </span>
                                ))}
                              </div>
                            ))}
                            {filas < MAX_SERIES && (
                              <button
                                className="series-add"
                                type="button"
                                onClick={() => addSeriesRow(exercise)}
                                aria-label={`Sumar una serie a ${exercise.nombre}`}
                              >
                                + Serie
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  <div className="finish-row">
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => handleFinish(selectedDay)}
                      disabled={finishing || !selectedDay.ejercicios.some((ej) => ej.completado)}
                    >
                      {finishing ? 'Guardando…' : 'Terminar sesión'}
                      <span aria-hidden="true">✓</span>
                    </button>
                    <small>Guarda lo que hiciste hoy en tu historial.</small>
                  </div>
                  {selectedDay.enfriamiento.length > 0 && (
                    <p className="workout-tip"><span aria-hidden="true">❄</span> Para cerrar: {warmupText(selectedDay.enfriamiento)}</p>
                  )}
                  <p className="workout-tip"><span aria-hidden="true">ⓘ</span> Anotá peso y reps de cada serie (el peso se copia a las series siguientes que todavía no hiciste) y marcá el ejercicio como hecho. Con eso calculamos tu volumen y tu 1RM. Al final, apretá Terminar sesión.</p>
                </div>
              )}
            </div>
          )}
        </section>
        <TemporizadorDescanso descanso={rest} onAjustar={adjustRest} onCerrar={() => setRest(null)} />
        {swappingId && allExercises.some((ej) => ej.id === swappingId) && (
          <CambiarEjercicio
            key={swappingId}
            ejercicio={allExercises.find((ej) => ej.id === swappingId)}
            onElegir={(codigo) => swapExercise(allExercises.find((ej) => ej.id === swappingId), codigo)}
            onClose={() => setSwappingId(null)}
          />
        )}
        {technique && (
          <FichaModal
            key={technique.codigo}
            codigo={technique.codigo}
            nombre={technique.nombre}
            onClose={() => setTechnique(null)}
          />
        )}
        {rutina !== undefined && <Progreso version={progressVersion} onError={(error) => error.status === 401 && handleApiError(error)} />}
        <GruposMusculares />
        <Perfil
          usuario={user}
          goalLabels={goalLabels}
          onActualizado={setUser}
          onError={(error) => error.status === 401 && handleApiError(error)}
        />
        {user.rol === 'admin' && <AdminEjercicios onError={(error) => error.status === 401 && handleApiError(error)} />}
        <footer className="dashboard-footer">BUILD ROUTINE <span>·</span> PROGRESÁ A TU MANERA</footer>
      </main>
    </div>
  );
}

export default App;
