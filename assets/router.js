import { getState } from './state.js';
import { renderDashboard } from './views/dashboard.js';
import { renderNodeDetail } from './views/node-detail.js';
import { renderFinance } from './views/finance.js';
import { renderSettings } from './views/settings.js';
import { renderImport } from './views/import.js';
import { renderAudit } from './views/audit.js';

const routes = [
    { pattern: /^\/$/, render: () => renderDashboard() },
    { pattern: /^\/node\/([^/]+)$/i, render: (match) => renderNodeDetail(match[1]) },
    { pattern: /^\/finance$/i, render: () => renderFinance() },
    { pattern: /^\/settings$/i, render: () => renderSettings() },
    { pattern: /^\/import$/i, render: () => renderImport() },
    { pattern: /^\/audit$/i, render: () => renderAudit() }
];

export function initRouter() {
    window.addEventListener('hashchange', handleRoute);
    handleRoute();
}

export function navigateTo(path) {
    if (window.location.hash.slice(1) !== path) {
        window.location.hash = `#${path}`;
    } else {
        handleRoute();
    }
}

function handleRoute() {
    const session = getState().session;
    if (!session) {
        return;
    }
    const path = window.location.hash.replace(/^#/, '') || '/';
    const route = routes.find((r) => r.pattern.test(path));
    const viewContainer = document.getElementById('view-container');
    if (!route) {
        viewContainer.innerHTML = `<div class="card"><h2>Seite nicht gefunden</h2><p>Pfad <code>${path}</code> existiert nicht.</p></div>`;
        setActiveNav(path);
        return;
    }
    const match = path.match(route.pattern);
    route.render(match);
    viewContainer.focus({ preventScroll: true });
    setActiveNav(path);
}

function setActiveNav(path) {
    document.querySelectorAll('.nav-link').forEach((link) => {
        const target = link.getAttribute('href').replace(/^#/, '');
        if (target === '#/' || target === '/') {
            link.classList.toggle('active', path === '/' || path.startsWith('/node/'));
        } else {
            link.classList.toggle('active', target === `#${path}` || target === path);
        }
    });
}
