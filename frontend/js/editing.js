import { state } from './state.js';
import { typeset } from './mathjax.js';
import { showToast } from './toast.js';
import { supabase } from './api.js';
import { API_BASE } from './config.js';
import { updateAnswerDisplay } from './exercise.js';

export function enableEdit(targetId) {
    const display = document.getElementById(targetId);
    const toolbar = display.parentElement.querySelector('.edit-toolbar');

    display.contentEditable = 'true';
    display.classList.add('editing-active');
    display.focus();

    if (toolbar) toolbar.style.display = 'flex';
}

export function cancelEdit(targetId) {
    const display = document.getElementById(targetId);
    const toolbar = display.parentElement.querySelector('.edit-toolbar');

    display.contentEditable = 'false';
    display.classList.remove('editing-active');

    if (toolbar) toolbar.style.display = 'none';

    if (targetId === 'exercise') display.innerText = state.currentExercise;
    else if (targetId === 'answer'){
    display.innerText = state.currentAnswer;
    }else if (targetId === 'answer') {
        updateAnswerDisplay(state.currentAnswer);
    }
    typeset(display);
}

export async function submitToAdmin(targetId) {
    const display = document.getElementById(targetId);
    const proposedText= display.textContent.trim();
    const graphRegex = /```[\s\S]*?graph\s*([\s\S]+?)```/i;
    proposedText = proposedText.replace(graphRegex, '').trim();

    let originalText="";
    let contentType="";

    if (targetId === 'exercise'){
        originalText=state.currentExercise;
        contentType="math-problem";
    }
    else if (targetId === 'answer'){
        originalText = state.currentAnswer;
        contentType = "answer";
    }

    try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            showToast("Error: You must be logged in to submit edits.");
            cancelEdit(targetId);
            return;
        }
        const res = await fetch(`${API_BASE}/api/admin/submit-edit`,{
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
        if (targetId === 'answer'){
            state.currentAnswer = proposedText;
            updateAnswerDisplay(proposedText);
        }
        console.log('Successfully Sent to Admin Queue!');
        showToast("Edit submitted for admin review!");

    }catch (error) {
        console.error("Submission failed:", error);
        showToast("Failed to submit edit.");
    }
    cancelEdit(targetId);
}
