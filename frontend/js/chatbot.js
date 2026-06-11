import { state } from './state.js';
import { typeset, unwrapStrayText } from './mathjax.js';
import { fetchExplanation } from './api.js';
import { IS_TESTING, MOCK_DELAY_MS } from './config.js';

const SELECTABLE_IDS = ['exercise', 'answer'];
const MOCK_EXPLANATION = 'នេះគឺជាការពន្យល់សាកល្បង។ $f(x) = x^3 - 3x$ គឺជាអនុគមន៍ពហុធា។';

const chatState = {
    history: [],
    contextSource: '',
    pendingSelection: '',
};

export function initChatbot() {
    const btn = document.getElementById('explainSelectionBtn');
    const panel = document.getElementById('chatPanel');
    const form = document.getElementById('chatForm');

    if (!btn || !panel || !form) return;

    document.addEventListener('selectionchange', handleSelectionChange);
    document.addEventListener('mousedown', (e) => {
        if (e.target === btn) return;
        if (!isWithinSelectable(e.target)) hideButton();
    });

    btn.addEventListener('click', onExplainClicked);
    form.addEventListener('submit', onFollowUpSubmit);
}

export function closeChat() {
    const panel = document.getElementById('chatPanel');
    if (panel) panel.classList.remove('open');
}

function openChat() {
    const panel = document.getElementById('chatPanel');
    if (panel) panel.classList.add('open');
}

function handleSelectionChange() {
    const sel = window.getSelection();
    const text = sel ? sel.toString().trim() : '';
    if (!text) return hideButton();

    const node = sel.anchorNode;
    const container = node && (node.nodeType === 1 ? node : node.parentElement);
    const source = findSelectableSource(container);
    if (!source) return hideButton();

    chatState.pendingSelection = text;
    chatState.contextSource = source;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return hideButton();
    showButton(rect);
}

function findSelectableSource(el) {
    if (!el) return null;
    while (el && el !== document.body) {
        if (el.id && SELECTABLE_IDS.includes(el.id)) return el.id;
        el = el.parentElement;
    }
    return null;
}

function isWithinSelectable(el) {
    return !!findSelectableSource(el);
}

function showButton(rect) {
    const btn = document.getElementById('explainSelectionBtn');
    if (!btn) return;
    const top = rect.top + window.scrollY - 40;
    const left = rect.left + window.scrollX + rect.width / 2;
    btn.style.top = `${top}px`;
    btn.style.left = `${left}px`;
    btn.style.transform = 'translateX(-50%)';
    btn.hidden = false;
}

function hideButton() {
    const btn = document.getElementById('explainSelectionBtn');
    if (btn) btn.hidden = true;
}

async function onExplainClicked() {
    const selection = chatState.pendingSelection;
    if (!selection) return;
    hideButton();

    chatState.history = [];
    clearMessages();
    openChat();

    const sourceText = chatState.contextSource === 'answer'
        ? state.currentAnswer
        : state.currentExercise;

    appendUserMessage(selection, true);
    await requestExplanation(selection, sourceText);
}

async function onFollowUpSubmit(e) {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const question = input.value.trim();
    if (!question) return;
    input.value = '';

    const sourceText = chatState.contextSource === 'answer'
        ? state.currentAnswer
        : state.currentExercise;

    appendUserMessage(question, false);
    await requestExplanation(question, sourceText);
}

async function requestExplanation(selection, context) {
    const loadingEl = appendLoadingMessage();
    setSendDisabled(true);

    try {
        const result = IS_TESTING
            ? await mockDelay({ explanation: MOCK_EXPLANATION })
            : await fetchExplanation({
                  selection,
                  context,
                  history: chatState.history,
              });

        loadingEl.remove();

        if (result.error) {
            appendAssistantMessage(`មានបញ្ហា៖ ${result.error}`);
            return;
        }

        chatState.history.push({ role: 'user', text: selection });
        chatState.history.push({ role: 'assistant', text: result.explanation });
        appendAssistantMessage(result.explanation);
    } catch (err) {
        console.error(err);
        loadingEl.remove();
        appendAssistantMessage('មិនអាចភ្ជាប់ទៅ AI បានទេ។');
    } finally {
        setSendDisabled(false);
    }
}

function clearMessages() {
    const list = document.getElementById('chatMessages');
    if (list) list.innerHTML = '';
}

function appendUserMessage(text, isSelection) {
    const list = document.getElementById('chatMessages');
    if (!list) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg user';
    if (isSelection) {
        const tag = document.createElement('span');
        tag.className = 'chat-selection-tag';
        tag.textContent = 'ផ្នែកដែលជ្រើសរើស៖';
        msg.appendChild(tag);
    }
    const body = document.createElement('div');
    body.textContent = text;
    msg.appendChild(body);
    list.appendChild(msg);
    typeset(msg);
    list.scrollTop = list.scrollHeight;
}

function appendAssistantMessage(text) {
    const list = document.getElementById('chatMessages');
    if (!list) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg assistant';
    msg.textContent = unwrapStrayText(text);
    list.appendChild(msg);
    typeset(msg);
    list.scrollTop = list.scrollHeight;
}

function appendLoadingMessage() {
    const list = document.getElementById('chatMessages');
    const msg = document.createElement('div');
    msg.className = 'chat-msg assistant loading';
    msg.textContent = 'កំពុងគិត...';
    list.appendChild(msg);
    list.scrollTop = list.scrollHeight;
    return msg;
}

function setSendDisabled(disabled) {
    const btn = document.querySelector('.chat-send-btn');
    if (btn) btn.disabled = disabled;
}

function mockDelay(value) {
    return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_DELAY_MS));
}
