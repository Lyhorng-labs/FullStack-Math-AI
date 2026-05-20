import { TOAST_VISIBLE_MS } from './config.js';

const DEFAULT_TOAST_MESSAGE = 'Feedback submitted to Admin!';

export function showToast(message = DEFAULT_TOAST_MESSAGE) {
    const toast = document.getElementById('toast');
    if (!toast) return;

    toast.textContent = message;
    toast.style.display = 'block';
    setTimeout(() => {
        toast.style.display = 'none';
    }, TOAST_VISIBLE_MS);
}
