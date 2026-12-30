import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter, useNavigate } from 'react-router-dom';
import App from './App.jsx';
import { getIrenAppBasename, getIrenMountBase } from './iren-woo-api.js';
import './iren-fonts.css';
import './iren-styles.css';
import './iren-ios.css';
import './iren-redesign.css';
import './iren-experience.css';
import './iren-theme-fixes.css';
import './iren-a11y.css';

const location = window.location;
const mountBase = getIrenMountBase(location);
const appRoot = mountBase.replace(/\/$/, '');
const routerPreference = window.IREN_WOO?.router;

// The storefront ships with the hash router so the same build works inside a
// WordPress sub-folder. A host that serves the app from the domain root can
// opt into clean URLs with window.IREN_WOO.router = 'browser'.
const useHashRouter = routerPreference !== 'browser';

const Router = useHashRouter ? HashRouter : BrowserRouter;
const basename = useHashRouter ? '/' : getIrenAppBasename(location);

/**
 * A shared link can carry the other routing style: a "#/shop" link opened on a
 * clean-URL installation, or a "/shop" link opened on a hash installation.
 * Normalise the address bar before React starts so the visitor always lands
 * on the page they were linked to, and so search engines only see one URL.
 */
function normaliseInitialUrl() {
  if (useHashRouter) {
    const rest = location.pathname.slice(appRoot.length) || '/';
    if (rest !== '/' && !location.hash.startsWith('#/')) {
      window.location.replace(`${appRoot}/#${rest.charAt(0) === '/' ? rest : `/${rest}`}${location.search}`);
      return true;
    }
    return false;
  }
  if (location.hash.startsWith('#/')) {
    const target = location.hash.slice(1) || '/';
    window.location.replace(`${appRoot}${target}${location.search}`);
    return true;
  }
  return false;
}

/** Lets a "#/shop" link open the shop page while the clean-URL router runs. */
function HashLinkSync() {
  const navigate = useNavigate();
  useEffect(() => {
    if (useHashRouter) return undefined;
    const onHashChange = () => {
      const target = window.location.hash.replace(/^#/, '');
      if (!target.startsWith('/')) return;
      navigate(target);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [navigate]);
  return null;
}

if (!normaliseInitialUrl()) {
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <Router basename={basename}>
        <HashLinkSync />
        <App />
      </Router>
    </React.StrictMode>,
  );
}
