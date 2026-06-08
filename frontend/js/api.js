import { API_BASE } from './config.js';
import {SUPABASE_URL, SUPABASE_ANON_KEY} from './config.js'

export const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Build request headers that include the user's real login token (the "membership card").
async function authHeaders() {
    const { data: { session } } = await supabase.auth.getSession();
    return {
        'Content-Type': 'application/json',
        Authorization: session ? `Bearer ${session.access_token}` : '',
    };
}

export async function fetchExercise({topic, difficulty }) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        console.error("User is not logged in!");
        return { error: "You must be logged in to generate exercises." };
    }
    const res = await fetch(`${API_BASE}/api/ai/generate-exercise`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ topic, difficulty }),
    });
    return res.json();
}

export async function fetchAnswer(exercise) {
    const res = await fetch(`${API_BASE}/api/ai/generate-answer`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ exercise }),
    });
    return res.json();
}

export async function fetchExplanation({ selection, context, history }) {
    const res = await fetch(`${API_BASE}/api/ai/explain`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ selection, context, history }),
    });
    return res.json();
}
