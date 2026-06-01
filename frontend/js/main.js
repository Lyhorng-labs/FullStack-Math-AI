import { initTheme, toggleTheme } from './theme.js';
import { showTab } from './tabs.js';
import { generateExercise, generateAnswer } from './exercise.js';
import { enableEdit, cancelEdit, submitToAdmin } from './editing.js';
import { initAuth, openAuth, closeAuth } from './auth.js';
import { recordExerciseGeneration } from './progression.js';
import { initChatbot, closeChat } from './chatbot.js';

const actions = {
    toggleTheme: () => toggleTheme(),
    generateExercise: async () => {
        generateExercise();
        await recordExerciseGeneration();
    },
    generateAnswer: () => generateAnswer(),
    showTab: (event, target) => showTab(event, target),
    enableEdit: (_event, target) => enableEdit(target),
    cancelEdit: (_event, target) => cancelEdit(target),
    submitToAdmin: (_event, target) => submitToAdmin(target),
    openAuth: (_event, target) => openAuth(target),
    closeAuth: () => closeAuth(),
    closeChat: () => closeChat(),
};

document.addEventListener('click', (event) => {
    //This tell if user click icon or img, if it has data-action att okay, if not, travel up the html to its parents
    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;

    const handler = actions[trigger.dataset.action];
    if (!handler) return;

    handler(event, trigger.dataset.target);
});

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initAuth();
    initChatbot();
});
