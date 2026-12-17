import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Raiz from './Raiz.jsx';
import '../style.css';
import './desafio/desafio.css';
import './constancia/constancia.css';
import './armar/armar.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);
