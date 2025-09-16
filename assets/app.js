import { initAuth, logout } from './auth.js';
import { initRouter, navigateTo } from './router.js';
import { getState, subscribe, updateState } from './state.js';
import { debounce, formatDate } from './utils.js';

const searchResults = document.createElement('div');
searchResults.className = 'card hidden global-search-results';
searchResults.setAttribute('role', 'listbox');
document.body.appendChild(searchResults);

initAuth();

let routerReady = false;
subscribe((state) => {
    if (state.session && !routerReady) {
        routerReady = true;
        initRouter();
    }
});

const logoutBtn = document.getElementById('logout-btn');
logoutBtn.addEventListener('click', () => {
    logout();
    searchResults.classList.add('hidden');
});

const globalSearch = document.getElementById('global-search');
const performSearch = debounce((value) => {
    if (!value) {
        searchResults.classList.add('hidden');
        return;
    }
    const { nodes, objects, documents } = getState();
    const lower = value.toLowerCase();
    const results = [];

    nodes
        .filter((node) => node.name.toLowerCase().includes(lower))
        .forEach((node) =>
            results.push({
                type: 'Stage',
                label: node.name,
                description: node.lane,
                href: `#/node/${node.id}`
            })
        );

    objects
        .filter((obj) => obj.title.toLowerCase().includes(lower))
        .forEach((obj) =>
            results.push({
                type: obj.type === 'document' ? 'Beleg' : 'Objekt',
                label: obj.title,
                description: `Stage · ${nodes.find((n) => n.id === obj.nodeId)?.name ?? 'Unbekannt'}`,
                href: `#/node/${obj.nodeId}?object=${obj.id}`
            })
        );

    documents
        .filter((doc) => doc.file_name.toLowerCase().includes(lower) || doc.vendor.toLowerCase().includes(lower))
        .forEach((doc) =>
            results.push({
                type: 'Beleg',
                label: doc.file_name,
                description: `${doc.vendor} – ${formatDate(doc.date)}`,
                href: '#/finance'
            })
        );

    renderSearchResults(results);
});

globalSearch.addEventListener('input', (event) => {
    performSearch(event.target.value);
});

globalSearch.addEventListener('focus', () => {
    if (searchResults.childElementCount > 0) {
        searchResults.classList.remove('hidden');
    }
});

document.addEventListener('click', (event) => {
    if (!searchResults.contains(event.target) && event.target !== globalSearch) {
        searchResults.classList.add('hidden');
    }
});

searchResults.addEventListener('click', (event) => {
    const link = event.target.closest('[data-href]');
    if (!link) return;
    const href = link.getAttribute('data-href');
    window.location.hash = href;
    searchResults.classList.add('hidden');
});

document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== globalSearch) {
        event.preventDefault();
        globalSearch.focus();
    }
    if (event.key.toLowerCase() === 'e') {
        window.dispatchEvent(new CustomEvent('toggle-edit-mode'));
    }
    if (event.key.toLowerCase() === 'm') {
        window.dispatchEvent(new CustomEvent('open-move-dialog'));
    }
});

window.addEventListener('diagram-setting-change', (event) => {
    const { key, value } = event.detail;
    updateState((draft) => {
        draft.diagram_settings[key] = value;
    });
});

function renderSearchResults(results) {
    if (!results.length) {
        searchResults.innerHTML = '';
        searchResults.classList.add('hidden');
        return;
    }
    searchResults.classList.remove('hidden');
    const items = results
        .slice(0, 12)
        .map(
            (result) => `
        <button class="search-result" data-href="${result.href}">
            <span class="type">${result.type}</span>
            <span class="label">${result.label}</span>
            <span class="description">${result.description}</span>
        </button>`
        )
        .join('');
    searchResults.innerHTML = `<div class="search-list">${items}</div>`;
}

// Fit to screen helper exposed globally for other modules
window.navigateTo = navigateTo;
