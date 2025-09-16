const STORAGE_KEY = 'livo-state-v1';

const clone = (value) => {
    if (typeof structuredClone === 'function') {
        return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value));
};

const randomId = (prefix) => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}-${crypto.randomUUID()}`;
    }
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
};

const defaultState = {
    users: [
        { id: 'u1', name: 'Lina Vogel', email: 'lina@livo.app', role: 'Admin', password: 'livo123' },
        { id: 'u2', name: 'Finn Finance', email: 'finance@livo.app', role: 'Finance', password: 'finanz' },
        { id: 'u3', name: 'Selma Sales', email: 'sales@livo.app', role: 'Sales', password: 'pipeline' },
        { id: 'u4', name: 'Oliver Ops', email: 'ops@livo.app', role: 'Ops', password: 'delivery' },
        { id: 'u5', name: 'Hanna HR', email: 'hr@livo.app', role: 'Viewer', password: 'people' }
    ],
    session: null,
    nodes: [
        {
            id: 'sales_leads',
            name: 'Kaltakquise',
            kind: 'sales',
            lane: 'Sales',
            position: { x: 140, y: 160 },
            size: { w: 220, h: 160 },
            style: { color: '#2563eb', shape: 'oval', icon: '📞', status: 'green' },
            kpis: [
                { key: 'accounts', label: 'Accounts', type: 'count', target: 25 },
                { key: 'next_meetings', label: 'Meetings', type: 'count' }
            ],
            fields: [
                { key: 'companySize', label: 'Unternehmensgröße', required: false },
                { key: 'leadSource', label: 'Lead-Quelle', required: true }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'sales_consult',
            name: 'Beratung',
            kind: 'sales',
            lane: 'Sales',
            position: { x: 420, y: 180 },
            size: { w: 240, h: 170 },
            style: { color: '#2563eb', shape: 'rounded', icon: '🎯', status: 'yellow' },
            kpis: [
                { key: 'openDeals', label: 'Offene Deals', type: 'count' },
                { key: 'avgValue', label: 'Ø Deal', type: 'currency', currency: 'CHF' }
            ],
            fields: [
                { key: 'painPoints', label: 'Pain Points', required: false },
                { key: 'solutionFit', label: 'Solution Fit', required: false }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'sales_offer',
            name: 'Angebot',
            kind: 'sales',
            lane: 'Sales',
            position: { x: 720, y: 210 },
            size: { w: 240, h: 170 },
            style: { color: '#2563eb', shape: 'rounded', icon: '📝', status: 'yellow' },
            kpis: [
                { key: 'offersOut', label: 'Offen', type: 'count' },
                { key: 'conversion', label: 'Conversion', type: 'percent' }
            ],
            fields: [
                { key: 'proposalDate', label: 'Angebotsdatum', required: true },
                { key: 'expectedClose', label: 'Expected Close', required: false }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'ops_onboarding',
            name: 'Onboarding',
            kind: 'ops',
            lane: 'Operations',
            position: { x: 1020, y: 190 },
            size: { w: 240, h: 180 },
            style: { color: '#f97316', shape: 'rounded', icon: '🚀', status: 'green' },
            kpis: [
                { key: 'activeProjects', label: 'Aktive Projekte', type: 'count' },
                { key: 'nps', label: 'NPS', type: 'score' }
            ],
            fields: [
                { key: 'kickoffDate', label: 'Kick-off', required: true },
                { key: 'implementationPlan', label: 'Implementierungsplan', required: false }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'ops_delivery',
            name: 'Lieferung',
            kind: 'ops',
            lane: 'Operations',
            position: { x: 1320, y: 240 },
            size: { w: 240, h: 180 },
            style: { color: '#f97316', shape: 'rect', icon: '📦', status: 'green' },
            kpis: [
                { key: 'deliveries', label: 'Auslieferungen', type: 'count' },
                { key: 'sla', label: 'SLA', type: 'percent' }
            ],
            fields: [
                { key: 'logisticsPartner', label: 'Logistikpartner', required: false }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'finance_inbox',
            name: 'Finance Inbox',
            kind: 'finance',
            lane: 'Finance',
            position: { x: 420, y: 420 },
            size: { w: 230, h: 170 },
            style: { color: '#16a34a', shape: 'oval', icon: '📥', status: 'yellow' },
            kpis: [
                { key: 'documents', label: 'Belege', type: 'count' },
                { key: 'ocrConfidence', label: 'OCR', type: 'percent' }
            ],
            fields: [
                { key: 'documentType', label: 'Belegtyp', required: true }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'finance_bookkeeping',
            name: 'Buchhaltung',
            kind: 'finance',
            lane: 'Finance',
            position: { x: 720, y: 420 },
            size: { w: 260, h: 180 },
            style: { color: '#16a34a', shape: 'rounded', icon: '📊', status: 'green' },
            kpis: [
                { key: 'journalEntries', label: 'Buchungen', type: 'count' },
                { key: 'taxDue', label: 'MwSt', type: 'currency', currency: 'CHF' }
            ],
            fields: [
                { key: 'fiscalPeriod', label: 'Periode', required: true }
            ],
            created_at: '2024-03-01T09:00:00Z'
        },
        {
            id: 'hr_people',
            name: 'People Ops',
            kind: 'hr',
            lane: 'HR',
            position: { x: 180, y: 420 },
            size: { w: 230, h: 170 },
            style: { color: '#a855f7', shape: 'rounded', icon: '🧑‍🤝‍🧑', status: 'green' },
            kpis: [
                { key: 'hires', label: 'Neueinstellungen', type: 'count' },
                { key: 'retention', label: 'Retention', type: 'percent' }
            ],
            fields: [
                { key: 'role', label: 'Rolle', required: true },
                { key: 'startDate', label: 'Startdatum', required: true }
            ],
            created_at: '2024-03-01T09:00:00Z'
        }
    ],
    connections: [
        { id: 'edge-1', from: 'sales_leads', to: 'sales_consult', label: 'qualifiziert' },
        { id: 'edge-2', from: 'sales_consult', to: 'sales_offer', label: 'Angebot erstellen' },
        { id: 'edge-3', from: 'sales_offer', to: 'ops_onboarding', label: 'Projektstart' },
        { id: 'edge-4', from: 'ops_onboarding', to: 'ops_delivery', label: 'Lieferung' },
        { id: 'edge-5', from: 'sales_offer', to: 'finance_inbox', label: 'Rechnung' },
        { id: 'edge-6', from: 'finance_inbox', to: 'finance_bookkeeping', label: 'Buchen' }
    ],
    objects: [
        {
            id: 'obj-1',
            nodeId: 'sales_consult',
            type: 'account',
            title: 'Globex GmbH',
            status: 'yellow',
            owner_id: 'u3',
            created_at: '2024-03-12T10:00:00Z',
            updated_at: '2024-04-03T16:00:00Z',
            pendingInputs: [ { stageId: 'sales_consult', fromStageId: 'sales_leads' } ],
            pendingOutputs: [ { fromStageId: 'sales_consult', toStageId: 'sales_offer' } ],
            fields: {
                companySize: '120 Mitarbeitende',
                leadSource: 'Event Expo Zürich',
                painPoints: 'Daten-Silos',
                solutionFit: 'hoch'
            },
            tasks: [
                { id: 'task-1', title: 'Bedarfsanalyse abschließen', due: '2024-04-18', done: false, assignee_id: 'u3' },
                { id: 'task-2', title: 'Referenz-Call organisieren', due: '2024-04-24', done: false, assignee_id: 'u3' }
            ],
            kpis: [
                { id: 'kpi-1', label: 'Deal Value', value: 95000, unit: 'CHF' },
                { id: 'kpi-2', label: 'Gewinnchance', value: 0.65, unit: 'ratio' }
            ],
            notes: 'Globex erwartet Integrationen in zwei ERP-Systeme. Workshop am 16.04.',
            links: [
                { id: 'link-1', url: 'https://example.com/globex', label: 'CRM-Eintrag' }
            ],
            attachments: [],
            history: [
                { id: 'hist-1', event: 'created', meta: 'Lead importiert', created_at: '2024-03-12T10:00:00Z', actor_id: 'u3' },
                { id: 'hist-2', event: 'stage-move', meta: 'Von Kaltakquise nach Beratung', created_at: '2024-03-15T09:00:00Z', actor_id: 'u3' }
            ]
        },
        {
            id: 'obj-2',
            nodeId: 'sales_offer',
            type: 'account',
            title: 'Helvetic AI',
            status: 'green',
            owner_id: 'u3',
            created_at: '2024-02-05T12:00:00Z',
            updated_at: '2024-03-28T09:00:00Z',
            pendingInputs: [ { stageId: 'sales_offer', fromStageId: 'sales_consult' } ],
            pendingOutputs: [ { fromStageId: 'sales_offer', toStageId: 'ops_onboarding' }, { fromStageId: 'sales_offer', toStageId: 'finance_inbox' } ],
            fields: {
                proposalDate: '2024-03-20',
                expectedClose: '2024-04-25'
            },
            tasks: [
                { id: 'task-3', title: 'Finales Angebot senden', due: '2024-03-21', done: true, assignee_id: 'u3' },
                { id: 'task-4', title: 'Unterschrift einsammeln', due: '2024-03-28', done: true, assignee_id: 'u3' }
            ],
            kpis: [
                { id: 'kpi-3', label: 'Deal Value', value: 48000, unit: 'CHF' },
                { id: 'kpi-4', label: 'Deckungsbeitrag', value: 0.42, unit: 'ratio' }
            ],
            notes: 'Pilot mit drei Teams. Roll-out nach 6 Wochen geplant.',
            links: [ { id: 'link-2', url: 'https://example.com/angebot', label: 'Unterschriebener Vertrag' } ],
            attachments: [],
            history: [
                { id: 'hist-3', event: 'stage-move', meta: 'Angebot erstellt', created_at: '2024-03-20T08:00:00Z', actor_id: 'u3' }
            ]
        },
        {
            id: 'obj-3',
            nodeId: 'ops_onboarding',
            type: 'project',
            title: 'Helvetic AI Roll-out',
            status: 'yellow',
            owner_id: 'u4',
            created_at: '2024-03-30T08:00:00Z',
            updated_at: '2024-04-04T14:00:00Z',
            pendingInputs: [ { stageId: 'ops_onboarding', fromStageId: 'sales_offer' } ],
            pendingOutputs: [],
            fields: {
                kickoffDate: '2024-04-01',
                implementationPlan: '3-wöchiger Sprint'
            },
            tasks: [
                { id: 'task-5', title: 'Kick-off halten', due: '2024-04-01', done: true, assignee_id: 'u4' },
                { id: 'task-6', title: 'Integrationsplan bestätigen', due: '2024-04-07', done: false, assignee_id: 'u4' }
            ],
            kpis: [ { id: 'kpi-5', label: 'Status', value: 'On Track', unit: 'text' } ],
            notes: 'Benötigt Unterstützung vom Data-Team.',
            links: [],
            attachments: [],
            history: [
                { id: 'hist-4', event: 'stage-move', meta: 'Projekt gestartet', created_at: '2024-03-30T09:00:00Z', actor_id: 'u4' }
            ]
        },
        {
            id: 'obj-4',
            nodeId: 'finance_inbox',
            type: 'document',
            title: 'Rechnung 2024-001 Helvetic AI',
            status: 'yellow',
            owner_id: 'u2',
            created_at: '2024-03-22T09:00:00Z',
            updated_at: '2024-03-22T09:10:00Z',
            pendingInputs: [ { stageId: 'finance_inbox', fromStageId: 'sales_offer' } ],
            pendingOutputs: [ { fromStageId: 'finance_inbox', toStageId: 'finance_bookkeeping' } ],
            fields: {
                documentType: 'Rechnung'
            },
            tasks: [
                { id: 'task-7', title: 'Positionen kontrollieren', due: '2024-03-24', done: true, assignee_id: 'u2' }
            ],
            kpis: [
                { id: 'kpi-6', label: 'Bruttobetrag', value: 48000, unit: 'CHF' },
                { id: 'kpi-7', label: 'MwSt', value: 3696, unit: 'CHF' }
            ],
            notes: 'OCR Vorschlag akzeptiert.',
            links: [],
            attachments: [],
            history: [
                { id: 'hist-5', event: 'document-upload', meta: 'Beleg importiert', created_at: '2024-03-22T09:00:00Z', actor_id: 'u2' }
            ]
        }
    ],
    object_moves: [
        { id: 'move-1', object_id: 'obj-1', from_node_id: 'sales_leads', to_node_id: 'sales_consult', actor_id: 'u3', ts: '2024-03-15T09:00:00Z' },
        { id: 'move-2', object_id: 'obj-2', from_node_id: 'sales_consult', to_node_id: 'sales_offer', actor_id: 'u3', ts: '2024-03-20T08:00:00Z' },
        { id: 'move-3', object_id: 'obj-2', from_node_id: 'sales_offer', to_node_id: 'finance_inbox', actor_id: 'u3', ts: '2024-03-25T10:00:00Z' },
        { id: 'move-4', object_id: 'obj-2', from_node_id: 'sales_offer', to_node_id: 'ops_onboarding', actor_id: 'u4', ts: '2024-03-30T09:00:00Z' }
    ],
    accounts_gl: [
        { id: 'acc-1000', name: 'Kasse', code: '1000', type: 'Asset' },
        { id: 'acc-1020', name: 'Bank', code: '1020', type: 'Asset' },
        { id: 'acc-1100', name: 'Forderungen L+L', code: '1100', type: 'Asset' },
        { id: 'acc-2000', name: 'Verbindlichkeiten L+L', code: '2000', type: 'Liability' },
        { id: 'acc-3200', name: 'Umsatzerlöse', code: '3200', type: 'Revenue' },
        { id: 'acc-4000', name: 'Aufwand Allgemein', code: '4000', type: 'Expense' },
        { id: 'acc-2201', name: 'MwSt Abrechnung', code: '2201', type: 'Liability' }
    ],
    tax_rates: [
        { id: 'tax-standard', name: 'Normalsatz', rate: 0.077, valid_from: '2024-01-01', valid_to: null },
        { id: 'tax-reduced', name: 'Reduziert', rate: 0.025, valid_from: '2024-01-01', valid_to: null }
    ],
    bank_transactions: [
        { id: 'tx-1', date: '2024-04-05', amount: 48000, currency: 'CHF', counterparty: 'Helvetic AI', memo: 'Rechnung 2024-001', imported_ref: 'import-2024-04', matched_document_id: null },
        { id: 'tx-2', date: '2024-04-06', amount: -820, currency: 'CHF', counterparty: 'SBB', memo: 'Reisespesen', imported_ref: 'import-2024-04', matched_document_id: null }
    ],
    documents: [
        {
            id: 'doc-1',
            file_name: 'Rechnung_2024-001.pdf',
            file_url: '',
            ocr_json: { vendor: 'Helvetic AI', amount: 48000, tax: 3696, date: '2024-03-22' },
            vendor: 'Helvetic AI',
            date: '2024-03-22',
            amount_gross: 48000,
            tax_rate_id: 'tax-standard',
            status: 'offen',
            category: 'Erlöse',
            linked_object_id: 'obj-2'
        },
        {
            id: 'doc-2',
            file_name: 'Taxi_Zurich.pdf',
            file_url: '',
            ocr_json: { vendor: 'Uber', amount: 82, tax: 6.31, date: '2024-03-28' },
            vendor: 'Uber',
            date: '2024-03-28',
            amount_gross: 82,
            tax_rate_id: 'tax-reduced',
            status: 'offen',
            category: 'Reiseaufwand',
            linked_object_id: null
        }
    ],
    postings: [
        {
            id: 'post-1',
            date: '2024-03-22',
            debit_account_id: 'acc-1100',
            credit_account_id: 'acc-3200',
            amount: 48000,
            tax_amount: 3696,
            doc_id: 'doc-1',
            object_id: 'obj-2'
        }
    ],
    ar_open: [
        { id: 'ar-1', object_id: 'obj-2', amount: 48000, due: '2024-04-30', status: 'offen' }
    ],
    ap_open: [
        { id: 'ap-1', vendor: 'Uber', amount: 82, due: '2024-04-10', status: 'offen', doc_id: 'doc-2' }
    ],
    payments: [],
    period_locks: [
        { id: 'lock-1', period_from: '2024-01-01', period_to: '2024-01-31', locked_at: '2024-02-10T12:00:00Z', locked_by: 'u2' }
    ],
    audit_log: [
        { id: 'audit-1', actor_id: 'u3', entity: 'object', entity_id: 'obj-2', action: 'stage-move', diff: { from: 'sales_consult', to: 'sales_offer' }, ts: '2024-03-20T08:05:00Z' },
        { id: 'audit-2', actor_id: 'u2', entity: 'document', entity_id: 'doc-1', action: 'ocr-reviewed', diff: { status: 'bestätigt' }, ts: '2024-03-22T09:12:00Z' }
    ],
    diagram_settings: {
        snapToGrid: true,
        gridSize: 20,
        zoom: 1,
        pan: { x: 0, y: 0 },
        mode: 'use'
    }
};

let state = loadState();
const subscribers = new Set();

function loadState() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return { ...defaultState, ...parsed };
        }
    } catch (err) {
        console.warn('Konnte gespeicherten Zustand nicht laden', err);
    }
    return clone(defaultState);
}

function persist() {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
        console.warn('Speichern in LocalStorage nicht möglich', err);
    }
}

export function getState() {
    return state;
}

export function resetState() {
    state = clone(defaultState);
    persist();
    notify();
}

export function saveState() {
    persist();
}

export function updateState(updater, { skipPersist = false } = {}) {
    const before = clone(state);
    updater(state);
    if (!skipPersist) {
        persist();
    }
    notify();
    return { before, after: clone(state) };
}

export function subscribe(callback) {
    subscribers.add(callback);
    return () => subscribers.delete(callback);
}

function notify() {
    subscribers.forEach((fn) => fn(state));
}

export function addAuditEntry(entry) {
    updateState((draft) => {
        draft.audit_log.unshift({
            id: randomId('audit'),
            ...entry,
            ts: entry.ts || new Date().toISOString()
        });
    });
}

export function recordSession(session) {
    updateState((draft) => {
        draft.session = session;
    });
}

export function getDefaultState() {
    return clone(defaultState);
}
