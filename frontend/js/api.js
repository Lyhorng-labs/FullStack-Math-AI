import { API_BASE } from './config.js';

export async function fetchExercise({ topic, difficulty }) {
    const res = await fetch(`${API_BASE}/generate-exercise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, difficulty }),
    });
    return res.json();
}

export async function fetchAnswer(exercise) {
    const res = await fetch(`${API_BASE}/generate-answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exercise }),
    });
    return res.json();
}
