import { getState, subscribe } from '../state.js';
import { formatDate, formatRelative } from '../utils.js';

let unsubscribe;

export function renderAudit() {
    cleanup();
    const container = document.getElementById('view-container');
    container.innerHTML = `
        <section class="section-title">
            <div>
                <h2>Audit Trail</h2>
                <p class="subtitle">Alle Änderungen an Objekten, Dokumenten und Einstellungen – revisionssicher nachvollziehbar.</p>
            </div>
            <div class="toolbar">
                <select id="audit-filter" class="audit-filter">
                    <option value="">Alle Entitäten</option>
                    <option value="object">Objects</option>
                    <option value="document">Documents</option>
                    <option value="bank_transaction">Bank</option>
                    <option value="settings">Settings</option>
                </select>
            </div>
        </section>
        <section class="card">
            <div class="audit-timeline" id="audit-timeline"></div>
        </section>
    `;

    const filter = document.getElementById('audit-filter');
    filter.addEventListener('change', () => renderEntries(filter.value));

    renderEntries(filter.value);
    unsubscribe = subscribe(() => renderEntries(filter.value));
}

function renderEntries(entityFilter) {
    const timeline = document.getElementById('audit-timeline');
    if (!timeline) return;
    const state = getState();
    const entries = state.audit_log.filter((entry) => !entityFilter || entry.entity === entityFilter);
    if (!entries.length) {
        timeline.innerHTML = '<p class="meta">Noch keine Audit-Einträge.</p>';
        return;
    }
    timeline.innerHTML = entries
        .map((entry) => {
            const user = state.users.find((u) => u.id === entry.actor_id);
            return `
                <article class="audit-entry" tabindex="0">
                    <header class="flex-between">
                        <strong>${entry.action}</strong>
                        <span>${user?.name ?? 'System'}</span>
                    </header>
                    <time>${formatDate(entry.ts)} · ${formatRelative(entry.ts)}</time>
                    <p class="meta">${entry.entity} · ${entry.entity_id}</p>
                    <pre>${JSON.stringify(entry.diff, null, 2)}</pre>
                </article>
            `;
        })
        .join('');
}

function cleanup() {
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
}
