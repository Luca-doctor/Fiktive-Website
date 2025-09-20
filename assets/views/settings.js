import { getState, subscribe, updateState } from '../state.js';
import { generateId } from '../utils.js';

let unsubscribe;

export function renderSettings() {
    cleanup();
    const container = document.getElementById('view-container');
    const state = getState();
    container.innerHTML = `
        <section class="section-title">
            <div>
                <h2>Settings & Konfiguration</h2>
                <p class="subtitle">Definiere Pipeline-Stages, Diagramm-Layout, Felder und Integrationen für dein Team.</p>
            </div>
        </section>
        <section class="settings-grid">
            <div class="card settings-section">
                <div class="flex-between">
                    <h3>Stages & Bubbles</h3>
                    <button class="btn ghost" id="add-stage">Neue Stage</button>
                </div>
                <div class="table-scroll">
                    <table class="table" id="stage-table">
                        <thead><tr><th>Name</th><th>Lane</th><th>Form</th><th>Aktionen</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card settings-section">
                <h3>Felder pro Stage</h3>
                <div class="form-field">
                    <label for="field-stage">Stage auswählen</label>
                    <select id="field-stage"></select>
                </div>
                <div class="list-grid" id="field-list"></div>
                <button class="btn ghost" id="add-field">Feld hinzufügen</button>
            </div>
            <div class="card settings-section">
                <div class="flex-between">
                    <h3>Verbindungen</h3>
                    <button class="btn ghost" id="add-connection">Verbindung hinzufügen</button>
                </div>
                <div class="table-scroll">
                    <table class="table" id="connection-table">
                        <thead><tr><th>Von</th><th>Nach</th><th>Label</th><th></th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card settings-section">
                <h3>Diagramm Optionen</h3>
                <div class="form-field">
                    <label>Snap to Grid</label>
                    <label class="checkbox-item"><input type="checkbox" id="snap-toggle" ${state.diagram_settings.snapToGrid ? 'checked' : ''}/> Snap aktiv</label>
                </div>
                <div class="form-field">
                    <label for="grid-size">Grid Größe</label>
                    <input type="number" id="grid-size" min="5" value="${state.diagram_settings.gridSize}" />
                </div>
                <div class="form-field">
                    <label for="lane-templates">Template</label>
                    <select id="lane-templates">
                        <option value="">Kein Template</option>
                        <option value="sales">Sales Funnel</option>
                        <option value="procure">Procure-to-Pay</option>
                        <option value="production">Produktion</option>
                    </select>
                </div>
                <button class="btn ghost" id="fit-diagram">Fit to Screen</button>
            </div>
        </section>
    `;

    renderStages();
    renderFields();
    renderConnections();

    document.getElementById('add-stage').addEventListener('click', openStageModal);
    document.getElementById('field-stage').addEventListener('change', renderFields);
    document.getElementById('add-field').addEventListener('click', addField);
    document.getElementById('add-connection').addEventListener('click', addConnection);
    document.getElementById('snap-toggle').addEventListener('change', (event) => {
        updateState((draft) => {
            draft.diagram_settings.snapToGrid = event.target.checked;
        });
    });
    document.getElementById('grid-size').addEventListener('change', (event) => {
        updateState((draft) => {
            draft.diagram_settings.gridSize = Number(event.target.value) || 20;
        });
    });
    document.getElementById('fit-diagram').addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('fit-diagram'));
    });

    unsubscribe = subscribe(() => {
        renderStages();
        renderFields();
        renderConnections();
    });
}

function renderStages() {
    const tbody = document.querySelector('#stage-table tbody');
    if (!tbody) return;
    const { nodes } = getState();
    tbody.innerHTML = nodes
        .map(
            (node) => `
            <tr data-id="${node.id}">
                <td>${node.name}</td>
                <td>${node.lane}</td>
                <td>${node.style.shape}</td>
                <td>
                    <button class="btn ghost" data-action="edit">Bearbeiten</button>
                    <button class="btn ghost" data-action="delete">Löschen</button>
                </td>
            </tr>`
        )
        .join('');

    tbody.querySelectorAll('[data-action="edit"]').forEach((btn) => btn.addEventListener('click', () => editStage(btn.closest('tr').dataset.id)));
    tbody.querySelectorAll('[data-action="delete"]').forEach((btn) => btn.addEventListener('click', () => removeStage(btn.closest('tr').dataset.id)));

    const select = document.getElementById('field-stage');
    const selected = select.value;
    select.innerHTML = nodes.map((node) => `<option value="${node.id}">${node.name}</option>`).join('');
    if (!select.value && nodes.length) select.value = nodes[0].id;
    if (selected && nodes.some((node) => node.id === selected)) select.value = selected;
}

function renderFields() {
    const container = document.getElementById('field-list');
    if (!container) return;
    const { nodes } = getState();
    const stageId = document.getElementById('field-stage').value;
    const node = nodes.find((n) => n.id === stageId);
    if (!node) {
        container.innerHTML = '<p class="meta">Keine Stage ausgewählt.</p>';
        return;
    }
    container.innerHTML = (node.fields || [])
        .map(
            (field) => `
        <div class="field-card" data-key="${field.key}">
            <div>
                <p class="field-label">${field.key}</p>
                <p>${field.label}</p>
            </div>
            <div>
                <label class="checkbox-item"><input type="checkbox" data-action="required" ${field.required ? 'checked' : ''}/> Pflichtfeld</label>
                <button class="btn ghost" data-action="remove">Entfernen</button>
            </div>
        </div>`
        )
        .join('');

    container.querySelectorAll('[data-action="required"]').forEach((input) => {
        input.addEventListener('change', () => toggleFieldRequired(stageId, input.closest('.field-card').dataset.key, input.checked));
    });
    container.querySelectorAll('[data-action="remove"]').forEach((btn) => {
        btn.addEventListener('click', () => removeField(stageId, btn.closest('.field-card').dataset.key));
    });
}

function renderConnections() {
    const tbody = document.querySelector('#connection-table tbody');
    if (!tbody) return;
    const state = getState();
    tbody.innerHTML = state.connections
        .map((edge) => `
            <tr data-id="${edge.id}">
                <td>${state.nodes.find((n) => n.id === edge.from)?.name ?? edge.from}</td>
                <td>${state.nodes.find((n) => n.id === edge.to)?.name ?? edge.to}</td>
                <td>${edge.label}</td>
                <td><button class="btn ghost" data-action="delete">✕</button></td>
            </tr>
        `)
        .join('');
    tbody.querySelectorAll('[data-action="delete"]').forEach((btn) => btn.addEventListener('click', () => removeConnection(btn.closest('tr').dataset.id)));
}

function openStageModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <h2>Neue Stage</h2>
            <form id="stage-form" class="list-grid">
                <div class="form-field">
                    <label>Name</label>
                    <input name="name" required />
                </div>
                <div class="form-field">
                    <label>Lane</label>
                    <select name="lane">
                        <option value="Sales">Sales</option>
                        <option value="Operations">Operations</option>
                        <option value="Finance">Finance</option>
                        <option value="HR">HR</option>
                    </select>
                </div>
                <div class="form-field">
                    <label>Shape</label>
                    <select name="shape">
                        <option value="oval">Oval</option>
                        <option value="rounded">Rounded</option>
                        <option value="rect">Rechteck</option>
                    </select>
                </div>
                <div class="form-field">
                    <label>Farbe</label>
                    <input name="color" type="color" value="#2563eb" />
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn ghost" data-action="cancel">Abbrechen</button>
                    <button type="submit" class="btn primary">Speichern</button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.remove();
    });
    modal.querySelector('#stage-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.target;
        const data = Object.fromEntries(new FormData(form).entries());
        updateState((draft) => {
            draft.nodes.push({
                id: generateId('stage'),
                name: data.name,
                lane: data.lane,
                kind: data.lane.toLowerCase(),
                position: { x: 120, y: 120 },
                size: { w: 220, h: 160 },
                style: { color: data.color, shape: data.shape, icon: '⬤', status: 'green' },
                fields: [],
                kpis: [],
                created_at: new Date().toISOString()
            });
        });
        modal.remove();
    });
}

function editStage(stageId) {
    const state = getState();
    const node = state.nodes.find((n) => n.id === stageId);
    if (!node) return;
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <h2>Stage bearbeiten</h2>
            <form id="edit-stage-form" class="list-grid">
                <div class="form-field">
                    <label>Name</label>
                    <input name="name" value="${node.name}" required />
                </div>
                <div class="form-field">
                    <label>Lane</label>
                    <select name="lane" value="${node.lane}">
                        ${['Sales', 'Operations', 'Finance', 'HR'].map((lane) => `<option value="${lane}" ${lane === node.lane ? 'selected' : ''}>${lane}</option>`).join('')}
                    </select>
                </div>
                <div class="form-field">
                    <label>Shape</label>
                    <select name="shape">
                        ${['oval', 'rounded', 'rect'].map((shape) => `<option value="${shape}" ${shape === node.style.shape ? 'selected' : ''}>${shape}</option>`).join('')}
                    </select>
                </div>
                <div class="form-field">
                    <label>Farbe</label>
                    <input name="color" type="color" value="${node.style.color}" />
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn ghost" data-action="cancel">Abbrechen</button>
                    <button type="submit" class="btn primary">Speichern</button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (event) => { if (event.target === modal) modal.remove(); });
    modal.querySelector('#edit-stage-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.target;
        const data = Object.fromEntries(new FormData(form).entries());
        updateState((draft) => {
            const target = draft.nodes.find((n) => n.id === stageId);
            if (!target) return;
            target.name = data.name;
            target.lane = data.lane;
            target.style.color = data.color;
            target.style.shape = data.shape;
        });
        modal.remove();
    });
}

function removeStage(stageId) {
    if (!confirm('Stage wirklich löschen?')) return;
    updateState((draft) => {
        draft.nodes = draft.nodes.filter((node) => node.id !== stageId);
        draft.connections = draft.connections.filter((edge) => edge.from !== stageId && edge.to !== stageId);
        draft.objects.forEach((obj) => {
            if (obj.nodeId === stageId) obj.nodeId = draft.nodes[0]?.id ?? obj.nodeId;
            obj.pendingInputs = (obj.pendingInputs || []).filter((entry) => entry.stageId !== stageId);
            obj.pendingOutputs = (obj.pendingOutputs || []).filter((entry) => entry.toStageId !== stageId && entry.fromStageId !== stageId);
        });
    });
}

function addField() {
    const stageId = document.getElementById('field-stage').value;
    const label = prompt('Feldbezeichnung');
    if (!label) return;
    updateState((draft) => {
        const node = draft.nodes.find((n) => n.id === stageId);
        if (!node) return;
        node.fields = node.fields || [];
        node.fields.push({ key: label.toLowerCase().replace(/\s+/g, '_'), label, required: false });
    });
}

function toggleFieldRequired(stageId, key, required) {
    updateState((draft) => {
        const node = draft.nodes.find((n) => n.id === stageId);
        if (!node) return;
        const field = node.fields.find((f) => f.key === key);
        if (field) field.required = required;
    });
}

function removeField(stageId, key) {
    updateState((draft) => {
        const node = draft.nodes.find((n) => n.id === stageId);
        if (!node) return;
        node.fields = node.fields.filter((field) => field.key !== key);
    });
}

function addConnection() {
    const state = getState();
    const from = prompt('Von Stage ID', state.nodes[0]?.id ?? '');
    const to = prompt('Nach Stage ID', state.nodes[1]?.id ?? '');
    const label = prompt('Label', 'liefert Daten an');
    if (!from || !to) return;
    updateState((draft) => {
        draft.connections.push({ id: generateId('edge'), from, to, label });
    });
}

function removeConnection(id) {
    updateState((draft) => {
        draft.connections = draft.connections.filter((edge) => edge.id !== id);
    });
}

function cleanup() {
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
}
