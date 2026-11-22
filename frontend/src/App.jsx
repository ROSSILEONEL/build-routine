import { useEffect, useRef, useState } from 'react';
import {
  actualizarEjercicio, iniciarSesion, obtenerMiRutina, obtenerUsuarioActual, registrar, sesion, terminarSesion,
} from './api.js';
import ElegirRutina from './components/ElegirRutina.jsx';
import GruposMusculares from './components/GruposMusculares.jsx';
import Perfil from './components/Perfil.jsx';
import Progreso from './components/Progreso.jsx';
import { epley, formatoKg } from './utils/fuerza.js';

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
    ej.repeticiones && `${ej.repeticiones} reps`,
    ej.descanso && `${ej.descanso} descanso`,
  ].filter(Boolean).join(' · ');
}

// Campos que el usuario carga en cada ejercicio: cómo se validan y cómo se convierten.
const LOG_FIELDS = {
  pesoKg: {
    parse: (texto) => Number(texto),
    valid: (n) => Number.isFinite(n) && n >= 0 && n <= 1000,
    error: 'El peso tiene que estar entre 0 y 1000 kg.',
  },
  repsHechas: {
    parse: (texto) => Number(texto),
    valid: (n) => Number.isInteger(n) && n >= 1 && n <= 100,
    error: 'Las repeticiones tienen que ser un número entero entre 1 y 100.',
  },
};
const draftKey = (exerciseId, field) => `${exerciseId}:${field}`;

const warmupText = (lista) => lista.map((t) => (t.duracion ? `${t.nombre} (${t.duracion})` : t.nombre)).join(', ');

// Secciones de la barra inferior (celular). Cada ícono es un trazo SVG simple.
const MOBILE_SECTIONS = [
  { id: 'inicio', label: 'Inicio', icon: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z' },
  { id: 'mi-rutina', label: 'Mi rutina', icon: 'M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12' },
  { id: 'progreso', label: 'Progreso', icon: 'M4 19h16M6 15l4-4 3 3 5-6' },
  { id: 'grupos', label: 'Grupos', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { id: 'perfil', label: 'Perfil', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0' },
];

function BottomNav({ active, onSelect }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {MOBILE_SECTIONS.map((section) => (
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

function App() {
  const [user, setUser] = useState(null);
  // undefined = cargando, null = todavía no eligió, objeto = su rutina
  const [rutina, setRutina] = useState(undefined);
  const [rutinaError, setRutinaError] = useState('');
  const [rutinaIntento, setRutinaIntento] = useState(0);
  const [editingRoutine, setEditingRoutine] = useState(false);
  const [fieldDrafts, setFieldDrafts] = useState({});
  // Al abrir la app, si hay un token guardado lo validamos con el backend antes de mostrar nada.
  const [checkingSession, setCheckingSession] = useState(() => Boolean(sesion.token()));
  const [authMode, setAuthMode] = useState('login');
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
    setAuthMode('login');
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
    const email = String(formData.get('email')).trim();
    const password = String(formData.get('password'));

    try {
      const { token, usuario } = authMode === 'register'
        ? await registrar({
          name: String(formData.get('name')).trim(),
          email,
          password,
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
      setProgressVersion((v) => v + 1);
      setNotice(`¡Sesión guardada! ${terminada.completados}/${terminada.total} ejercicios. Los checks quedaron listos para la próxima; el peso queda como referencia.`);
    } catch (error) {
      handleApiError(error, 'No se pudo terminar la sesión');
    } finally {
      setFinishing(false);
    }
  }

  // Peso y reps se guardan al salir del campo (o con Enter), no en cada tecla.
  function commitField(exercise, field) {
    const key = draftKey(exercise.id, field);
    const draft = fieldDrafts[key];
    setFieldDrafts(({ [key]: _descartado, ...resto }) => resto);
    if (draft === undefined) return;
    const { parse, valid, error } = LOG_FIELDS[field];
    const value = draft.trim() === '' ? null : parse(draft);
    if (value !== null && !valid(value)) {
      setNotice(error);
      return;
    }
    if (value !== exercise[field]) updateExercise(exercise, { [field]: value });
  }

  // Valor que muestra un campo: lo que estás escribiendo, o lo guardado.
  const fieldValue = (exercise, field) => fieldDrafts[draftKey(exercise.id, field)] ?? exercise[field] ?? '';
  const setDraft = (exercise, field, value) => setFieldDrafts((d) => ({ ...d, [draftKey(exercise.id, field)]: value }));

  function handleRoutineSaved(nueva) {
    setRutina(nueva);
    setEditingRoutine(false);
    setSelectedDayId('');
    setFieldDrafts({});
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
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <button className="primary-button auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Un momento…' : authMode === 'register' ? 'Crear mi cuenta' : 'Entrar a mi cuenta'}
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <p className="privacy-note">
            Tu cuenta y tu rutina se guardan en el servidor: entrá desde cualquier dispositivo.
          </p>
        </section>
        <aside className="auth-art">
          <div className="art-glow" />
          <img src="/images/woman-training.jpg" alt="" />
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
          <a href="#mi-rutina">Mi rutina</a>
          <a href="#progreso">Progreso</a>
          <a href="#grupos">Grupos</a>
          <a href="#perfil">Perfil</a>
        </nav>
        <div className="user-menu">
          <span className="user-avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
          <a className="user-name" href="#perfil">{user.name}</a>
          <button className="logout-button" type="button" onClick={handleLogout}>Salir</button>
        </div>
      </header>
      <BottomNav active={activeSection} onSelect={setActiveSection} />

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
              <button className="ghost-button" type="button" onClick={() => setEditingRoutine(true)}>Cambiar rutina</button>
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
            <ElegirRutina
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
                    {selectedDay.ejercicios.map((exercise, index) => (
                      <article className={`exercise-card${exercise.completado ? ' completed' : ''}`} key={exercise.id}>
                        <label className="exercise-check" aria-label={`${exercise.completado ? 'Marcar pendiente' : 'Marcar completado'}: ${exercise.nombre}`}>
                          <input
                            type="checkbox"
                            checked={exercise.completado}
                            onChange={(event) => updateExercise(exercise, { completado: event.target.checked })}
                          />
                          <span className="checkmark" aria-hidden="true">✓</span>
                        </label>
                        <span className="exercise-icon exercise-order" aria-hidden="true">{index + 1}</span>
                        <div className="exercise-main">
                          <span className="exercise-index">EJERCICIO {String(index + 1).padStart(2, '0')}</span>
                          <h4>{exercise.nombre}</h4>
                          <p>{exerciseDetail(exercise)}</p>
                          {epley(exercise.pesoKg, exercise.repsHechas) !== null && (
                            <p className="exercise-rm">1RM estimado: {formatoKg(epley(exercise.pesoKg, exercise.repsHechas))}</p>
                          )}
                        </div>
                        <div className="exercise-log">
                          {[
                            { field: 'pesoKg', label: 'PESO', unit: 'kg', step: '0.5', max: '1000', aria: 'Peso usado en', mode: 'decimal' },
                            { field: 'repsHechas', label: 'REPS', unit: 'rep', step: '1', max: '100', aria: 'Repeticiones hechas por serie en', mode: 'numeric' },
                          ].map(({ field, label, unit, step, max, aria, mode }) => (
                            <label className="weight-input" key={field}>
                              <span>{label}</span>
                              <span className="weight-field">
                                <input
                                  type="number"
                                  inputMode={mode}
                                  min={field === 'repsHechas' ? '1' : '0'}
                                  max={max}
                                  step={step}
                                  value={fieldValue(exercise, field)}
                                  onChange={(event) => setDraft(exercise, field, event.target.value)}
                                  onBlur={() => commitField(exercise, field)}
                                  onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                                  aria-label={`${aria} ${exercise.nombre}`}
                                  placeholder="—"
                                />
                                <span>{unit}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      </article>
                    ))}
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
                  <p className="workout-tip"><span aria-hidden="true">ⓘ</span> Marcá cada ejercicio y anotá el peso y las reps por serie. Con eso calculamos tu volumen y tu 1RM. Al final, apretá Terminar sesión.</p>
                </div>
              )}
            </div>
          )}
        </section>
        {rutina !== undefined && <Progreso version={progressVersion} onError={(error) => error.status === 401 && handleApiError(error)} />}
        <GruposMusculares />
        <Perfil
          usuario={user}
          goalLabels={goalLabels}
          onActualizado={setUser}
          onError={(error) => error.status === 401 && handleApiError(error)}
        />
        <footer className="dashboard-footer">BUILD ROUTINE <span>·</span> PROGRESÁ A TU MANERA</footer>
      </main>
    </div>
  );
}

export default App;
