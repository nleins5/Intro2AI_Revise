import React from 'react';
import ReactDOM from 'react-dom/client';

// Official NVIDIA Elements Open Source Design System & Themes
import '@nvidia-elements/themes/index.css';
import '@nvidia-elements/themes/dark.css';
import '@nvidia-elements/styles/layout.css';
import '@nvidia-elements/styles/typography.css';

// Register NVIDIA Elements Web Components
import '@nvidia-elements/core/alert/define.js';
import '@nvidia-elements/core/badge/define.js';
import '@nvidia-elements/core/button/define.js';
import '@nvidia-elements/core/card/define.js';
import '@nvidia-elements/core/divider/define.js';
import '@nvidia-elements/core/dot/define.js';
import '@nvidia-elements/core/logo/define.js';
import '@nvidia-elements/core/progress-bar/define.js';
import '@nvidia-elements/core/tabs/define.js';
import '@nvidia-elements/core/tag/define.js';

import './styles.css';
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
