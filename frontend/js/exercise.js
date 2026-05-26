import { IS_TESTING, MOCK_DELAY_MS } from './config.js';
import { state } from './state.js';
import { typeset } from './mathjax.js';
import { fetchExercise, fetchAnswer } from './api.js';
import { isLoggedIn, openAuth } from './auth.js';
import { showToast } from './toast.js';

const MOCK_EXERCISE = 'តេស្ដសាកល្បង រកដេរីវេរនៃអនុគមន៍​$f(x) = x^3 - 3x + 2$';
const MOCK_ANSWER = "ចម្លើយ៖ $f'(x) = 3x^2 - 3$";

export async function generateExercise() {
    if (!isLoggedIn()) {
        showToast('Please log in or sign up to generate an exercise.');
        openAuth('login');
        return;
    }

    const loader = document.getElementById('loadingExercise');
    const display = document.getElementById('exercise');
    const placeholder = document.getElementById('placeholder');
    const exerciseArea = document.getElementById('exerciseArea');
    const answerArea = document.getElementById('answerArea');

    placeholder.style.display = 'none';
    exerciseArea.style.display = 'block';
    loader.style.display = 'block';
    answerArea.style.display = 'none';
    display.innerText = '';
    document.getElementById('answer').innerText = '';

    const topic = document.getElementById('topic').value;
    const difficulty = document.getElementById('difficulty').value;

    try {
        const exercise = IS_TESTING
            ? await mockDelay(MOCK_EXERCISE)
            : (await fetchExercise({ topic, difficulty })).exercise;

        state.currentExercise = exercise;
        display.innerText = exercise;
        recordAttempt(topic);
        typeset(display);
    } catch (err) {
        display.innerText = 'Error: Could not connect to server.';
        console.error(err);
    } finally {
        loader.style.display = 'none';
    }
}

export async function generateAnswer() {
    if (!state.currentExercise) {
        alert('សូមបង្កើតលំហាត់ជាមុនសិន! (Generate exercise first!)');
        return;
    }

    const loader = document.getElementById('loadingAnswer');
    const display = document.getElementById('answer');
    const answerArea = document.getElementById('answerArea');

    display.innerText = '';
    loader.style.display = 'block';
    answerArea.style.display = 'block';

    try {
        const answer = IS_TESTING
            ? await mockDelay(MOCK_ANSWER)
            : (await fetchAnswer(state.currentExercise)).answer;

        state.currentAnswer = answer;
        display.innerText = answer;
        typeset(display);
    } catch (err) {
        display.innerText = 'Error: Could not generate answer.';
        console.error(err);
    } finally {
        loader.style.display = 'none';
    }
}

export function resetExerciseUI() {
    state.currentExercise = '';
    state.currentAnswer = '';

    const display = document.getElementById('exercise');
    const answer = document.getElementById('answer');
    const placeholder = document.getElementById('placeholder');
    const exerciseArea = document.getElementById('exerciseArea');
    const answerArea = document.getElementById('answerArea');

    if (display) display.innerText = '';
    if (answer) answer.innerText = '';
    if (exerciseArea) exerciseArea.style.display = 'none';
    if (answerArea) answerArea.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
}

function recordAttempt(topic) {
    state.userStats.total += 1;
    if (state.userStats.topics[topic] !== undefined) {
        state.userStats.topics[topic] += 1;
    }
}

function mockDelay(value) {
    return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_DELAY_MS));
}
