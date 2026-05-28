import { API_BASE } from './config.js';
import {SUPABASE_URL, SUPABASE_ANON_KEY} from './config.js'

export async function fetchExercise({topic, difficulty }) {
    const { data: { session } } = await supabase.auth.getSesstion();
    if (!session) {
        console.error("User is not logged in!");
        return { error: "You must be logged in to generate exercises." };
    }
    const userId = session.user.id;
    const res = await fetch(`${API_BASE}/generate-exercise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({userId, topic, difficulty }),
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

export const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);