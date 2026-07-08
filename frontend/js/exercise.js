import { IS_TESTING, MOCK_DELAY_MS } from './config.js';
import { state } from './state.js';
import { typeset, unwrapStrayText, normalizeMath } from './mathjax.js';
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
    const graphEl = document.getElementById('answerGraph');
    if (graphEl) graphEl.innerHTML = '';

    const topic = document.getElementById('topic').value;
    const difficulty = document.getElementById('difficulty').value;

    if (!topic || !difficulty){
        showToast('Please select a topic and difficulty');
        loader.style.display='none';
        placeholder.style.display='block';
        exerciseArea.style.display='none';
        return;
    }
    // Block spam clicks: disable the button while a request is in flight.
    const generateBtn = document.querySelector('[data-action="generateExercise"]');
    if (generateBtn) generateBtn.disabled = true;

    try {
        const res = IS_TESTING
            ? { exercise: await mockDelay(MOCK_EXERCISE) }
            : await fetchExercise({ topic, difficulty });

        if (res.error || !res.exercise) {
            display.innerText = res.error || 'Could not generate exercise.';
            showToast(res.error || 'Could not generate exercise.');
            return;
        }

        state.currentExercise = res.exercise;
        display.innerText = normalizeMath(res.exercise);
        typeset(display);
        // New exercise -> allow generating its answer again.
        const answerBtn = document.querySelector('[data-action="generateAnswer"]');
        if (answerBtn) answerBtn.disabled = false;
    } catch (err) {
        display.innerText = 'Error: Could not connect to server.';
        console.error(err);
    } finally {
        loader.style.display = 'none';
        if (generateBtn) generateBtn.disabled = false; // re-enable when done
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
    const generateBtn = document.querySelector('[data-action="generateAnswer"]');
    if (generateBtn) generateBtn.disabled = true;
    let success = false; // keep the button disabled only once the answer shows
    try {
        const res = IS_TESTING
            ? { answer: await mockDelay(MOCK_ANSWER) }
            : await fetchAnswer(state.currentExercise);

        if (res.error || !res.answer) {
            display.innerText = res.error || 'Could not generate answer.';
            showToast(res.error || 'Could not generate answer.');
            return;
        }

        const answer = res.answer;
        state.currentAnswer = answer;

        const graphEl = document.getElementById('answerGraph');
        if (graphEl) graphEl.innerHTML = '';

        const { textPart, spec } = extractGraph(answer);

        display.innerText = unwrapStrayText(normalizeMath(textPart));
        typeset(display);
        if (spec && graphEl) renderGraph(spec, graphEl);
        success = true;
    } catch (err) {
        display.innerText = 'Error: Could not generate answer.';
        console.error(err);
    } finally {
        loader.style.display = 'none';
        // Stay disabled once the answer is shown; re-enable so they can retry on failure.
        if (generateBtn) generateBtn.disabled = success;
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
    const graphEl = document.getElementById('answerGraph');
    if (graphEl) graphEl.innerHTML = '';
    if (exerciseArea) exerciseArea.style.display = 'none';
    if (answerArea) answerArea.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
}

function mockDelay(value) {
    return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_DELAY_MS));
}


function extractGraph(answer) {
    const match = answer.match(/```(?:graph|json)?\s*([\s\S]*?)```/i)
        || answer.match(/```(?:graph|json)?\s*(\{[\s\S]*\})\s*$/i);
    if (!match) return { textPart: answer, spec: null };

    const body = match[1].trim();
    // Only treat it as a graph fence if the body is a JSON object; otherwise
    // leave the answer untouched (don't swallow unrelated fenced text).
    if (!body.startsWith('{')) return { textPart: answer, spec: null };

    const textPart = answer.replace(match[0], '').trim();
    let spec = null;
    try {
        spec = JSON.parse(body.replace(/,\s*([}\]])/g, '$1')); // tolerate trailing commas
    } catch (e) {
        console.warn('Bad graph JSON from Gemini:', e);
    }
    return { textPart, spec };
}

function renderGraph(spec, target) {
    if (typeof functionPlot === 'undefined') {
        console.warn('function-plot library not loaded');
        return;
    }
    target.innerHTML = '';
    const payload = spec.data || spec;
    const { functions = [], points = [], settings = {} } = payload;

    const normalize = (expr) => String(expr)
        .replace(/\bln\s*\(/g, 'log(')
        .replace(/\*\*/g, '^');

    const data = functions.map(f => {
        const fn = normalize(f.expression);
        const entry = { fn, graphType: 'polyline', nSamples: 500 };
        if (f.color) entry.color = f.color;
        if (f.style === 'dashed') entry.attr = { 'stroke-dasharray': '6,4' };
        return entry;
    });

    if (Array.isArray(points) && points.length) {
        data.push({
            points: points.map(p => [Number(p.x), Number(p.y)]),
            fnType: 'points',
            graphType: 'scatter',
            color: 'black'
        });
    }

    // Size the graph to its container so it never overflows on narrow screens.
    const width = Math.min(520, Math.floor(target.clientWidth) || 520);
    const height = Math.round(width * (360 / 520));

    try {
        functionPlot({
            target,
            width,
            height,
            grid: settings.grid !== false,
            xAxis: { domain: settings.x_range || [-5, 5] },
            yAxis: { domain: settings.y_range || [-5, 5] },
            data
        });
    } catch (e) {
        console.error('Graph render failed:', e, 'spec:', spec, 'data:', data);
        target.innerHTML = `<p style="color:#a00;">Could not render graph: ${e.message}</p>`;
    }
}
