import { useState } from 'react';
import { SIN_SERVIDOR, actualizarPerfil, cambiarPassword } from '../api.js';
import { MAX_REPS_1RM, ZONAS_CARGA, aDiscos, brzycki, epley, formatoKg } from '../utils/fuerza.js';

const CAMPOS = ['name', 'age', 'weight', 'goal'];
const aFormulario = (usuario) => Object.fromEntries(CAMPOS.map((campo) => [campo, String(usuario[campo])]));

// Formulario del perfil: solo manda al servidor los campos que cambiaste.
function FormularioPerfil({ usuario, goalLabels, onActualizado, onError }) {
  const [valores, setValores] = useState(() => aFormulario(usuario));
  const [estado, setEstado] = useState({ tipo: 'idle' });

  const original = aFormulario(usuario);
  const cambiados = CAMPOS.filter((campo) => valores[campo].trim() !== original[campo]);

  const cambiar = (campo) => (event) => {
    setValores((actual) => ({ ...actual, [campo]: event.target.value }));
    setEstado({ tipo: 'idle' });
  };

  async function guardar(event) {
    event.preventDefault();
    const cambios = Object.fromEntries(cambiados.map((campo) => {
      const valor = valores[campo].trim();
      return [campo, campo === 'age' || campo === 'weight' ? Number(valor) : valor];
    }));
    setEstado({ tipo: 'guardando' });
    try {
      const { usuario: actualizado } = await actualizarPerfil(cambios);
      onActualizado(actualizado);
      setValores(aFormulario(actualizado));
      setEstado({ tipo: 'ok' });
    } catch (error) {
      setEstado({ tipo: 'error', mensaje: error.message });
      onError?.(error);
    }
  }

  return (
    <form className="auth-form profile-form" onSubmit={guardar}>
      <span className="workout-kicker">TUS DATOS</span>
      <label>
        Nombre
        <input type="text" value={valores.name} onChange={cambiar('name')} required maxLength="60" autoComplete="name" />
      </label>
      <div className="form-row">
        <label>
          Edad
          <input type="number" value={valores.age} onChange={cambiar('age')} min="13" max="100" required />
        </label>
        <label>
          Peso corporal (kg)
          <input type="number" value={valores.weight} onChange={cambiar('weight')} min="20" max="500" step="0.1" required />
        </label>
      </div>
      <label>
        Objetivo
        <select value={valores.goal} onChange={cambiar('goal')}>
          {Object.entries(goalLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <label>
        Correo electrónico
        <input type="email" value={usuario.email} disabled />
      </label>
      {estado.tipo === 'error' && <p className="form-error" role="alert">{estado.mensaje}</p>}
      {estado.tipo === 'ok' && <p className="form-success" role="status">Perfil actualizado ✓</p>}
      <button className="primary-button" type="submit" disabled={cambiados.length === 0 || estado.tipo === 'guardando'}>
        {estado.tipo === 'guardando' ? 'Guardando…' : 'Guardar cambios'}
        <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}

// Cambiar la contraseña: pide la actual y la nueva dos veces (para no quedar afuera por un error de tipeo).
function FormularioPassword({ onError }) {
  const [valores, setValores] = useState({ actual: '', nueva: '', repetida: '' });
  const [estado, setEstado] = useState({ tipo: 'idle' });

  const cambiar = (campo) => (event) => {
    setValores((actual) => ({ ...actual, [campo]: event.target.value }));
    setEstado({ tipo: 'idle' });
  };

  const noCoinciden = valores.repetida !== '' && valores.nueva !== valores.repetida;
  const completo = valores.actual && valores.nueva.length >= 8 && valores.nueva === valores.repetida;

  async function guardar(event) {
    event.preventDefault();
    setEstado({ tipo: 'guardando' });
    try {
      await cambiarPassword(valores.actual, valores.nueva);
      setValores({ actual: '', nueva: '', repetida: '' });
      setEstado({ tipo: 'ok' });
    } catch (error) {
      setEstado({ tipo: 'error', mensaje: error.message });
      onError?.(error);
    }
  }

  return (
    <form className="auth-form profile-form" onSubmit={guardar}>
      <span className="workout-kicker">CONTRASEÑA</span>
      <label>
        Contraseña actual
        <input type="password" value={valores.actual} onChange={cambiar('actual')} required autoComplete="current-password" />
      </label>
      <div className="form-row">
        <label>
          Nueva
          <input
            type="password"
            value={valores.nueva}
            onChange={cambiar('nueva')}
            required
            minLength="8"
            maxLength="72"
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
          />
        </label>
        <label>
          Repetila
          <input
            type="password"
            value={valores.repetida}
            onChange={cambiar('repetida')}
            required
            autoComplete="new-password"
            aria-invalid={noCoinciden}
            aria-describedby={noCoinciden ? 'password-no-coincide' : undefined}
          />
        </label>
      </div>
      {noCoinciden && <p className="form-error" id="password-no-coincide">Las dos contraseñas nuevas no coinciden.</p>}
      {estado.tipo === 'error' && <p className="form-error" role="alert">{estado.mensaje}</p>}
      {estado.tipo === 'ok' && <p className="form-success" role="status">Contraseña cambiada ✓</p>}
      <button className="primary-button" type="submit" disabled={!completo || estado.tipo === 'guardando'}>
        {estado.tipo === 'guardando' ? 'Cambiando…' : 'Cambiar contraseña'}
        <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}

// Calculadora de 1RM: con un peso y las reps que lograste, estima tu máximo y las cargas para cada objetivo.
function Calculadora1RM({ pesoCorporal }) {
  const [peso, setPeso] = useState('');
  const [reps, setReps] = useState('');

  const pesoNum = Number(peso);
  const repsNum = Number(reps);
  const rm = epley(pesoNum, repsNum);
  const rmBrzycki = brzycki(pesoNum, repsNum);
  const fueraDeRango = peso !== '' && reps !== '' && rm === null;

  return (
    <div className="calculator">
      <span className="workout-kicker">CALCULADORA DE 1RM</span>
      <p className="calculator-help">
        El 1RM es el peso máximo que podrías levantar una sola vez. Cargá una serie que hiciste cerca del fallo
        (entre 1 y {MAX_REPS_1RM} reps): con más repeticiones la estimación deja de ser confiable.
      </p>
      <div className="form-row auth-form">
        <label>
          Peso levantado (kg)
          <input type="number" min="0" step="0.5" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="Ej. 60" />
        </label>
        <label>
          Repeticiones
          <input type="number" min="1" max={MAX_REPS_1RM} step="1" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="Ej. 8" />
        </label>
      </div>

      {fueraDeRango && (
        <p className="form-error" role="alert">Usá un peso mayor a 0 y entre 1 y {MAX_REPS_1RM} repeticiones enteras.</p>
      )}

      {rm !== null && (
        <>
          <div className="rm-result" aria-live="polite">
            <div>
              <span>1RM ESTIMADO</span>
              <strong>{formatoKg(rm)}</strong>
              <small>Epley · Brzycki da {formatoKg(rmBrzycki)}</small>
            </div>
            <div>
              <span>FUERZA RELATIVA</span>
              <strong>{new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(rm / pesoCorporal)}×</strong>
              <small>tu peso corporal ({formatoKg(pesoCorporal)})</small>
            </div>
          </div>
          <table className="load-table">
            <caption>Cargas sugeridas según tu 1RM (redondeadas a 2,5 kg)</caption>
            <thead>
              <tr><th scope="col">% 1RM</th><th scope="col">Carga</th><th scope="col">Reps aprox.</th><th scope="col">Zona</th></tr>
            </thead>
            <tbody>
              {ZONAS_CARGA.map((fila) => (
                <tr key={fila.porcentaje}>
                  <td>{fila.porcentaje}%</td>
                  <td><strong>{formatoKg(aDiscos((rm * fila.porcentaje) / 100))}</strong></td>
                  <td>{fila.reps}</td>
                  <td>{fila.zona}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function Perfil({ usuario, goalLabels, onActualizado, onError }) {
  return (
    <section className="profile-section" id="perfil" aria-labelledby="perfil-titulo">
      <div className="section-heading">
        <div>
          <p className="eyebrow">TU CUENTA</p>
          <h2 id="perfil-titulo">Perfil</h2>
        </div>
      </div>
      <div className="profile-columns">
        {/* key: si cambia el usuario (otro login), el formulario arranca de cero con sus datos. */}
        <div className="profile-stack">
          <FormularioPerfil key={usuario.id} usuario={usuario} goalLabels={goalLabels} onActualizado={onActualizado} onError={onError} />
          {!SIN_SERVIDOR && <FormularioPassword key={`password-${usuario.id}`} onError={onError} />}
        </div>
        <Calculadora1RM pesoCorporal={usuario.weight} />
      </div>
    </section>
  );
}

export default Perfil;
