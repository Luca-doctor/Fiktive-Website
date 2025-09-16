import { addAuditEntry, getState, subscribe, updateState } from '../state.js';
import { downloadFile, formatCurrency, formatDate, generateId, sumBy, toCSV } from '../utils.js';

let unsubscribe;
let listeners = [];

export function renderFinance() {
    cleanup();
    const container = document.getElementById('view-container');
    const state = getState();
    const totalCash = sumBy(state.bank_transactions, (tx) => tx.amount);
    const totalAR = sumBy(state.ar_open, (item) => (item.status !== 'bezahlt' ? item.amount : 0));
    const totalAP = sumBy(state.ap_open, (item) => (item.status !== 'bezahlt' ? item.amount : 0));

    container.innerHTML = `
        <section class="section-title">
            <div>
                <h2>Finance Hub</h2>
                <p class="subtitle">Automatisierte Buchhaltung, Bankabgleich und MwSt-Auswertung im LIVO Finance Cockpit.</p>
            </div>
            <div class="toolbar">
                <button class="btn ghost" data-action="journal-export">Journal Export</button>
                <button class="btn ghost" data-action="reset-finance">Demo reset</button>
            </div>
        </section>
        <section class="finance-grid">
            <div class="card finance-card" id="cash-card">
                <h3>Liquidität</h3>
                <p class="metric">Bank & Cash: <strong>${formatCurrency(totalCash)}</strong></p>
                <p class="metric">AR offen: ${formatCurrency(totalAR)}</p>
                <p class="metric">AP offen: ${formatCurrency(totalAP)}</p>
            </div>
            <div class="card finance-card" id="tax-card">
                <h3>MwSt Übersicht</h3>
                <div id="tax-summary"></div>
            </div>
            <div class="card finance-card" id="lock-card">
                <h3>Perioden</h3>
                <ul id="period-locks" class="history-list"></ul>
            </div>
        </section>
        <section class="finance-grid">
            <div class="card finance-card" id="accounts-card">
                <div class="flex-between">
                    <h3>Kontenplan</h3>
                    <button class="btn ghost" data-action="add-account">Konto anlegen</button>
                </div>
                <div class="table-scroll">
                    <table class="table" id="accounts-table">
                        <thead><tr><th>Code</th><th>Name</th><th>Typ</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card finance-card" id="tax-card-list">
                <div class="flex-between">
                    <h3>Steuersätze</h3>
                    <button class="btn ghost" data-action="add-tax">Satz hinzufügen</button>
                </div>
                <div class="table-scroll">
                    <table class="table" id="tax-table">
                        <thead><tr><th>Name</th><th>Satz</th><th>Gültig ab</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card finance-card" id="import-card">
                <h3>Bank CSV Import</h3>
                <p class="meta">CSV mit Spalten: Datum, Betrag, Währung, Gegenpartei, Vermerk</p>
                <input type="file" id="bank-file" accept=".csv" />
                <div class="dropzone" id="bank-drop">Datei hierher ziehen</div>
            </div>
        </section>
        <section class="finance-grid">
            <div class="card finance-card" id="bank-card">
                <h3>Banktransaktionen</h3>
                <div class="table-scroll">
                    <table class="table" id="bank-table">
                        <thead><tr><th>Datum</th><th>Gegenpartei</th><th>Betrag</th><th>Memo</th><th>Beleg</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card finance-card" id="documents-card">
                <h3>Beleg-Inbox</h3>
                <div class="dropzone" id="document-drop">PDF/JPG ablegen oder klicken</div>
                <div class="table-scroll">
                    <table class="table" id="documents-table">
                        <thead><tr><th>Datum</th><th>Lieferant</th><th>Betrag</th><th>Status</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </section>
        <section class="finance-grid">
            <div class="card finance-card" id="ar-card">
                <h3>Forderungen (AR)</h3>
                <div class="table-scroll">
                    <table class="table" id="ar-table">
                        <thead><tr><th>Objekt</th><th>Fällig</th><th>Offen</th><th>Status</th><th>Aktion</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card finance-card" id="ap-card">
                <h3>Verbindlichkeiten (AP)</h3>
                <div class="table-scroll">
                    <table class="table" id="ap-table">
                        <thead><tr><th>Lieferant</th><th>Fällig</th><th>Offen</th><th>Status</th><th>Aktion</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="card finance-card" id="journal-card">
                <h3>Journalbuchungen</h3>
                <div class="table-scroll">
                    <table class="table" id="journal-table">
                        <thead><tr><th>Datum</th><th>Soll</th><th>Haben</th><th>Betrag</th><th>Beleg</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </section>
    `;

    renderAccounts();
    renderTaxes();
    renderBankTransactions();
    renderDocuments();
    renderTaxSummary();
    renderOpos();
    renderJournal();
    renderLocks();

    const fileInput = document.getElementById('bank-file');
    fileInput.addEventListener('change', handleBankFile);
    const bankDrop = document.getElementById('bank-drop');
    setupDropzone(bankDrop, handleBankFiles);

    const docDrop = document.getElementById('document-drop');
    setupDropzone(docDrop, handleDocumentFiles);
    docDrop.addEventListener('click', () => {
        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = '.pdf,.jpg,.jpeg,.png';
        picker.multiple = true;
        picker.addEventListener('change', (event) => handleDocumentFiles(event.target.files));
        picker.click();
    });

    container.querySelector('[data-action="journal-export"]').addEventListener('click', exportJournal);
    container.querySelector('[data-action="reset-finance"]').addEventListener('click', resetFinanceData);
    container.querySelector('[data-action="add-account"]').addEventListener('click', addAccountPrompt);
    container.querySelector('[data-action="add-tax"]').addEventListener('click', addTaxPrompt);

    unsubscribe = subscribe(() => {
        renderAccounts();
        renderTaxes();
        renderBankTransactions();
        renderDocuments();
        renderTaxSummary();
        renderOpos();
        renderJournal();
        renderLocks();
    });
}

function renderAccounts() {
    const tbody = document.querySelector('#accounts-table tbody');
    if (!tbody) return;
    const { accounts_gl } = getState();
    tbody.innerHTML = accounts_gl
        .map((acc) => `<tr><td>${acc.code}</td><td>${acc.name}</td><td>${acc.type}</td></tr>`)
        .join('');
}

function renderTaxes() {
    const tbody = document.querySelector('#tax-table tbody');
    if (!tbody) return;
    const { tax_rates } = getState();
    tbody.innerHTML = tax_rates
        .map((tax) => `<tr><td>${tax.name}</td><td>${(tax.rate * 100).toFixed(1)} %</td><td>${formatDate(tax.valid_from)}</td></tr>`)
        .join('');
}

function renderBankTransactions() {
    const tbody = document.querySelector('#bank-table tbody');
    if (!tbody) return;
    const state = getState();
    tbody.innerHTML = state.bank_transactions
        .map((tx) => {
            const docOptions = ['<option value="">—</option>']
                .concat(state.documents.map((doc) => `<option value="${doc.id}" ${doc.id === tx.matched_document_id ? 'selected' : ''}>${doc.file_name}</option>`))
                .join('');
            return `
                <tr>
                    <td>${formatDate(tx.date)}</td>
                    <td>${tx.counterparty}</td>
                    <td>${formatCurrency(tx.amount)}</td>
                    <td>${tx.memo}</td>
                    <td>
                        <select data-tx="${tx.id}">
                            ${docOptions}
                        </select>
                    </td>
                </tr>
            `;
        })
        .join('');

    tbody.querySelectorAll('select').forEach((select) => {
        select.addEventListener('change', () => matchTransaction(select.dataset.tx, select.value || null));
    });
}

function renderDocuments() {
    const tbody = document.querySelector('#documents-table tbody');
    if (!tbody) return;
    const { documents } = getState();
    tbody.innerHTML = documents
        .map((doc) => `<tr><td>${formatDate(doc.date)}</td><td>${doc.vendor}</td><td>${formatCurrency(doc.amount_gross)}</td><td>${doc.status}</td></tr>`)
        .join('');
}

function renderTaxSummary() {
    const container = document.getElementById('tax-summary');
    if (!container) return;
    const { postings } = getState();
    const collected = sumBy(postings, (p) => (p.amount > 0 ? p.tax_amount || 0 : 0));
    const deductible = sumBy(postings, (p) => (p.amount < 0 ? p.tax_amount || 0 : 0));
    container.innerHTML = `
        <p class="metric">Umsatzsteuer: <strong>${formatCurrency(collected)}</strong></p>
        <p class="metric">Vorsteuer: ${formatCurrency(Math.abs(deductible))}</p>
        <p class="metric">Zahllast: ${formatCurrency(collected - Math.abs(deductible))}</p>
    `;
}

function renderOpos() {
    const state = getState();
    const arBody = document.querySelector('#ar-table tbody');
    const apBody = document.querySelector('#ap-table tbody');
    if (arBody) {
        arBody.innerHTML = state.ar_open
            .map((ar) => {
                const object = state.objects.find((obj) => obj.id === ar.object_id);
                return `
                    <tr>
                        <td>${object?.title ?? ar.object_id}</td>
                        <td>${formatDate(ar.due)}</td>
                        <td>${formatCurrency(ar.amount)}</td>
                        <td>${ar.status}</td>
                        <td><button class="btn ghost" data-action="settle-ar" data-id="${ar.id}" ${ar.status === 'bezahlt' ? 'disabled' : ''}>Ausgleichen</button></td>
                    </tr>
                `;
            })
            .join('');
        arBody.querySelectorAll('[data-action="settle-ar"]').forEach((btn) => btn.addEventListener('click', () => settleAR(btn.dataset.id)));
    }
    if (apBody) {
        apBody.innerHTML = state.ap_open
            .map((ap) => `
                <tr>
                    <td>${ap.vendor}</td>
                    <td>${formatDate(ap.due)}</td>
                    <td>${formatCurrency(ap.amount)}</td>
                    <td>${ap.status}</td>
                    <td><button class="btn ghost" data-action="settle-ap" data-id="${ap.id}" ${ap.status === 'bezahlt' ? 'disabled' : ''}>Bezahlt</button></td>
                </tr>
            `)
            .join('');
        apBody.querySelectorAll('[data-action="settle-ap"]').forEach((btn) => btn.addEventListener('click', () => settleAP(btn.dataset.id)));
    }
}

function renderJournal() {
    const tbody = document.querySelector('#journal-table tbody');
    if (!tbody) return;
    const state = getState();
    tbody.innerHTML = state.postings
        .map((posting) => {
            const debit = state.accounts_gl.find((acc) => acc.id === posting.debit_account_id);
            const credit = state.accounts_gl.find((acc) => acc.id === posting.credit_account_id);
            const document = state.documents.find((doc) => doc.id === posting.doc_id);
            return `<tr><td>${formatDate(posting.date)}</td><td>${debit?.name ?? posting.debit_account_id}</td><td>${credit?.name ?? posting.credit_account_id}</td><td>${formatCurrency(posting.amount)}</td><td>${document?.file_name ?? '—'}</td></tr>`;
        })
        .join('');
}

function renderLocks() {
    const list = document.getElementById('period-locks');
    if (!list) return;
    const { period_locks } = getState();
    list.innerHTML = period_locks
        .map((lock) => `<li>${formatDate(lock.period_from)} – ${formatDate(lock.period_to)} · abgeschlossen von ${lock.locked_by}</li>`)
        .join('');
}

function matchTransaction(txId, docId) {
    updateState((draft) => {
        const tx = draft.bank_transactions.find((item) => item.id === txId);
        if (!tx) return;
        tx.matched_document_id = docId;
        if (!docId) return;
        const doc = draft.documents.find((item) => item.id === docId);
        if (!doc) return;
        const amount = tx.amount;
        const isIncoming = amount >= 0;
        const paymentId = generateId('pay');
        draft.payments.push({
            id: paymentId,
            date: tx.date,
            amount,
            bank_tx_id: tx.id,
            ar_id: null,
            ap_id: null
        });
        if (isIncoming && doc.linked_object_id) {
            const ar = draft.ar_open.find((entry) => entry.object_id === doc.linked_object_id);
            if (ar) {
                ar.status = 'bezahlt';
                draft.payments[draft.payments.length - 1].ar_id = ar.id;
            }
            draft.postings.push({
                id: generateId('post'),
                date: tx.date,
                debit_account_id: 'acc-1020',
                credit_account_id: 'acc-1100',
                amount,
                tax_amount: 0,
                doc_id: doc.id,
                object_id: doc.linked_object_id
            });
        } else {
            const ap = draft.ap_open.find((entry) => entry.doc_id === doc.id);
            if (ap) {
                ap.status = 'bezahlt';
                draft.payments[draft.payments.length - 1].ap_id = ap.id;
            }
            draft.postings.push({
                id: generateId('post'),
                date: tx.date,
                debit_account_id: 'acc-2000',
                credit_account_id: 'acc-1020',
                amount: Math.abs(amount),
                tax_amount: 0,
                doc_id: doc.id,
                object_id: doc.linked_object_id
            });
        }
    });
    addAuditEntry({
        actor_id: getState().session?.userId ?? 'system',
        entity: 'bank_transaction',
        entity_id: txId,
        action: 'matched',
        diff: { docId }
    });
}

function settleAR(arId) {
    updateState((draft) => {
        const entry = draft.ar_open.find((item) => item.id === arId);
        if (!entry) return;
        entry.status = 'bezahlt';
    });
}

function settleAP(apId) {
    updateState((draft) => {
        const entry = draft.ap_open.find((item) => item.id === apId);
        if (!entry) return;
        entry.status = 'bezahlt';
    });
}

function exportJournal() {
    const state = getState();
    const csv = toCSV(state.postings, [
        { label: 'Datum', accessor: (row) => formatDate(row.date) },
        { label: 'Soll', accessor: (row) => state.accounts_gl.find((acc) => acc.id === row.debit_account_id)?.code ?? row.debit_account_id },
        { label: 'Haben', accessor: (row) => state.accounts_gl.find((acc) => acc.id === row.credit_account_id)?.code ?? row.credit_account_id },
        { label: 'Betrag', accessor: (row) => row.amount },
        { label: 'MwSt', accessor: (row) => row.tax_amount },
        { label: 'Beleg', accessor: (row) => state.documents.find((doc) => doc.id === row.doc_id)?.file_name ?? '' }
    ]);
    downloadFile(`journal-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}

function resetFinanceData() {
    if (!confirm('Finance Daten auf Seed zurücksetzen?')) return;
    window.localStorage.removeItem('livo-state-v1');
    window.location.reload();
}

function addAccountPrompt() {
    const name = prompt('Kontoname');
    if (!name) return;
    const code = prompt('Kontocode');
    if (!code) return;
    const type = prompt('Typ (Asset/Liability/Revenue/Expense)');
    updateState((draft) => {
        draft.accounts_gl.push({ id: generateId('acc'), name, code, type: type || 'Asset' });
    });
}

function addTaxPrompt() {
    const name = prompt('Name des Steuersatzes');
    if (!name) return;
    const rate = Number(prompt('Satz in Prozent')) / 100;
    updateState((draft) => {
        draft.tax_rates.push({ id: generateId('tax'), name, rate, valid_from: new Date().toISOString(), valid_to: null });
    });
}

function handleBankFile(event) {
    const files = event.target.files;
    if (!files?.length) return;
    handleBankFiles(files);
}

function handleBankFiles(files) {
    Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
            const rows = reader.result.split(/\r?\n/).filter(Boolean);
            rows.slice(1).forEach((row) => {
                const [date, amount, currency, counterparty, memo] = row.split(',');
                updateState((draft) => {
                    draft.bank_transactions.push({
                        id: generateId('tx'),
                        date: date || new Date().toISOString(),
                        amount: Number(amount),
                        currency: currency || 'CHF',
                        counterparty: counterparty || 'Unbekannt',
                        memo: memo || '',
                        imported_ref: file.name,
                        matched_document_id: null
                    });
                });
            });
        };
        reader.readAsText(file);
    });
}

function handleDocumentFiles(files) {
    Array.from(files).forEach((file) => {
        const guessVendor = file.name.split('_')[0] || 'Vendor';
        const amount = Math.round(Math.random() * 1000) + 100;
        const tax = Math.round(amount * 0.077);
        updateState((draft) => {
            draft.documents.push({
                id: generateId('doc'),
                file_name: file.name,
                file_url: '',
                ocr_json: { vendor: guessVendor, amount, tax, date: new Date().toISOString() },
                vendor: guessVendor,
                date: new Date().toISOString(),
                amount_gross: amount,
                tax_rate_id: 'tax-standard',
                status: 'offen',
                category: amount > 0 ? 'Erlöse' : 'Aufwand',
                linked_object_id: null
            });
        });
    });
}

function setupDropzone(node, handler) {
    const onDragEnter = (event) => {
        event.preventDefault();
        node.classList.add('dragover');
    };
    const onDragOver = (event) => {
        event.preventDefault();
        node.classList.add('dragover');
    };
    const onDragLeave = () => node.classList.remove('dragover');
    const onDrop = (event) => {
        event.preventDefault();
        node.classList.remove('dragover');
        handler(event.dataTransfer.files);
    };
    node.addEventListener('dragenter', onDragEnter);
    node.addEventListener('dragover', onDragOver);
    node.addEventListener('dragleave', onDragLeave);
    node.addEventListener('drop', onDrop);
    listeners.push({ target: node, type: 'dragenter', handler: onDragEnter });
    listeners.push({ target: node, type: 'dragover', handler: onDragOver });
    listeners.push({ target: node, type: 'dragleave', handler: onDragLeave });
    listeners.push({ target: node, type: 'drop', handler: onDrop });
}

function cleanup() {
    if (unsubscribe) unsubscribe();
    listeners.forEach(({ target, type, handler }) => target.removeEventListener(type, handler));
    listeners = [];
}
