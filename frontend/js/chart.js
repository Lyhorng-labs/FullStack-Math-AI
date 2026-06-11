import { supabase } from './api.js';
import { API_BASE } from './config.js';

let chartInstance = null;

const TOPIC_LABELS = {
    // Keys MUST match the <option value="..."> in index.html (saved to the DB).
    Curve: 'ខ្សែកោង',
    Limit: 'លីមីត',
    Integrals: 'អាំងតេក្រាល',
    Differential_Equations: 'សមីការឌីផេរ៉ងស្យែល',
    Parabola:'ប៉ារ៉ាបូល',
    Ellipse:'អេលីប',
    Hyperbola:'អ៊ីពែបូល',
    Probability:'ប្រូបាប',
    '3D Vector': 'វ៉ិចទ័រ'

};

export function hasChart() {
    return chartInstance !== null;
}

export async function renderChart() {
    const canvas = document.getElementById('performanceChart');
    if (!canvas) return;

    if (chartInstance) chartInstance.destroy();

    const counts = await fetchTopicCounts();
    const topicKeys = Object.keys(TOPIC_LABELS);
    const labels = topicKeys.map(key => TOPIC_LABELS[key]);
    const dataValues = topicKeys.map(key => counts[key] || 0);

    const colors = readThemeColors();

    chartInstance = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Questions',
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

async function fetchTopicCounts() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return {};
    try {
        const res = await fetch(`${API_BASE}/api/ai/topic-counts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({}),
        });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error || 'Bad response');
        return payload.counts || {};
    } catch (e) {
        console.error('Failed to fetch topic counts', e);
        return {};
    }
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
                ticks: { precision: 0, color: colors.textMuted },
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
                    label: (context) => {
                        const count = context.raw;
                        return `${count} question${count === 1 ? '' : 's'}`;
                    },
                },
            },
        },
    };
}
