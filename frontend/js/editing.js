import { state } from './state.js';
import { typeset } from './mathjax.js';
import { showToast } from './toast.js';
import { supabase } from './api.js';
import { API_BASE } from './config.js'

export function enableEdit(targetId) {
    const display = document.getElementById(targetId);
    const toolbar = display.nextElementSibling;

    display.contentEditable = 'true';
    display.classList.add('editing-active');
    display.focus();

    if (toolbar && toolbar.classList.contains('edit-toolbar')) {
        toolbar.style.display = 'flex';
    }
}

export function cancelEdit(targetId) {
    const display = document.getElementById(targetId);
    const toolbar = display.nextElementSibling;

    display.contentEditable = 'false';
    display.classList.remove('editing-active');

    if (toolbar) toolbar.style.display = 'none';

    if (targetId === 'exercise') display.innerText = state.currentExercise;
}

export async function submitToAdmin(targetId) {
    const display = document.getElementById(targetId);
    const proposedText= display.textContent.trim();

    let originalText="";
    let contentType="";

    if (targetId === 'exercise'){
        originalText=state.currentExercise;
        contentType="math-problem";
    }
    else if (targetId === 'answer'){
        originalText=state.currentAnswer;
        contentType='Khmer_translation';
    }

    try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            showToast("Error: You must be logged in to submit edits.");
            cancelEdit(targetId);
            return;
        }
        const res = await fetch(`${API_BASE}/submit-edit`,{
            method: 'POST',
            headers: { 'Content-Type' : 'application/json' },
            body: JSON.stringify({
                userId: session.user.id,
                contentType: contentType,
                originalText: originalText,
                proposedText: proposedText
            })
        });
        if(!res.ok) throw new Error("Server rejected the submission.");

        console.log('Successfully Sent to Admin Queue!');
        showToast("Edit submitted for admin review!");

    }catch (error) {
        console.error("Submission failed:", error);
        showToast("Failed to submit edit.");
    }
    if (targetId === 'exercise') display.innerText = state.currentExercise;
    else if (targetId === 'answer') display.innerText = state.currentAnswer;
    typeset(display);
    showToast();
    cancelEdit(targetId);
}
