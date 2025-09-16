import { addAuditEntry, getState, subscribe, updateState } from '../state.js';
import { formatCurrency, formatDate, formatRelative, generateId } from '../utils.js';

let unsubscribe;
let listeners = [];
let selectedObjectId = null;
let currentNodeId = null;

export function renderNodeDetail(nodeId) {
    cleanup();
    const { nodes } = getState();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) {
        document.getElementById('view-container').innerHTML = `<div class="card"><h2>Stage nicht gefunden</h2></div>`;
        return;
    }
    currentNodeId = nodeId;
    const container = document.getElementById('view-container');
    const selectedFromUrl = new URLSearchParams(window.location.hash.split('?')[1]).get('object');
    selectedObjectId = selectedFromUrl;

    container.innerHTML = `
        <header class="card node-header">
            <button class="btn ghost" data-action="back">← Übersicht</button>
            <div class="node-headline">
                <h2>${node.name}</h2>
                <span class="status-badge status-${node.style.status || 'green'}">${node.style.status?.toUpperCase() || 'ACTIVE'}</span>
            </div>
            <div class="node-controls">
                <input type="search" id="node-search" placeholder="Suchen & Filtern" aria-label="Objekte durchsuchen" />
                <button class="btn ghost" data-action="bulk-move">Bulk Move (M)</button>
                <button class="btn primary" data-action="new-object">Neu in Stage</button>
            </div>
        </header>
        <section class="node-layout">
            <aside class="sidebar" aria-label="Input">
                <div class="card" id="input-list">
                    <h3>Input (${node.name})</h3>
                    <p class="sidebar-sub">Objekte aus vorherigen Stages</p>
                    <div class="list-grid" id="input-items"></div>
                </div>
            </aside>
            <div class="center-column">
                <div class="card object-list">
                    <table class="table" aria-label="Objekte in Stage">
                        <thead>
                            <tr>
                                <th>Titel</th>
                                <th>Status</th>
                                <th>Owner</th>
                                <th>Aktualisiert</th>
                            </tr>
                        </thead>
                        <tbody id="center-rows"></tbody>
                    </table>
                </div>
                <div class="detail-panel hidden" id="detail-panel" aria-live="polite"></div>
            </div>
            <aside class="sidebar" aria-label="Output">
                <div class="card" id="output-list">
                    <h3>Output</h3>
                    <p class="sidebar-sub">Weitergabe in Folgestages</p>
                    <div class="list-grid" id="output-items"></div>
                </div>
            </aside>
        </section>
    `;

    const backBtn = container.querySelector('[data-action="back"]');
    backBtn.addEventListener('click', () => window.navigateTo('#/'));

    const bulkBtn = container.querySelector('[data-action="bulk-move"]');
    bulkBtn.addEventListener('click', () => openMoveModal());

    const newBtn = container.querySelector('[data-action="new-object"]');
    newBtn.addEventListener('click', () => createObject(nodeId));

    const searchInput = container.querySelector('#node-search');
    searchInput.addEventListener('input', (event) => renderCenterList(event.target.value.toLowerCase()));

    renderInputList();
    renderCenterList();
    renderOutputList();
    renderDetailPanel();

    unsubscribe = subscribe(() => {
        renderInputList();
        renderCenterList(searchInput.value.toLowerCase());
        renderOutputList();
        renderDetailPanel();
    });

    const onMoveDialog = () => openMoveModal();
    window.addEventListener('open-move-dialog', onMoveDialog);
    listeners.push({ target: window, type: 'open-move-dialog', handler: onMoveDialog });
}

function renderInputList() {
    const state = getState();
    const node = state.nodes.find((n) => n.id === currentNodeId);
    const inputContainer = document.getElementById('input-items');
    if (!inputContainer) return;
    const inputObjects = state.objects.filter((obj) => obj.pendingInputs?.some((entry) => entry.stageId === currentNodeId));
    inputContainer.innerHTML = inputObjects
        .map((obj) => {
            const entry = obj.pendingInputs.find((item) => item.stageId === currentNodeId);
            const fromStage = state.nodes.find((n) => n.id === entry.fromStageId);
            return `
                <div class="input-card">
                    <div>
                        <h4>${obj.title}</h4>
                        <p class="meta">Von ${fromStage?.name ?? 'Unbekannt'} · ${formatRelative(obj.updated_at)}</p>
                    </div>
                    <button class="btn primary" data-action="accept" data-object="${obj.id}" data-from="${entry.fromStageId}">Übernehmen</button>
                </div>
            `;
        })
        .join('');

    inputContainer.querySelectorAll('[data-action="accept"]').forEach((btn) => {
        btn.addEventListener('click', () => moveToCenter(btn.dataset.object, currentNodeId, btn.dataset.from));
    });
}

function renderCenterList(filter = '') {
    const state = getState();
    const tbody = document.getElementById('center-rows');
    if (!tbody) return;
    const rows = state.objects.filter((obj) => obj.nodeId === currentNodeId && obj.title.toLowerCase().includes(filter));
    tbody.innerHTML = rows
        .map((obj) => {
            const owner = state.users.find((u) => u.id === obj.owner_id);
            const selectedClass = obj.id === selectedObjectId ? 'selected' : '';
            return `
                <tr data-id="${obj.id}" class="${selectedClass}">
                    <td>${obj.title}</td>
                    <td><span class="status-badge status-${obj.status}">${obj.status.toUpperCase()}</span></td>
                    <td>${owner?.name ?? '—'}</td>
                    <td>${formatRelative(obj.updated_at)}</td>
                </tr>
            `;
        })
        .join('');

    tbody.querySelectorAll('tr').forEach((row) => {
        row.addEventListener('click', () => {
            selectedObjectId = row.dataset.id;
            renderCenterList(filter);
            renderDetailPanel();
        });
    });

    if (!selectedObjectId && rows.length) {
        selectedObjectId = rows[0].id;
    }
}

function renderOutputList() {
    const state = getState();
    const outputContainer = document.getElementById('output-items');
    if (!outputContainer) return;
    const outputObjects = state.objects.filter((obj) => obj.pendingOutputs?.some((entry) => entry.fromStageId === currentNodeId));
    outputContainer.innerHTML = outputObjects
        .map((obj) => {
            const pending = obj.pendingOutputs.filter((entry) => entry.fromStageId === currentNodeId);
            const targets = pending.map((entry) => state.nodes.find((n) => n.id === entry.toStageId)?.name ?? 'Folgestage').join(', ');
            return `
                <div class="output-card">
                    <div>
                        <h4>${obj.title}</h4>
                        <p class="meta">Weiter an ${targets}</p>
                    </div>
                    <button class="btn ghost" data-action="focus" data-object="${obj.id}">Anzeigen</button>
                </div>
            `;
        })
        .join('');

    outputContainer.querySelectorAll('[data-action="focus"]').forEach((btn) => {
        btn.addEventListener('click', () => {
            selectedObjectId = btn.dataset.object;
            renderCenterList();
            renderDetailPanel();
        });
    });
}

function renderDetailPanel() {
    const state = getState();
    const panel = document.getElementById('detail-panel');
    if (!panel) return;
    const object = state.objects.find((obj) => obj.id === selectedObjectId);
    if (!object) {
        panel.classList.add('hidden');
        panel.innerHTML = '';
        return;
    }
    panel.classList.remove('hidden');
    const node = state.nodes.find((n) => n.id === currentNodeId);
    const outputs = state.connections.filter((conn) => conn.from === currentNodeId);
    const pendingOutputs = object.pendingOutputs?.filter((entry) => entry.fromStageId === currentNodeId) ?? [];
    panel.innerHTML = `
        <header class="detail-header">
            <div>
                <h3>${object.title}</h3>
                <p class="meta">${node?.name ?? ''} · Owner ${state.users.find((u) => u.id === object.owner_id)?.name ?? '—'}</p>
            </div>
            <select class="status-select" data-object="${object.id}">
                ${['green', 'yellow', 'red'].map((status) => `<option value="${status}" ${status === object.status ? 'selected' : ''}>${status.toUpperCase()}</option>`).join('')}
            </select>
        </header>
        <section class="detail-section">
            <h3>KPIs</h3>
            <div class="kpi-tags">
                ${(object.kpis || [])
                    .map((kpi) => `<span class="tag">${kpi.label}: ${renderKpiValue(kpi)}</span>`)
                    .join('') || '<p class="meta">Keine KPIs definiert.</p>'}
            </div>
        </section>
        <section class="detail-section">
            <h3>Felder</h3>
            <div class="field-grid">
                ${Object.entries(object.fields || {})
                    .map(([key, value]) => `<div><span class="field-label">${node.fields.find((f) => f.key === key)?.label ?? key}</span><p>${value}</p></div>`)
                    .join('') || '<p class="meta">Keine Zusatzfelder.</p>'}
            </div>
        </section>
        <section class="detail-section">
            <h3>Tasks</h3>
            <div class="task-list">
                ${(object.tasks || [])
                    .map(
                        (task) => `
                    <label class="task-item">
                        <input type="checkbox" data-task="${task.id}" ${task.done ? 'checked' : ''} />
                        <div>
                            <span>${task.title}</span>
                            <p class="meta">Fällig ${formatDate(task.due)} · ${state.users.find((u) => u.id === task.assignee_id)?.name ?? 'Unbekannt'}</p>
                        </div>
                    </label>`
                    )
                    .join('') || '<p class="meta">Keine Tasks.</p>'}
            </div>
        </section>
        <section class="detail-section">
            <h3>Notizen</h3>
            <textarea class="note-area" data-object="${object.id}">${object.notes || ''}</textarea>
        </section>
        <section class="detail-section">
            <h3>Links & Dateien</h3>
            <ul class="link-list">
                ${(object.links || []).map((link) => `<li><a href="${link.url}" target="_blank" rel="noopener">${link.label}</a></li>`).join('') || '<li class="meta">Keine Links hinterlegt.</li>'}
            </ul>
        </section>
        <section class="detail-section">
            <h3>Historie</h3>
            <ul class="history-list">
                ${(object.history || [])
                    .map((entry) => `<li><span>${formatDate(entry.created_at)}</span> – ${entry.meta}</li>`)
                    .join('') || '<li class="meta">Noch keine Ereignisse.</li>'}
            </ul>
        </section>
        <footer class="detail-footer">
            <div class="pending-tags">
                ${pendingOutputs
                    .map((entry) => `<span class="tag">Wartet auf ${state.nodes.find((n) => n.id === entry.toStageId)?.name}</span>`)
                    .join('')}
            </div>
            <div class="move-actions">
                <label class="form-field">
                    <span>Weiter in Stage</span>
                    <select data-action="move" data-object="${object.id}">
                        <option value="">Auswählen</option>
                        ${outputs.map((edge) => `<option value="${edge.to}">${state.nodes.find((n) => n.id === edge.to)?.name ?? edge.to}</option>`).join('')}
                    </select>
                </label>
            </div>
        </footer>
    `;

    panel.querySelector('.status-select').addEventListener('change', (event) => updateStatus(object.id, event.target.value));
    panel.querySelectorAll('[data-task]').forEach((input) => {
        input.addEventListener('change', (event) => toggleTask(object.id, event.target.dataset.task, event.target.checked));
    });
    panel.querySelector('.note-area').addEventListener('blur', (event) => updateNotes(object.id, event.target.value));
    panel.querySelector('[data-action="move"]').addEventListener('change', (event) => {
        const target = event.target.value;
        if (target) {
            moveToOutput(object.id, currentNodeId, target);
            event.target.value = '';
        }
    });
}

function renderKpiValue(kpi) {
    if (kpi.unit === 'CHF' || kpi.unit === 'currency') return formatCurrency(kpi.value);
    if (kpi.unit === 'ratio') return `${Math.round(kpi.value * 100)} %`;
    return `${kpi.value} ${kpi.unit ?? ''}`;
}

function moveToCenter(objectId, stageId, fromStageId) {
    updateState((draft) => {
        const obj = draft.objects.find((item) => item.id === objectId);
        if (!obj) return;
        obj.nodeId = stageId;
        obj.pendingInputs = (obj.pendingInputs || []).filter((entry) => !(entry.stageId === stageId && entry.fromStageId === fromStageId));
        obj.pendingOutputs = (obj.pendingOutputs || []).filter((entry) => !(entry.fromStageId === fromStageId && entry.toStageId === stageId));
        obj.updated_at = new Date().toISOString();
        obj.history = obj.history || [];
        obj.history.push({
            id: generateId('hist'),
            event: 'stage-center',
            meta: `In ${stageId} übernommen`,
            created_at: new Date().toISOString(),
            actor_id: draft.session?.userId ?? 'system'
        });
        draft.object_moves.push({
            id: generateId('move'),
            object_id: objectId,
            from_node_id: fromStageId,
            to_node_id: stageId,
            actor_id: draft.session?.userId ?? 'system',
            ts: new Date().toISOString()
        });
    });
    addAuditEntry({
        actor_id: getState().session?.userId ?? 'system',
        entity: 'object',
        entity_id: objectId,
        action: 'move-center',
        diff: { stage: stageId, from: fromStageId }
    });
}

function moveToOutput(objectId, fromStageId, toStageId) {
    updateState((draft) => {
        const obj = draft.objects.find((item) => item.id === objectId);
        if (!obj) return;
        obj.pendingOutputs = obj.pendingOutputs || [];
        if (!obj.pendingOutputs.some((entry) => entry.fromStageId === fromStageId && entry.toStageId === toStageId)) {
            obj.pendingOutputs.push({ fromStageId, toStageId });
        }
        obj.pendingInputs = obj.pendingInputs || [];
        if (!obj.pendingInputs.some((entry) => entry.stageId === toStageId && entry.fromStageId === fromStageId)) {
            obj.pendingInputs.push({ stageId: toStageId, fromStageId });
        }
        obj.updated_at = new Date().toISOString();
        obj.history = obj.history || [];
        obj.history.push({
            id: generateId('hist'),
            event: 'stage-move',
            meta: `Von ${fromStageId} nach ${toStageId} vorbereitet`,
            created_at: new Date().toISOString(),
            actor_id: draft.session?.userId ?? 'system'
        });
        draft.object_moves.push({
            id: generateId('move'),
            object_id: objectId,
            from_node_id: fromStageId,
            to_node_id: toStageId,
            actor_id: draft.session?.userId ?? 'system',
            ts: new Date().toISOString()
        });
    });
    addAuditEntry({
        actor_id: getState().session?.userId ?? 'system',
        entity: 'object',
        entity_id: objectId,
        action: 'move-output',
        diff: { from: fromStageId, to: toStageId }
    });
}

function updateStatus(objectId, status) {
    updateState((draft) => {
        const obj = draft.objects.find((item) => item.id === objectId);
        if (!obj) return;
        obj.status = status;
        obj.updated_at = new Date().toISOString();
        obj.history = obj.history || [];
        obj.history.push({
            id: generateId('hist'),
            event: 'status',
            meta: `Status auf ${status} geändert`,
            created_at: new Date().toISOString(),
            actor_id: draft.session?.userId ?? 'system'
        });
    });
    addAuditEntry({
        actor_id: getState().session?.userId ?? 'system',
        entity: 'object',
        entity_id: objectId,
        action: 'status-change',
        diff: { status }
    });
}

function toggleTask(objectId, taskId, done) {
    updateState((draft) => {
        const obj = draft.objects.find((item) => item.id === objectId);
        if (!obj) return;
        const task = obj.tasks.find((t) => t.id === taskId);
        if (!task) return;
        task.done = done;
        obj.updated_at = new Date().toISOString();
    });
}

function updateNotes(objectId, notes) {
    updateState((draft) => {
        const obj = draft.objects.find((item) => item.id === objectId);
        if (!obj) return;
        obj.notes = notes;
        obj.updated_at = new Date().toISOString();
    });
}

function openMoveModal() {
    const state = getState();
    const node = state.nodes.find((n) => n.id === currentNodeId);
    if (!node) return;
    const centerObjects = state.objects.filter((obj) => obj.nodeId === currentNodeId);
    if (!centerObjects.length) return;
    const targets = state.connections.filter((conn) => conn.from === currentNodeId);
    if (!targets.length) return;
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" role="dialog" aria-modal="true">
            <h2>Bulk Move · ${node.name}</h2>
            <form id="bulk-move-form" class="list-grid">
                <div class="form-field">
                    <label for="bulk-target">Ziel-Stage</label>
                    <select id="bulk-target" required>
                        <option value="">Bitte wählen</option>
                        ${targets.map((target) => `<option value="${target.to}">${state.nodes.find((n) => n.id === target.to)?.name ?? target.to}</option>`).join('')}
                    </select>
                </div>
                <fieldset class="form-field">
                    <legend>Objekte auswählen</legend>
                    ${centerObjects
                        .map((obj) => `
                            <label class="checkbox-item">
                                <input type="checkbox" value="${obj.id}" ${selectedObjectId === obj.id ? 'checked' : ''} />
                                <span>${obj.title}</span>
                            </label>`)
                        .join('')}
                </fieldset>
                <div class="modal-actions">
                    <button type="button" class="btn ghost" data-action="cancel">Abbrechen</button>
                    <button type="submit" class="btn primary">Weiterleiten</button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.remove();
    });

    modal.querySelector('#bulk-move-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.target;
        const target = form.querySelector('#bulk-target').value;
        const selected = Array.from(form.querySelectorAll('input[type="checkbox"]:checked')).map((input) => input.value);
        selected.forEach((id) => moveToOutput(id, currentNodeId, target));
        modal.remove();
    });
}

function createObject(stageId) {
    const state = getState();
    const node = state.nodes.find((n) => n.id === stageId);
    if (!node) return;
    updateState((draft) => {
        const id = generateId('obj');
        draft.objects.push({
            id,
            nodeId: stageId,
            type: 'account',
            title: `${node.name} Objekt ${draft.objects.length + 1}`,
            status: 'green',
            owner_id: draft.session?.userId ?? state.users[0].id,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            pendingInputs: [],
            pendingOutputs: [],
            fields: {},
            tasks: [],
            kpis: [],
            notes: '',
            links: [],
            attachments: [],
            history: []
        });
    });
}

function cleanup() {
    listeners.forEach(({ target, type, handler }) => target.removeEventListener(type, handler));
    listeners = [];
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    selectedObjectId = null;
    currentNodeId = null;
}
