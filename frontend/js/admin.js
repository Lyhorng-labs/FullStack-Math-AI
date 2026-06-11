import { API_BASE, SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { typeset } from './mathjax.js';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STATS_URL = `${API_BASE}/api/admin/dashboard-stats`;
const EDITS_URL = `${API_BASE}/api/admin/pending-edits`;

async function authHeaders() {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
}

function redirectToLogin(message) {
    if (message) alert(message);
    window.location.href = 'index.html';
}

async function adminFetch(url, options = {}) {
    const headers = { ...(options.headers || {}), ...(await authHeaders()) };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 || res.status === 403) {
        redirectToLogin('Admin access required. Please sign in with the admin account.');
        throw new Error('Unauthorized');
    }
    return res;
}
const REGION_PALETTE = ['#2f6bff', '#16a34a', '#f59e0b', '#ef4444', '#8b5cf6', '#0ea5e9', '#ec4899', '#14b8a6'];

const PAGE_META = {
    overview:   { title: 'Dashboard Overview', subtitle: 'User analytics and performance summary' },
    students:   { title: 'Students',   subtitle: 'Manage and monitor all enrolled students' },
    topics:     { title: 'Topics',     subtitle: 'Math topic engagement and distribution' },
    moderation: { title: 'Moderation', subtitle: 'Review student edit suggestions' },
    sessions:   { title: 'Sessions',   subtitle: 'Live and historical tutoring sessions' },
    settings:   { title: 'Settings',   subtitle: 'Admin console preferences' }
};

let charts = {};
let allStudents = [];
let dashboardData = null;
let rendered = {};
let currentView = 'overview';
let allEdits = [];
let moderationFilter = 'pending';

document.addEventListener('DOMContentLoaded', async () => {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) {
        redirectToLogin('Please sign in as admin first.');
        return;
    }

    setDateLabel();
    setupNav();
    setupSignOut();
    setupAdminCard(data.session.user);
    loadDashboard();
    loadModerationQueue();
    document.getElementById('refreshBtn').addEventListener('click', () => {
        loadDashboard();
        loadModerationQueue();
    });
    document.getElementById('studentSearch').addEventListener('input', (e) => {
        renderStudents(filterStudents(allStudents, e.target.value));
    });
    document.getElementById('moderationFilter').addEventListener('change', (e) => {
        moderationFilter = e.target.value;
        renderModerationList();
    });
});

function setupSignOut() {
    const btn = document.querySelector('.sign-out');
    if (!btn) return;
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        await supabase.auth.signOut();
        window.location.href = 'index.html';
    });
}

function setupAdminCard(user) {
    const email = user?.email || '';
    const emailEl = document.querySelector('.admin-email');
    const avatarEl = document.querySelector('.admin-card .avatar');
    if (emailEl && email) emailEl.textContent = email;
    if (avatarEl && email) avatarEl.textContent = email.slice(0, 2).toUpperCase();
}

function setupNav() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            switchView(item.dataset.view);
        });
    });
}

function switchView(name) {
    if (!PAGE_META[name]) return;
    currentView = name;

    document.querySelectorAll('.nav-item').forEach(n =>
        n.classList.toggle('active', n.dataset.view === name));
    document.querySelectorAll('.view').forEach(v =>
        v.classList.toggle('active', v.dataset.view === name));

    document.getElementById('pageTitle').textContent = PAGE_META[name].title;
    document.getElementById('pageSubtitle').textContent = PAGE_META[name].subtitle;

    if (dashboardData && !rendered[name]) {
        renderView(name, dashboardData);
        rendered[name] = true;
    }
}

function setDateLabel() {
    const label = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
    document.getElementById('dateLabel').textContent = label;
}

async function loadDashboard() {
    try {
        const res = await adminFetch(STATS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        dashboardData = await res.json();
        allStudents = buildStudentRows(dashboardData);

        Object.values(charts).forEach(c => {
            if (!c) return;
            if (typeof c.destroy === 'function') c.destroy();
            else if (typeof c.remove === 'function') c.remove();
        });
        charts = {};
        rendered = {};

        renderView(currentView, dashboardData);
        rendered[currentView] = true;
    } catch (err) {
        console.error('Failed to load dashboard:', err);
        const body = document.getElementById('studentsBody');
        if (body) body.innerHTML =
            `<tr><td colspan="5" class="empty">Failed to load: ${err.message}</td></tr>`;
    }
}

function renderView(name, data) {
    if (name === 'overview') renderOverview(data);
    else if (name === 'students') renderStudentsView();
    else if (name === 'topics') renderTopicsView(data);
    else if (name === 'sessions') renderSessionsView(data);
    else if (name === 'moderation') renderModerationList();
}

/* ============ Overview ============ */
function renderOverview(data) {
    renderKpis(data);
    renderWorldMap(data.rawActivity || []);
    renderActivityChart(data.rawActivity || []);
    renderTopicChart(data.rawTopics || []);
    renderRegionChart(data.rawActivity || []);
}

function renderKpis(data) {
    const totalStudents = data.totalStudents ?? 0;
    const studentStats = data.studentStats || [];
    const activity = data.rawActivity || [];

    document.getElementById('kpiTotalStudents').textContent = totalStudents.toLocaleString();

    const returners = studentStats.filter(s => Number(s.day_streak) >= 2).length;
    const retentionPct = studentStats.length ? Math.round((returners / studentStats.length) * 100) : 0;
    document.getElementById('kpiRetention').textContent = `${retentionPct}%`;

    const totalAttempts = studentStats.reduce((sum, s) => sum + (Number(s.total_attempts) || 0), 0);
    document.getElementById('kpiAttempts').textContent = totalAttempts.toLocaleString();
}

const COUNTRY_COORDS = {
    KH: { lat: 12.5657, lng: 104.9910, name: 'Cambodia' },
    TH: { lat: 15.8700, lng: 100.9925, name: 'Thailand' },
    VN: { lat: 14.0583, lng: 108.2772, name: 'Vietnam' },
    LA: { lat: 19.8563, lng: 102.4955, name: 'Laos' },
    MY: { lat: 4.2105,  lng: 101.9758, name: 'Malaysia' },
    SG: { lat: 1.3521,  lng: 103.8198, name: 'Singapore' },
    ID: { lat: -0.7893, lng: 113.9213, name: 'Indonesia' },
    PH: { lat: 12.8797, lng: 121.7740, name: 'Philippines' },
    CN: { lat: 35.8617, lng: 104.1954, name: 'China' },
    JP: { lat: 36.2048, lng: 138.2529, name: 'Japan' },
    KR: { lat: 35.9078, lng: 127.7669, name: 'South Korea' },
    IN: { lat: 20.5937, lng: 78.9629,  name: 'India' },
    AU: { lat: -25.2744, lng: 133.7751, name: 'Australia' },
    US: { lat: 37.0902, lng: -95.7129, name: 'United States' },
    CA: { lat: 56.1304, lng: -106.3468, name: 'Canada' },
    GB: { lat: 55.3781, lng: -3.4360,  name: 'United Kingdom' },
    FR: { lat: 46.2276, lng: 2.2137,   name: 'France' },
    DE: { lat: 51.1657, lng: 10.4515,  name: 'Germany' }
};
//World Map
function renderWorldMap(activity) {
    const el = document.getElementById('worldMap');
    if (!el || typeof L === 'undefined') return;

    if (charts.worldMap) {
        charts.worldMap.remove();
        charts.worldMap = null;
    }

    // Group sessions by location: use the exact lat/lng when available,
    // otherwise fall back to the country centroid (older rows without coordinates).
    const spots = {};
    activity.forEach(a => {
        let lat = typeof a.latitude === 'number' ? a.latitude : null;
        let lng = typeof a.longitude === 'number' ? a.longitude : null;
        let label;

        if (lat !== null && lng !== null) {
            label = [a.region, a.country]
                .filter(v => v && v !== 'Unknown')
                .join(', ') || 'Unknown location';
        } else {
            const code = (a.country || '').toUpperCase().trim();
            const meta = COUNTRY_COORDS[code];
            if (!meta) return; // no coordinates and unknown country -> skip
            lat = meta.lat; lng = meta.lng; label = meta.name;
        }

        const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
        if (!spots[key]) spots[key] = { lat, lng, count: 0, label };
        spots[key].count++;
    });

    const map = L.map(el, { worldCopyJump: true, zoomControl: true }).setView([15, 60], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 12,
        minZoom: 2
    }).addTo(map);

    const entries = Object.values(spots);
    const max = entries.reduce((m, s) => Math.max(m, s.count), 1);
    const bounds = [];

    entries.forEach(s => {
        const radius = 4 + Math.round((s.count / max) * 8);
        L.circleMarker([s.lat, s.lng], {
            radius,
            color: '#2f6bff',
            fillColor: '#2f6bff',
            fillOpacity: 0.55,
            weight: 1.5
        })
            .bindTooltip(`${s.label}: ${s.count} session${s.count === 1 ? '' : 's'}`, { direction: 'top' })
            .addTo(map);
        bounds.push([s.lat, s.lng]);
    });

    if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 8 });
    } else if (bounds.length === 1) {
        map.setView(bounds[0], 8);
    }

    charts.worldMap = map;
}

function renderActivityChart(activity) {
    const days = lastNDays(7);
    const counts = days.map(d => {
        const dStr = d.toISOString().slice(0, 10);
        return activity.filter(a => a.session_start && a.session_start.slice(0, 10) === dStr).length;
    });
    const labels = days.map(d => d.toLocaleDateString('en-US', { weekday: 'short' }));

    if (charts.activity) charts.activity.destroy();
    charts.activity = new Chart(document.getElementById('activityChart'), {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Sessions',
                data: counts,
                borderColor: '#16a34a',
                backgroundColor: 'rgba(22, 163, 74, 0.08)',
                tension: 0.4,
                fill: true,
                pointRadius: 3,
                pointBackgroundColor: '#16a34a',
                borderWidth: 2
            }]
        },
        options: axisOptions()
    });
}

function renderTopicChart(rawTopics) {
    const sorted = topicCounts(rawTopics).slice(0, 8);

    if (charts.topic) charts.topic.destroy();
    charts.topic = new Chart(document.getElementById('topicChart'), {
        type: 'bar',
        data: {
            labels: sorted.map(([k]) => k),
            datasets: [{
                label: 'Generated',
                data: sorted.map(([, v]) => v),
                backgroundColor: '#2f6bff',
                borderRadius: 6,
                barPercentage: 0.6
            }]
        },
        options: axisOptions()
    });
}

function renderRegionChart(activity) {
    const counts = {};
    activity.forEach(a => {
        const region = (a.region || 'Unknown').trim() || 'Unknown';
        counts[region] = (counts[region] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, v]) => s + v, 0) || 1;
    const colors = sorted.map((_, i) => REGION_PALETTE[i % REGION_PALETTE.length]);

    if (charts.region) charts.region.destroy();
    charts.region = new Chart(document.getElementById('regionChart'), {
        type: 'doughnut',
        data: {
            labels: sorted.map(([k]) => k),
            datasets: [{
                data: sorted.map(([, v]) => v),
                backgroundColor: colors,
                borderWidth: 0,
                hoverOffset: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: { legend: { display: false } }
        }
    });

    document.getElementById('regionLegend').innerHTML = sorted.length
        ? sorted.map(([k, v], i) => `
            <li>
                <span class="dot" style="background:${colors[i]}"></span>
                <span class="label">${escapeHtml(k)}</span>
                <span class="pct">${Math.round((v / total) * 100)}%</span>
            </li>`).join('')
        : '<li class="empty">No regional data yet.</li>';
}

/* ============ Students view ============ */
function renderStudentsView() {
    renderStudents(allStudents);
}

/* ============ Topics view ============ */
function renderTopicsView(data) {
    const sorted = topicCounts(data.rawTopics || []);
    const top = sorted.slice(0, 8);
    const colors = top.map((_, i) => REGION_PALETTE[i % REGION_PALETTE.length]);
    const total = top.reduce((s, [, v]) => s + v, 0) || 1;

    if (charts.topicsBar) charts.topicsBar.destroy();
    charts.topicsBar = new Chart(document.getElementById('topicsBarChart'), {
        type: 'bar',
        data: {
            labels: top.map(([k]) => k),
            datasets: [{
                label: 'Attempts',
                data: top.map(([, v]) => v),
                backgroundColor: '#2f6bff',
                borderRadius: 6,
                barPercentage: 0.6
            }]
        },
        options: axisOptions()
    });

    if (charts.topicsPie) charts.topicsPie.destroy();
    charts.topicsPie = new Chart(document.getElementById('topicsPie'), {
        type: 'doughnut',
        data: {
            labels: top.map(([k]) => k),
            datasets: [{
                data: top.map(([, v]) => v),
                backgroundColor: colors,
                borderWidth: 0,
                hoverOffset: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: { legend: { display: false } }
        }
    });

    document.getElementById('topicsLegend').innerHTML = top.length
        ? top.map(([k, v], i) => `
            <li>
                <span class="dot" style="background:${colors[i]}"></span>
                <span class="label">${escapeHtml(k)}</span>
                <span class="pct">${Math.round((v / total) * 100)}%</span>
            </li>`).join('')
        : '<li class="empty">No topic data yet.</li>';
}

/* ============ Sessions view ============ */
function renderSessionsView(data) {
    const activity = data.rawActivity || [];
    const days = lastNDays(7);
    const labels = days.map(d => d.toLocaleDateString('en-US', { weekday: 'short' }));

    const sessionCounts = days.map(d => {
        const dStr = d.toISOString().slice(0, 10);
        return activity.filter(a => a.session_start && a.session_start.slice(0, 10) === dStr).length;
    });
    const studentCounts = days.map(d => {
        const dStr = d.toISOString().slice(0, 10);
        const ids = new Set(
            activity
                .filter(a => a.session_start && a.session_start.slice(0, 10) === dStr && a.user_id)
                .map(a => a.user_id)
        );
        return ids.size;
    });

    if (charts.sessionsLine) charts.sessionsLine.destroy();
    charts.sessionsLine = new Chart(document.getElementById('sessionsLineChart'), {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Students',
                    data: studentCounts,
                    borderColor: '#2f6bff',
                    backgroundColor: 'transparent',
                    tension: 0.4,
                    pointRadius: 3,
                    pointBackgroundColor: '#2f6bff',
                    borderWidth: 2.5
                },
                {
                    label: 'Sessions',
                    data: sessionCounts,
                    borderColor: '#16a34a',
                    backgroundColor: 'transparent',
                    tension: 0.4,
                    pointRadius: 3,
                    pointBackgroundColor: '#16a34a',
                    borderWidth: 2.5
                }
            ]
        },
        options: axisOptions()
    });
}

/* ============ Shared helpers ============ */
function topicCounts(rawTopics) {
    const counts = {};
    rawTopics.forEach(t => {
        const name = (t.topic || 'Unknown').trim() || 'Unknown';
        counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

// Supabase returns naive timestamps (no "Z") when the column is `timestamp`
// without time zone. Treat those as UTC so they aren't misread as local time
// (which would make a fresh heartbeat look hours old → always "Offline").
function parseTimestamp(s) {
    if (typeof s === 'string' && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) {
        return new Date(s.replace(' ', 'T') + 'Z');
    }
    return new Date(s);
}

function buildStudentRows(data) {
    const stats = data.studentStats || [];
    const users = data.users || [];
    const activity = data.rawActivity || [];

    const userById = new Map(users.map(u => [u.id, u]));
    const regionById = new Map();
    activity.forEach(a => {
        if (!a.user_id) return;
        const prev = regionById.get(a.user_id);
        if (!prev || (a.session_start && a.session_start > prev.session_start)) {
            regionById.set(a.user_id, a);
        }
    });
    const now = new Date();
    return stats
        .map(s => {
            const u = userById.get(s.user_id) || {};
            let isOnline = false;
            if(u.last_seen){
                const lastSeenDate = parseTimestamp(u.last_seen);
                const differenceInMinutes = (now - lastSeenDate) / (1000 * 60);
                isOnline = differenceInMinutes <= 5;
            }
            return {
                email: u.email || '—',
                region: regionById.get(s.user_id)?.region || 'Unknown',
                attempts: Number(s.total_attempts) || 0,
                streak: Number(s.day_streak) || 0,
                banned: !!u.banned,
                isOnline: isOnline
            };
        })
        .sort((a, b) => b.attempts - a.attempts);
}

function filterStudents(rows, query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r => r.email.toLowerCase().includes(q) || r.region.toLowerCase().includes(q));
}

function renderStudents(rows) {
    const body = document.getElementById('studentsBody');
    document.getElementById('studentCount').textContent = `${rows.length} of ${allStudents.length} students`;

    if (!rows.length) {
        body.innerHTML = `<tr><td colspan="5" class="empty">No students match your search.</td></tr>`;
        return;
    }

    body.innerHTML = rows.map(r => {
        const initials = r.email.slice(0, 2).toUpperCase();
        let statusBadge="";
        if (r.banned) {
            statusBadge = `<span class="status-badge suspended" style="background-color: #fee2e2; color: #ef4444;">Suspended</span>`;
        } else if (r.isOnline) {
            statusBadge = `<span class="status-badge active" style="background-color: #dcfce7; color: #22c55e;">Online</span>`;
        } else {
            statusBadge = `<span class="status-badge inactive" style="background-color: #f1f5f9; color: #64748b;">Offline</span>`;
        }
        return `
            <tr>
                <td>
                    <div class="student-cell">
                        <div class="student-avatar">${escapeHtml(initials)}</div>
                        <div class="student-email">${escapeHtml(r.email)}</div>
                    </div>
                </td>
                <td>${escapeHtml(r.region)}</td>
                <td class="attempts">${r.attempts.toLocaleString()}</td>
                <td class="streak">${r.streak}d</td>
                <td>${statusBadge}</td>
            </tr>`;
    }).join('');
}

function lastNDays(n) {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        days.push(d);
    }
    return days;
}

function axisOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            y: { beginAtZero: true, ticks: { precision: 0, color: '#94a3b8' }, grid: { color: '#eef2f7' } },
            x: { ticks: { color: '#94a3b8' }, grid: { display: false } }
        },
        plugins: { legend: { display: false } }
    };
}

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
}

/* ============ Moderation ============ */
async function loadModerationQueue() {
    try {
        const res = await adminFetch(EDITS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        allEdits = json.edits || [];
        renderModerationList();
    } catch (err) {
        console.error('Failed to load moderation queue:', err);
        const list = document.getElementById('moderationList');
        if (list) list.innerHTML = `<p class="empty">Failed to load: ${err.message}</p>`;
    }
}

function renderModerationList() {
    const list = document.getElementById('moderationList');
    const countEl = document.getElementById('moderationCount');
    if (!list || !countEl) return;

    const filtered = moderationFilter === 'all'
        ? allEdits
        : allEdits.filter(e => e.status === moderationFilter);

    countEl.textContent = `${filtered.length} of ${allEdits.length} ${moderationFilter === 'all' ? 'total' : moderationFilter}`;

    if (!filtered.length) {
        list.innerHTML = `<p class="empty">No ${moderationFilter === 'all' ? '' : moderationFilter + ' '}edit suggestions.</p>`;
        return;
    }

    list.innerHTML = filtered.map(e => {
        const initials = (e.user_email || '??').slice(0, 2).toUpperCase();
        const when = e.created_at ? new Date(e.created_at).toLocaleString() : '';
        const isPending = e.status === 'pending';
        return `
            <article class="edit-card" data-id="${escapeHtml(e.id)}">
                <header class="edit-card-head">
                    <div class="edit-meta">
                        <div class="student-avatar">${escapeHtml(initials)}</div>
                        <div>
                            <div class="edit-email">${escapeHtml(e.user_email)}</div>
                            <div class="edit-when">${escapeHtml(when)}</div>
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center;">
                        ${e.content_type ? `<span class="edit-type">${escapeHtml(e.content_type)}</span>` : ''}
                        ${!isPending ? `<span class="status-tag ${e.status}">${escapeHtml(e.status)}</span>` : ''}
                    </div>
                </header>
                <div class="edit-diff">
                    <div class="edit-side">
                        <h4>Original</h4>
                        <div class="edit-text original">${escapeHtml(e.original_text || '—')}</div>
                    </div>
                    <div class="edit-side">
                        <h4>Proposed</h4>
                        <div class="edit-text proposed">${escapeHtml(e.proposed_text || '—')}</div>
                    </div>
                </div>
                ${isPending ? `
                    <div class="edit-actions">
                        <button class="edit-btn reject" data-action="rejected">Reject</button>
                        <button class="edit-btn approve" data-action="approved">Approve</button>
                    </div>
                ` : ''}
            </article>
        `;
    }).join('');

    list.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', handleModerationAction);
    });

    typeset(list);
}

async function handleModerationAction(e) {
    const btn = e.currentTarget;
    const card = btn.closest('.edit-card');
    const id = card.dataset.id;
    const status = btn.dataset.action;

    card.querySelectorAll('.edit-btn').forEach(b => b.disabled = true);

    try {
        const res = await adminFetch(`${EDITS_URL}/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || `HTTP ${res.status}`);
        }
        const target = allEdits.find(x => String(x.id) === String(id));
        if (target) target.status = status;
        renderModerationList();
    } catch (err) {
        console.error('Failed to update edit:', err);
        alert(`Failed: ${err.message}`);
        card.querySelectorAll('.edit-btn').forEach(b => b.disabled = false);
    }
}
