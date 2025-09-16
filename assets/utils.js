export function formatCurrency(value, currency = 'CHF') {
    if (value === null || value === undefined || Number.isNaN(value)) return '–';
    return new Intl.NumberFormat('de-CH', { style: 'currency', currency }).format(value);
}

export function formatPercent(value) {
    if (value === null || value === undefined) return '–';
    return `${(value * 100).toFixed(0)} %`;
}

export function formatDate(value) {
    if (!value) return '–';
    return new Intl.DateTimeFormat('de-CH', { dateStyle: 'medium' }).format(new Date(value));
}

export function formatRelative(value) {
    if (!value) return '';
    const diff = (Date.now() - new Date(value).getTime()) / 1000;
    if (diff < 60) return 'gerade eben';
    if (diff < 3600) return `${Math.round(diff / 60)} min`;
    if (diff < 86400) return `${Math.round(diff / 3600)} h`;
    return `${Math.round(diff / 86400)} d`;
}

export function debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

export function sumBy(items, iteratee) {
    return items.reduce((acc, item) => acc + Number(iteratee(item) || 0), 0);
}

export function groupBy(items, keyFn) {
    return items.reduce((acc, item) => {
        const key = keyFn(item);
        acc[key] = acc[key] || [];
        acc[key].push(item);
        return acc;
    }, {});
}

export function generateId(prefix) {
    return `${prefix}-${crypto.randomUUID()}`;
}

export function downloadFile(filename, content, type = 'text/csv') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

export function toCSV(rows, headers) {
    const header = headers.map((h) => escapeCsv(h.label)).join(',');
    const lines = rows.map((row) =>
        headers
            .map((h) => {
                const value = typeof h.accessor === 'function' ? h.accessor(row) : row[h.accessor];
                return escapeCsv(value ?? '');
            })
            .join(',')
    );
    return [header, ...lines].join('\n');
}

function escapeCsv(value) {
    const str = `${value ?? ''}`;
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}
