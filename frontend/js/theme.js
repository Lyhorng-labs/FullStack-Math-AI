import { renderChart, hasChart } from './chart.js';

const STORAGE_KEY = 'theme';
const DARK_ICON = '☀️';
const LIGHT_ICON = '🌙';

export function initTheme() {
    if (localStorage.getItem(STORAGE_KEY) === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('themeBtn').innerHTML = DARK_ICON;
    }
}

export function toggleTheme() {
    const html = document.documentElement;
    const btn = document.getElementById('themeBtn');
    const isDark = html.getAttribute('data-theme') === 'dark';

    const next = isDark ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    btn.innerHTML = isDark ? LIGHT_ICON : DARK_ICON;
    localStorage.setItem(STORAGE_KEY, next);

    if (hasChart()) renderChart();
}
