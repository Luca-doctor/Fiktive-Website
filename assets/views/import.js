import { updateState } from '../state.js';
import { generateId } from '../utils.js';

let previewData = [];

export function renderImport() {
    const container = document.getElementById('view-container');
    container.innerHTML = `
        <section class="section-title">
            <div>
                <h2>Import Center</h2>
                <p class="subtitle">CSV-, Excel- oder Beleg-Uploads landen hier. Ziehe Dateien hinein und mappe sie auf Nodes oder Finance.</p>
            </div>
        </section>
        <section class="card">
            <div class="dropzone" id="import-drop">CSV/Beleg hierher ziehen</div>
            <input type="file" id="import-file" accept=".csv" />
        </section>
        <section class="card" id="preview-card" hidden>
            <div class="flex-between">
                <h3>Vorschau</h3>
                <button class="btn ghost" id="import-apply">In Inbox übertragen</button>
            </div>
            <div class="table-scroll">
                <table class="table" id="preview-table"></table>
            </div>
        </section>
    `;

    const dropzone = document.getElementById('import-drop');
    setupDrop(dropzone, handleFiles);
    document.getElementById('import-file').addEventListener('change', (event) => handleFiles(event.target.files));
    document.getElementById('import-apply').addEventListener('click', () => applyImport());
}

function handleFiles(files) {
    if (!files?.length) return;
    Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
            const rows = reader.result.split(/\r?\n/).filter(Boolean).map((row) => row.split(','));
            previewData = rows;
            renderPreview(rows);
        };
        reader.readAsText(file);
    });
}

function renderPreview(rows) {
    const card = document.getElementById('preview-card');
    if (!card) return;
    card.hidden = false;
    const table = document.getElementById('preview-table');
    if (!table) return;
    const [header, ...data] = rows;
    table.innerHTML = `
        <thead><tr>${header.map((cell) => `<th>${cell}</th>`).join('')}</tr></thead>
        <tbody>${data.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
    `;
}

function applyImport() {
    if (!previewData.length) return;
    const [header, ...rows] = previewData;
    const normalizedHeader = header.map((cell) => cell.trim().toLowerCase());
    const dateIndex = normalizedHeader.findIndex((h) => h.includes('datum'));
    const amountIndex = normalizedHeader.findIndex((h) => h.includes('betrag'));
    const vendorIndex = normalizedHeader.findIndex((h) => h.includes('lieferant') || h.includes('vendor'));
    updateState((draft) => {
        rows.forEach((row) => {
            const amount = amountIndex >= 0 ? Number(row[amountIndex]) : 0;
            draft.documents.push({
                id: generateId('doc'),
                file_name: `Import_${Date.now()}.csv`,
                file_url: '',
                ocr_json: {},
                vendor: vendorIndex >= 0 ? row[vendorIndex] : 'Import Vendor',
                date: dateIndex >= 0 ? row[dateIndex] : new Date().toISOString(),
                amount_gross: amount,
                tax_rate_id: 'tax-standard',
                status: 'offen',
                category: amount >= 0 ? 'Import' : 'Kosten',
                linked_object_id: null
            });
        });
    });
    alert(`Import abgeschlossen: ${rows.length} Belege in Finance Inbox.`);
    previewData = [];
    document.getElementById('preview-card').hidden = true;
}

function setupDrop(node, handler) {
    const onDrag = (event) => {
        event.preventDefault();
        node.classList.add('dragover');
    };
    const onLeave = () => node.classList.remove('dragover');
    const onDrop = (event) => {
        event.preventDefault();
        node.classList.remove('dragover');
        handler(event.dataTransfer.files);
    };
    node.addEventListener('dragenter', onDrag);
    node.addEventListener('dragover', onDrag);
    node.addEventListener('dragleave', onLeave);
    node.addEventListener('drop', onDrop);
}
