import { useState } from 'react';
import App from './App.jsx';
import Desafio from './components/Desafio.jsx';
import { fechaDelLink } from './desafio/desafios.js';
import { anotar, leerRegistro } from './desafio/registro.js';

// El desafío vive por encima de la app: un link compartido (?desafio=2026-12-16) lo abre sin pedir cuenta.
function fechaInicial() {
  const pedida = new URLSearchParams(window.location.search).get('desafio');
  return pedida === null ? null : fechaDelLink(pedida);
}

function Raiz() {
  const [fecha, setFecha] = useState(fechaInicial); // carta abierta en pantalla completa, o null
  const [registro, setRegistro] = useState(leerRegistro);

  function cerrar() {
    setFecha(null);
    // Sin esto, recargar la página volvería a abrir el desafío.
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }

  return (
    <>
      <App registroDesafios={registro} onAbrirDesafio={setFecha} />
      {fecha && (
        <Desafio
          key={fecha}
          fecha={fecha}
          registro={registro}
          onAnotar={(lista, dia, valor) => setRegistro((actual) => anotar(actual, lista, dia, valor))}
          onClose={cerrar}
        />
      )}
    </>
  );
}

export default Raiz;
