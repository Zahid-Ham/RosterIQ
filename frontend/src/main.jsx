import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import { initializeFirebaseAuth } from './services/firebase.js';

const root = createRoot(document.getElementById('root'));

async function bootstrap() {
  try {
    await initializeFirebaseAuth();

    root.render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  } catch (error) {
    console.error('Firebase authentication failed:', error);

    root.render(
      <div style={{ padding: '32px', textAlign: 'center' }}>
        <h2>Unable to initialize RosterIQ</h2>
        <p>Please check your connection and try again.</p>
        <button onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }
}

bootstrap();
