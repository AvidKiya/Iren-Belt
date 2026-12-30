import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { getIrenAppBase, getIrenAppBasename } from './iren-woo-api.js';
import './iren-styles.css';
import './iren-ios.css';
import './iren-redesign.css';
import './iren-experience.css';
import './iren-theme-fixes.css';

const location = window.location;
const appBase = getIrenAppBase(location);
const appRoot = appBase.replace(/\/$/, '');
const isIndexFile = /\/index\.html?$/i.test(location.pathname);
const isAppRoot = location.pathname === appBase || location.pathname === appRoot || isIndexFile;
const hasHashRoute = location.hash.startsWith('#/');
const routerPreference = window.IREN_WOO?.router;
// Static WordPress hosting commonly uses /iren-store/#/shop. Keep that style
// by default, while allowing a host to opt into clean BrowserRouter URLs.
const useHashRouter = routerPreference === 'hash'
  || (routerPreference !== 'browser' && (hasHashRoute || (isAppRoot && !location.hash && (appBase !== '/' || isIndexFile))));
const Router = useHashRouter ? HashRouter : BrowserRouter;
const basename = useHashRouter ? '/' : getIrenAppBasename(location);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router basename={basename}>
      <App />
    </Router>
  </React.StrictMode>,
);
