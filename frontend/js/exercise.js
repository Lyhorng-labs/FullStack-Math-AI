import { IS_TESTING, MOCK_DELAY_MS } from './config.js';
import { state } from './state.js';
import { typeset } from './mathjax.js';
import { fetchExercise, fetchAnswer } from './api.js';
import { isLoggedIn, openAuth } from './auth.js';
import { showToast } from './toast.js';

const MOCK_EXERCISE = 'តេស្ដសាកល្បង រកដេរីវេរនៃអនុគមន៍​$f(x) = x^3 - 3x + 2$';
const MOCK_ANSWER = "ចម្លើយ៖ $f'(x) = 3x^2 - 3$";
const getAnswerBtn = () => document.querySelector('[data-action="generateAnswer"]');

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
        const exercise = IS_TESTING
            ? await mockDelay(MOCK_EXERCISE)
            : (await fetchExercise({ topic, difficulty })).exercise;

        state.currentExercise = exercise;
        display.innerText = exercise;
        typeset(display);
    } catch (err) {
        display.innerText = 'Error: Could not connect to server.';
        console.error(err);
    } finally {
        loader.style.display = 'none';
        if (generateBtn) generateBtn.disabled = false; // re-enable when done
    }
}

export async function generateAnswer( retryCount=0) {
    const MAX_RETRIES = 3;
    let answerBtn= getAnswerBtn();
    if (!state.currentExercise) {
        alert('សូមបង្កើតលំហាត់ជាមុនសិន! (Generate exercise first!)');
        return;
    }

    const loader = document.getElementById('loadingAnswer');
    const display = document.getElementById('answer');
    const answerArea = document.getElementById('answerArea');

   if (retryCount === 0) {
        display.innerText = '';
        if (loader) loader.style.display = 'block';
        if (answerArea) answerArea.style.display = 'block';
        if (answerBtn) answerBtn.disabled = true;
    }
   

    try {
        const answer = IS_TESTING
            ? await mockDelay(MOCK_ANSWER)
            : (await fetchAnswer(state.currentExercise)).answer;

        state.currentAnswer = answer;

        const success = updateAnswerDisplay(answer);
        
        if (!success) {
            throw new Error("Graph JSON parsing failed.");
        }

    } catch (err) {
        if (err.message === "Graph JSON parsing failed." && retryCount < MAX_RETRIES) {
            console.warn(`Retrying... (Attempt ${retryCount + 1})`);
            return generateAnswer(retryCount + 1);
        }

        document.getElementById('answer').innerText = 'Error: Could not generate answer.';
        if (answerBtn) answerBtn.disabled = false;
    }finally{
        if (retryCount === 0) {
            if (loader) loader.style.display = 'none';
        }
    }
}
export function updateAnswerDisplay(rawAnswerText) {
    const display = document.getElementById('answer');
    const graphEl = document.getElementById('answerGraph');
    if (graphEl) graphEl.innerHTML = '';

   const match = rawAnswerText.match(/```graph\s*([\s\S]+?)```/i);
    
    let textPart = rawAnswerText;
    let spec = null;
    let parseSuccess = true;
    
    if (match) {
         textPart = rawAnswerText.replace(match[0], '').trim();
        
        let cleanJson = match[1].replace(/<[^>]*>?/gm, '').replace(/&nbsp;/g, ' ').trim();
        
        try {
            spec = JSON.parse(cleanJson);
        } catch (e) {
            console.error("Failed to parse graph JSON:", e);
            parseSuccess = false; 
        }
    }

    display.innerText = textPart;
    typeset(display);
    if (spec && graphEl) renderGraph(spec, graphEl);
    
    return parseSuccess;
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

    try {
        functionPlot({
            target,
            width: 520,
            height: 360,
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

