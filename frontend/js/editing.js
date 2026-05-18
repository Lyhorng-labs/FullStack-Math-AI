import { state } from './state.js';
import { typeset } from './mathjax.js';
import { showToast } from './toast.js';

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

export function submitToAdmin(targetId) {
    const display = document.getElementById(targetId);
    const correction = display.innerText;
    console.log('Sent to Admin Queue:', correction);

    if (targetId === 'exercise') display.innerText = state.currentExercise;
    else if (targetId === 'answer') display.innerText = state.currentAnswer;

    typeset(display);
    showToast();
    cancelEdit(targetId);
}
