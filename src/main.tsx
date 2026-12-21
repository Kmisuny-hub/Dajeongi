import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './utils/imagePreloader';
import { ActiveSeniorProvider } from './context/ActiveSeniorContext';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ActiveSeniorProvider>
      <App />
    </ActiveSeniorProvider>
  </React.StrictMode>
);
