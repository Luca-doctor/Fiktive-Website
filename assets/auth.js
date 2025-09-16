import { getState, recordSession } from './state.js';
import { navigateTo } from './router.js';

const SESSION_KEY = 'livo-session';

export function initAuth() {
    const overlay = document.getElementById('login-overlay');
    overlay.innerHTML = getLoginMarkup();
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (stored) {
        const session = JSON.parse(stored);
        recordSession(session);
        onAuthenticated();
    } else {
        overlay.setAttribute('aria-hidden', 'false');
        overlay.classList.remove('hidden');
    }

    overlay.querySelector('form').addEventListener('submit', onSubmit);
    overlay.querySelector('#close-login')?.addEventListener('click', () => {
        overlay.classList.add('hidden');
    });
}

function onSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const email = form.email.value.trim().toLowerCase();
    const password = form.password.value.trim();
    const { users } = getState();
    const user = users.find((u) => u.email === email && u.password === password);
    const status = form.querySelector('.login-status');

    if (!user) {
        status.textContent = 'Login fehlgeschlagen. Bitte Zugangsdaten prüfen.';
        status.classList.remove('hidden');
        return;
    }

    const session = { userId: user.id, loggedInAt: new Date().toISOString() };
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    recordSession(session);
    onAuthenticated();
    const overlay = document.getElementById('login-overlay');
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    navigateTo('/');
}

export function logout() {
    window.sessionStorage.removeItem(SESSION_KEY);
    recordSession(null);
    const overlay = document.getElementById('login-overlay');
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    overlay.querySelector('form').reset();
    document.getElementById('current-user').textContent = '';
}

function onAuthenticated() {
    const { session, users } = getState();
    const user = users.find((u) => u.id === session?.userId);
    const currentUserEl = document.getElementById('current-user');
    if (user) {
        currentUserEl.textContent = `${user.name} · ${user.role}`;
        document.body.dataset.role = user.role.toLowerCase();
        document.getElementById('login-overlay').setAttribute('aria-hidden', 'true');
    }
}

export function requireAuth() {
    const { session } = getState();
    if (!session) {
        document.getElementById('login-overlay').classList.remove('hidden');
        document.getElementById('login-overlay').setAttribute('aria-hidden', 'false');
        return false;
    }
    return true;
}

function getLoginMarkup() {
    return `
    <div class="login-panel" role="dialog" aria-modal="true" aria-labelledby="login-title">
        <div>
            <span class="chip">LIVO Access</span>
            <h1 id="login-title">Melde dich bei LIVO an</h1>
            <p class="login-sub">Visuelles Business-OS für dein Team. Demo-Accounts sind vorausgefüllt.</p>
        </div>
        <form class="login-form">
            <div class="form-field">
                <label for="email">E-Mail</label>
                <input id="email" name="email" type="email" autocomplete="username" required value="lina@livo.app" />
            </div>
            <div class="form-field">
                <label for="password">Passwort</label>
                <input id="password" name="password" type="password" autocomplete="current-password" required value="livo123" />
            </div>
            <button class="btn primary" type="submit">Einloggen</button>
            <p class="login-status hidden" aria-live="assertive"></p>
        </form>
        <div class="login-hint">
            <p class="hint-title">Demo-Rollen</p>
            <ul>
                <li><strong>Admin:</strong> lina@livo.app · livo123</li>
                <li><strong>Finance:</strong> finance@livo.app · finanz</li>
                <li><strong>Sales:</strong> sales@livo.app · pipeline</li>
                <li><strong>Ops:</strong> ops@livo.app · delivery</li>
                <li><strong>Viewer:</strong> hr@livo.app · people</li>
            </ul>
        </div>
    </div>`;
}
