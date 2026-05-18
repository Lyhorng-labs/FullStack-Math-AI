import { state } from './state.js';

let chartInstance = null;

export function hasChart() {
    return chartInstance !== null;
}

export function renderChart() {
    const canvas = document.getElementById('performanceChart');
    if (!canvas) return;

    if (chartInstance) chartInstance.destroy();

    updateStatCards();

    const colors = readThemeColors();
    const labels = Object.keys(state.userStats.topics);
    const dataValues = labels.map((label) => state.userStats.topics[label] || 0);

    chartInstance = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Accuracy',
                data: dataValues,
                backgroundColor: colors.primary,
                hoverBackgroundColor: colors.primaryHover,
                borderRadius: 4,
                barPercentage: 0.6,
            }],
        },
        options: buildChartOptions(colors),
    });
}

function updateStatCards() {
    const totalEl = document.getElementById('totalExercises');
    const streakEl = document.getElementById('dayStreak');
    if (totalEl) totalEl.innerText = state.userStats.total;
    if (streakEl) streakEl.innerText = state.userStats.streak;
}

function readThemeColors() {
    const styles = getComputedStyle(document.documentElement);
    const cssVar = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;

    return {
        primary: cssVar('--primary', '#3870e7'),
        primaryHover: cssVar('--primary-hover', '#2856c7'),
        textMain: cssVar('--text-main', '#0f172a'),
        textMuted: cssVar('--text-muted', '#64748b'),
        border: cssVar('--border', '#e2e8f0'),
        surface: cssVar('--surface', '#ffffff'),
    };
}

function buildChartOptions(colors) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            y: {
                beginAtZero: true,
                max: 100,
                ticks: { stepSize: 25, color: colors.textMuted },
                grid: { color: colors.border, borderDash: [5, 5] },
            },
            x: {
                ticks: { color: colors.textMuted },
                grid: { display: false },
            },
        },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: colors.surface,
                titleColor: colors.textMain,
                bodyColor: colors.primary,
                borderColor: colors.border,
                borderWidth: 1,
                displayColors: false,
                callbacks: {
                    label: (context) => `accuracy: ${context.raw}`,
                },
            },
        },
    };
}
