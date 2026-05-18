import { TOAST_VISIBLE_MS } from './config.js';

export function showToast() {
    const toast = document.getElementById('toast');
    if (!toast) return;

    toast.style.display = 'block';
    setTimeout(() => {
        toast.style.display = 'none';
    }, TOAST_VISIBLE_MS);
}
