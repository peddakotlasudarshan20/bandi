import '@fontsource/hind/400.css';
import '@fontsource/hind/600.css';
import '@fontsource/khand/600.css';
import '@fontsource/khand/700.css';
import '@fontsource/ramabhadra/telugu-400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './lib/auth.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
