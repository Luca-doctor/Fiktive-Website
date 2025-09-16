import { getState, subscribe, updateState } from '../state.js';
import { debounce, formatCurrency, sumBy, clamp } from '../utils.js';

let unsubscribe;
let listeners = [];
let diagramPlane;
let diagramSvg;
let canvas;
let zoomSlider;
let modeButtons;
let history = [];
let future = [];
let currentMode = 'use';
let pan = { x: 0, y: 0 };
let zoom = 1;
const autosaveLayout = debounce(saveLayout, 300);

export function renderDashboard() {
    cleanup();
    const container = document.getElementById('view-container');
    const { diagram_settings } = getState();
    zoom = diagram_settings.zoom || 1;
    pan = diagram_settings.pan || { x: 0, y: 0 };
    currentMode = diagram_settings.mode || 'use';

    container.innerHTML = `
        <section class="section-title">
            <div>
                <h2>Unternehmensfluss · Overview</h2>
                <p class="subtitle">Visualisiere Sales, Operations, Finance und HR in einem vernetzten Business-OS.</p>
            </div>
            <div class="toolbar" role="group" aria-label="Diagrammmodus">
                <button class="btn ${currentMode === 'use' ? 'active' : ''}" data-mode="use">Use</button>
                <button class="btn ${currentMode === 'edit' ? 'active' : ''}" data-mode="edit">Edit</button>
            </div>
        </section>
        <div class="diagram-wrapper">
            <div class="diagram-toolbar">
                <button class="btn ghost" data-action="undo" title="Undo">⟲</button>
                <button class="btn ghost" data-action="redo" title="Redo">⟳</button>
                <button class="btn ghost" data-action="fit" title="Fit to Screen">🖼️</button>
            </div>
            <div class="diagram-canvas" id="diagram-canvas">
                <div class="swimlanes">
                    ${['Sales', 'Operations', 'Finance', 'HR']
                        .map((lane) => `<div class="swimlane"><span>${lane}</span></div>`)
                        .join('')}
                </div>
                <svg class="diagram-svg" id="diagram-svg" aria-hidden="true">
                    <defs>
                        <marker id="arrow" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto" markerUnits="strokeWidth">
                            <path d="M0,0 L10,5 L0,10 z" fill="rgba(148, 163, 184, 0.95)" />
                        </marker>
                    </defs>
                </svg>
                <div class="diagram-plane" id="diagram-plane"></div>
            </div>
            <div class="diagram-controls">
                <button data-action="zoom-out" aria-label="Zoom Out">-</button>
                <input type="range" min="0.4" max="1.8" step="0.1" value="${zoom}" class="zoom-slider" aria-label="Zoom" />
                <button data-action="zoom-in" aria-label="Zoom In">+</button>
                <button data-action="reset-pan" aria-label="Reset Pan">Zentrieren</button>
            </div>
        </div>
        <section class="card">
            <div class="flex-between">
                <h3>KPIs & Live-Daten</h3>
                <span class="chip">Realtime Cache</span>
            </div>
            <div class="kpi-grid" id="kpi-grid"></div>
        </section>
    `;

    diagramPlane = container.querySelector('#diagram-plane');
    diagramSvg = container.querySelector('#diagram-svg');
    canvas = container.querySelector('#diagram-canvas');
    zoomSlider = container.querySelector('.zoom-slider');
    modeButtons = container.querySelectorAll('.toolbar .btn');

    renderNodes();
    renderKPIs();
    applyTransform();
    bindControls();

    unsubscribe = subscribe(() => {
        renderNodes();
        renderKPIs();
    });

    attachGlobalListeners();
}

function renderNodes() {
    const { nodes, connections, objects } = getState();
    diagramPlane.innerHTML = '';
    const fragment = document.createDocumentFragment();

    nodes.forEach((node) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'bubble';
        el.dataset.id = node.id;
        el.dataset.shape = node.style.shape || 'oval';
        el.style.left = `${node.position.x}px`;
        el.style.top = `${node.position.y}px`;
        el.style.width = `${node.size.w}px`;
        el.style.height = `${node.size.h}px`;
        el.style.borderColor = `${node.style.color}50`;
        el.style.background = `linear-gradient(135deg, ${node.style.color}26, rgba(15,23,42,0.92))`;
        el.setAttribute('aria-label', `${node.name} – ${node.lane}`);
        el.innerHTML = getBubbleContent(node, objects);
        el.addEventListener('click', (event) => {
            if (currentMode === 'edit') return;
            event.preventDefault();
            window.navigateTo(`#/node/${node.id}`);
        });
        el.addEventListener('mouseenter', () => highlightConnections(node.id));
        el.addEventListener('mouseleave', () => clearHighlights());
        fragment.appendChild(el);
        initInteractions(el, node);
    });

    diagramPlane.appendChild(fragment);
    drawConnections(nodes, connections);
}

function getBubbleContent(node, objects) {
    const nodeObjects = objects.filter((obj) => obj.nodeId === node.id);
    const totalValue = sumBy(nodeObjects, (obj) => {
        const kpi = obj.kpis?.find((k) => k.label.includes('Deal Value') || k.label.includes('Bruttobetrag'));
        return kpi ? Number(kpi.value) : 0;
    });
    const badgeClass = node.style.status ? `badge ${node.style.status}` : '';
    return `
        <div class="bubble-header">
            <span class="bubble-icon">${node.style.icon || '⬤'}</span>
            <span class="${badgeClass}">${node.style.status?.toUpperCase() || 'OK'}</span>
        </div>
        <div>
            <h3>${node.name}</h3>
            <p class="bubble-lane">${node.lane}</p>
        </div>
        <div class="kpi-row">
            <span class="kpi-pill">${nodeObjects.length} in Stage</span>
            <span class="kpi-pill">${formatCurrency(totalValue)}</span>
        </div>
    `;
}

function drawConnections(nodes, connections) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    diagramSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    diagramSvg.innerHTML = `
        <defs>
            <marker id="arrow" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L10,5 L0,10 z" fill="rgba(148, 163, 184, 0.95)" />
            </marker>
        </defs>
    `;
    const fragment = document.createDocumentFragment();
    connections.forEach((connection) => {
        const fromNode = nodes.find((n) => n.id === connection.from);
        const toNode = nodes.find((n) => n.id === connection.to);
        if (!fromNode || !toNode) return;
        const { from, to } = computeConnectorPoints(fromNode, toNode);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M${from.x},${from.y} C ${from.x + 80},${from.y} ${to.x - 80},${to.y} ${to.x},${to.y}`);
        path.setAttribute('stroke', 'rgba(148, 163, 184, 0.75)');
        path.setAttribute('stroke-width', '2.2');
        path.setAttribute('fill', 'none');
        path.setAttribute('marker-end', 'url(#arrow)');
        path.dataset.from = connection.from;
        path.dataset.to = connection.to;
        fragment.appendChild(path);

        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        const labelX = (from.x + to.x) / 2;
        const labelY = (from.y + to.y) / 2 - 8;
        label.setAttribute('x', labelX);
        label.setAttribute('y', labelY);
        label.textContent = connection.label;
        label.setAttribute('class', 'connector-label');
        fragment.appendChild(label);
    });
    diagramSvg.appendChild(fragment);
}

function computeConnectorPoints(fromNode, toNode) {
    const from = {
        x: fromNode.position.x + fromNode.size.w,
        y: fromNode.position.y + fromNode.size.h / 2
    };
    const to = {
        x: toNode.position.x,
        y: toNode.position.y + toNode.size.h / 2
    };
    return { from, to };
}

function initInteractions(el, node) {
    if (!window.interact) return;
    const { diagram_settings } = getState();
    const snapSize = diagram_settings.gridSize || 20;
    const draggable = window.interact(el).draggable({
        inertia: false,
        listeners: {
            start: () => pushHistory(),
            move(event) {
                if (currentMode !== 'edit') return;
                const x = (parseFloat(el.dataset.x) || node.position.x) + event.dx / zoom;
                const y = (parseFloat(el.dataset.y) || node.position.y) + event.dy / zoom;
                const snappedX = diagram_settings.snapToGrid ? Math.round(x / snapSize) * snapSize : x;
                const snappedY = diagram_settings.snapToGrid ? Math.round(y / snapSize) * snapSize : y;
                el.dataset.x = snappedX;
                el.dataset.y = snappedY;
                el.style.left = `${snappedX}px`;
                el.style.top = `${snappedY}px`;
                drawConnections(getState().nodes, getState().connections);
            },
            end: () => {
                if (currentMode !== 'edit') return;
                const x = Number(el.dataset.x ?? node.position.x);
                const y = Number(el.dataset.y ?? node.position.y);
                updateState((draft) => {
                    const target = draft.nodes.find((n) => n.id === node.id);
                    if (target) {
                        target.position.x = x;
                        target.position.y = y;
                    }
                });
                autosaveLayout();
            }
        }
    });

    draggable.draggable({ enabled: currentMode === 'edit' });

    const resizable = window.interact(el).resizable({
        edges: { left: false, right: true, bottom: true, top: false },
        inertia: false,
        listeners: {
            start: () => pushHistory(),
            move(event) {
                if (currentMode !== 'edit') return;
                const width = Math.max(180, event.rect.width / zoom);
                const height = Math.max(120, event.rect.height / zoom);
                el.style.width = `${width}px`;
                el.style.height = `${height}px`;
                drawConnections(getState().nodes, getState().connections);
            },
            end: (event) => {
                if (currentMode !== 'edit') return;
                const width = Math.max(180, event.rect.width / zoom);
                const height = Math.max(120, event.rect.height / zoom);
                updateState((draft) => {
                    const target = draft.nodes.find((n) => n.id === node.id);
                    if (target) {
                        target.size.w = width;
                        target.size.h = height;
                    }
                });
                autosaveLayout();
            }
        }
    });
    resizable.resizable({ enabled: currentMode === 'edit' });
}

function bindControls() {
    modeButtons.forEach((btn) => {
        const mode = btn.dataset.mode;
        btn.addEventListener('click', () => setMode(mode));
    });

    const controlButtons = document.querySelectorAll('.diagram-toolbar .btn');
    controlButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const action = btn.dataset.action;
            if (action === 'undo') undo();
            if (action === 'redo') redo();
            if (action === 'fit') fitToScreen();
        });
    });

    const bottomControls = document.querySelectorAll('.diagram-controls button');
    bottomControls.forEach((btn) => {
        btn.addEventListener('click', () => handleBottomAction(btn.dataset.action));
    });

    zoomSlider.addEventListener('input', (event) => {
        zoom = Number(event.target.value);
        applyTransform();
        updateDiagramSettings();
    });

    let panStart;
    const startPan = (event) => {
        if (event.target.closest('.bubble')) return;
        event.preventDefault();
        canvas.style.cursor = 'grabbing';
        panStart = { x: event.clientX - pan.x, y: event.clientY - pan.y };
        window.addEventListener('pointermove', onPanMove);
        window.addEventListener('pointerup', stopPan, { once: true });
    };

    const onPanMove = (event) => {
        pan.x = event.clientX - panStart.x;
        pan.y = event.clientY - panStart.y;
        applyTransform();
    };

    const stopPan = () => {
        canvas.style.cursor = 'grab';
        window.removeEventListener('pointermove', onPanMove);
        updateDiagramSettings();
    };

    canvas.addEventListener('pointerdown', startPan);
    listeners.push({ target: canvas, type: 'pointerdown', handler: startPan });
}

function handleBottomAction(action) {
    if (action === 'zoom-out') {
        zoom = clamp(zoom - 0.1, 0.4, 1.8);
        zoomSlider.value = zoom;
        applyTransform();
    }
    if (action === 'zoom-in') {
        zoom = clamp(zoom + 0.1, 0.4, 1.8);
        zoomSlider.value = zoom;
        applyTransform();
    }
    if (action === 'reset-pan') {
        pan = { x: 0, y: 0 };
        applyTransform();
    }
    updateDiagramSettings();
}

function applyTransform() {
    const transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
    diagramPlane.style.transform = transform;
    diagramSvg.style.transform = transform;
}

function setMode(mode) {
    currentMode = mode;
    modeButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.mode === mode));
    updateState((draft) => {
        draft.diagram_settings.mode = mode;
    });
    if (window.interact) {
        document.querySelectorAll('.bubble').forEach((bubble) => {
            window.interact(bubble).draggable({ enabled: mode === 'edit' });
            window.interact(bubble).resizable({ enabled: mode === 'edit' });
        });
    }
}

function pushHistory() {
    const { nodes } = getState();
    history.push(nodes.map((node) => ({ id: node.id, position: { ...node.position }, size: { ...node.size } })));
    if (history.length > 25) history.shift();
    future = [];
}

function undo() {
    if (!history.length) return;
    const last = history.pop();
    const snapshot = getState().nodes.map((node) => ({ id: node.id, position: { ...node.position }, size: { ...node.size } }));
    future.push(snapshot);
    updateState((draft) => {
        last.forEach((item) => {
            const node = draft.nodes.find((n) => n.id === item.id);
            if (node) {
                node.position = { ...item.position };
                node.size = { ...item.size };
            }
        });
    });
    renderNodes();
}

function redo() {
    if (!future.length) return;
    const next = future.pop();
    pushHistory();
    updateState((draft) => {
        next.forEach((item) => {
            const node = draft.nodes.find((n) => n.id === item.id);
            if (node) {
                node.position = { ...item.position };
                node.size = { ...item.size };
            }
        });
    });
    renderNodes();
}

function fitToScreen() {
    const { nodes } = getState();
    if (!nodes.length) return;
    const rects = nodes.map((node) => ({
        left: node.position.x,
        top: node.position.y,
        right: node.position.x + node.size.w,
        bottom: node.position.y + node.size.h
    }));
    const bounds = {
        left: Math.min(...rects.map((r) => r.left)),
        top: Math.min(...rects.map((r) => r.top)),
        right: Math.max(...rects.map((r) => r.right)),
        bottom: Math.max(...rects.map((r) => r.bottom))
    };
    const canvasRect = canvas.getBoundingClientRect();
    const width = bounds.right - bounds.left;
    const height = bounds.bottom - bounds.top;
    const scaleX = (canvasRect.width - 160) / width;
    const scaleY = (canvasRect.height - 160) / height;
    zoom = clamp(Math.min(scaleX, scaleY), 0.4, 1.8);
    pan = {
        x: canvasRect.width / 2 - (bounds.left + width / 2) * zoom,
        y: canvasRect.height / 2 - (bounds.top + height / 2) * zoom
    };
    zoomSlider.value = zoom;
    applyTransform();
    updateDiagramSettings();
}

function updateDiagramSettings() {
    updateState((draft) => {
        draft.diagram_settings.zoom = zoom;
        draft.diagram_settings.pan = pan;
    });
}

function saveLayout() {
    updateState(() => {});
}

function renderKPIs() {
    const { nodes, objects, ar_open, ap_open } = getState();
    const grid = document.getElementById('kpi-grid');
    if (!grid) return;
    grid.innerHTML = nodes
        .map((node) => {
            const relevant = objects.filter((obj) => obj.nodeId === node.id);
            const openTasks = relevant.reduce((acc, obj) => acc + obj.tasks.filter((task) => !task.done).length, 0);
            const totalValue = sumBy(relevant, (obj) => {
                const kpi = obj.kpis?.find((k) => k.label.includes('Deal Value') || k.label.includes('Bruttobetrag'));
                return kpi ? Number(kpi.value) : 0;
            });
            return `
                <div class="mini-card">
                    <div class="mini-card-header">
                        <span class="dot" style="background:${node.style.color}"></span>
                        <span class="title">${node.name}</span>
                    </div>
                    <div class="mini-card-body">
                        <span class="metric">${relevant.length} Objekte</span>
                        <span class="metric">${openTasks} offene Tasks</span>
                        <span class="metric">${formatCurrency(totalValue)}</span>
                    </div>
                </div>
            `;
        })
        .join('');

    const financeSummary = document.createElement('div');
    const totalAR = sumBy(ar_open, (item) => (item.status !== 'bezahlt' ? item.amount : 0));
    const totalAP = sumBy(ap_open, (item) => (item.status !== 'bezahlt' ? item.amount : 0));
    financeSummary.className = 'mini-card finance-summary';
    financeSummary.innerHTML = `
        <div class="mini-card-header">
            <span class="dot" style="background:var(--accent-finance)"></span>
            <span class="title">Liquidität</span>
        </div>
        <div class="mini-card-body">
            <span class="metric">AR offen: ${formatCurrency(totalAR)}</span>
            <span class="metric">AP offen: ${formatCurrency(totalAP)}</span>
            <span class="metric">Netto: ${formatCurrency(totalAR - totalAP)}</span>
        </div>
    `;
    grid.appendChild(financeSummary);
}

function highlightConnections(nodeId) {
    document.querySelectorAll('.bubble').forEach((bubble) => bubble.classList.remove('highlight'));
    const { connections } = getState();
    const related = connections.filter((conn) => conn.from === nodeId || conn.to === nodeId);
    related.forEach((conn) => {
        const from = document.querySelector(`.bubble[data-id="${conn.from}"]`);
        const to = document.querySelector(`.bubble[data-id="${conn.to}"]`);
        from?.classList.add('highlight');
        to?.classList.add('highlight');
    });
}

function clearHighlights() {
    document.querySelectorAll('.bubble').forEach((bubble) => bubble.classList.remove('highlight'));
}

function attachGlobalListeners() {
    const onToggle = () => {
        setMode(currentMode === 'edit' ? 'use' : 'edit');
    };
    const onFit = () => fitToScreen();
    window.addEventListener('toggle-edit-mode', onToggle);
    window.addEventListener('fit-diagram', onFit);
    listeners.push({ target: window, type: 'toggle-edit-mode', handler: onToggle });
    listeners.push({ target: window, type: 'fit-diagram', handler: onFit });
}

function cleanup() {
    listeners.forEach(({ target, type, handler }) => target.removeEventListener(type, handler));
    listeners = [];
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    history = [];
    future = [];
}
