import { typeset } from './mathjax.js';
import { supabase } from './api.js';
import { API_BASE } from './config.js';

let loadSeq = 0;

export async function loadHistory() {
    const list = document.getElementById('historyList');
    const empty = document.getElementById('historyEmpty');
    if (!list || !empty) return;

    const mySeq = ++loadSeq;
    const { data: { session } } = await supabase.auth.getSession();
    if (mySeq !== loadSeq) return;

    if (!session) {
        list.innerHTML = '';
        empty.style.display = 'block';
        empty.querySelector('h3').textContent = 'Log in to see your history';
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/api/ai/history`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({}),
        });
        const payload = await res.json();
        if (mySeq !== loadSeq) return;
        if (!res.ok) throw new Error(payload.error || 'Bad response');
        renderHistory(payload.items || []);
    } catch (e) {
        console.error('Failed to load history', e);
        list.innerHTML = '';
        empty.style.display = 'block';
        empty.querySelector('h3').textContent = 'Failed to load history';
    }
}

function renderHistory(items) {
    const list = document.getElementById('historyList');
    const empty = document.getElementById('historyEmpty');
    list.innerHTML = '';

    if (!items.length) {
        empty.style.display = 'block';
        return;
    }
    empty.style.display = 'none';

    items.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'history-item';

        const meta = document.createElement('div');
        meta.className = 'history-meta';
        const date = new Date(item.generated_at);
        const topic = item.topic || '—';
        meta.textContent = `${topic} · ${date.toLocaleString()}`;

        const body = document.createElement('div');
        body.className = 'history-body math-container';
        body.textContent = item.exercise_content || '';

        li.appendChild(meta);
        li.appendChild(body);
        list.appendChild(li);
        typeset(body);
    });
}
