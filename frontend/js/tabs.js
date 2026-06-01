import { renderChart } from './chart.js';
import { loadHistory } from './history.js';

const CHART_TAB = 'progress';
const HISTORY_TAB = 'history';
const CHART_RENDER_DELAY_MS = 50;

export function showTab(event, tabName) {
    document.querySelectorAll('.tab-content').forEach((el) => {
        el.style.display = 'none';
    });
    document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.classList.remove('active');
    });

    document.getElementById(tabName).style.display = 'block';
    const clickedBtn = event.target.closest('.tab-btn');
    if (clickedBtn) {
        clickedBtn.classList.add('active');
    }
    if (tabName === CHART_TAB) {
        setTimeout(renderChart, CHART_RENDER_DELAY_MS);
    } else if (tabName === HISTORY_TAB) {
        loadHistory();
    }
}
