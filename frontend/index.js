let currentExercise="";
let currentAnswer="";
let is_Testing=true;
let userStats = {
    total: 0,
    streak: 1,
    topics: {
        "Curve": 0,
        "Integrals": 0,
        "Differential": 0
    }
};
async function generateExercise(){
    const loader=document.getElementById("loadingExercise");
    const ExerciseDisplay= document.getElementById("exercise");
    const exerciseArea= document.getElementById("exerciseArea");
    const placeholder= document.getElementById("placeholder");
    const answerArea= document.getElementById("answerArea");

    placeholder.style.display="none";
    exerciseArea.style.display="block";
    loader.style.display="block";
    ExerciseDisplay.innerText="";
    answerArea.style.display="none";
    document.getElementById("answer").innerText="";

    const topic= document.getElementById("topic").value;
    const difficulty= document.getElementById("difficulty").value;
    //testing UI
    if (is_Testing){
        setTimeout(()=>{
            currentExercise="តេស្ដសាកល្បង រកដេរីវេរនៃអនុគមន៍​$f(x) = x^3 - 3x + 2$";
            ExerciseDisplay.innerText=currentExercise;
            userStats.total += 1;
            const topic = document.getElementById("topic").value;
            if (userStats.topics[topic] !== undefined) {
                userStats.topics[topic] += 5; 
            }
             if (window.MathJax){
            MathJax.typesetPromise([ExerciseDisplay]).catch((err) => console.log(err));
            }
            loader.style.display="none";
        }, 1000)
        return;
    }

    try{
        const res=await fetch(
            "http://localhost:4000/generate-exercise",
            {
                method: "POST",
                headers:{
                    //Standard protocol for sending data to backend
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    topic,
                    difficulty
                })
            }
        );
        const data=await res.json();
        currentExercise=data.exercise;
        ExerciseDisplay.innerText=currentExercise;
        userStats.total += 1;
        if (userStats.topics[topic] !== undefined) {
            userStats.topics[topic] += 5;
        }
        if (window.MathJax){
            MathJax.typesetPromise([ExerciseDisplay]).catch((err) => console.log(err));
        }
    }catch(error){
        ExerciseDisplay.innerText = "Error: Could not connect to server.";
        console.error(error);
    }finally{
        loader.style.display="none";
    }
}

async function generateAnswer(){
    const loader = document.getElementById("loadingAnswer");
    const AnswerDisplay = document.getElementById("answer");
    const answerArea= document.getElementById("answerArea");
    if (!currentExercise){
        alert("សូមបង្កើតលំហាត់ជាមុនសិន! (Generate exercise first!)");
        return;
    }
    AnswerDisplay.innerText = "";
    loader.style.display = "block";
    answerArea.style.display="block";
    if (is_Testing){
        setTimeout(() =>{
            const fakeanswer="ចម្លើយ៖ $f'(x) = 3x^2 - 3$";
            currentAnswer= fakeanswer;
            AnswerDisplay.innerText=fakeanswer;
            if (window.MathJax) {
                MathJax.typesetPromise([AnswerDisplay]).catch((err) => console.log(err));
            }
            loader.style.display = "none";
        }, 1000);
        return;
    }
    try{
        const res=await fetch(
            "http://localhost:4000/generate-answer",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    exercise: currentExercise,
                })
            }
        );
        const data=await res.json();
        currentAnswer=data.answer;
        AnswerDisplay.innerText=data.answer;
        if (window.MathJax){
            MathJax.typesetPromise([AnswerDisplay]).catch((err) => console.log(err));
        }
    }catch(error){
        AnswerDisplay.innerText = "Error: Could not generate answer.";
        console.error(error);
    }finally{
        loader.style.display="none";
    }
}
// --- THEME MANAGEMENT ---
function toggleTheme() {
    const htmlElement = document.documentElement;
    const themeBtn = document.getElementById('themeBtn');
    
    const isDark = htmlElement.getAttribute('data-theme') === 'dark';
    
    if (isDark) {
        htmlElement.setAttribute('data-theme', 'light');
        themeBtn.innerHTML = "🌙";
        localStorage.setItem('theme', 'light');
    } else {
        htmlElement.setAttribute('data-theme', 'dark');
        themeBtn.innerHTML = "☀️";
        localStorage.setItem('theme', 'dark');
    }

    if (myChart) renderChart();
}

// Ensure theme stays correct when the page is refreshed
window.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('themeBtn').innerHTML = "☀️";
    }
});

function showTab(event, tabName){
    const contents=document.querySelectorAll('.tab-content');
    contents.forEach(content =>{
        content.style.display='none';
    });

    const buttons= document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => {
        btn.classList.remove('active');
    });

    document.getElementById(tabName).style.display='block';

    event.currentTarget.classList.add('active');

    if (tabName === 'progress') {
        setTimeout(() => {
            if (typeof renderChart === 'function') {
                renderChart();
            } else if (typeof updateProgressUI === 'function') {
                updateProgressUI();
            }
        }, 50);
    }
}

// --- TEACHER-MODE CORRECTIONS ---
function enableEdit(targetId) {
    const displayDiv = document.getElementById(targetId);
    const toolbar = displayDiv.nextElementSibling; // Assuming toolbar is right after div

    displayDiv.contentEditable = "true";
    displayDiv.classList.add('editing-active'); 
    displayDiv.focus();

    // Show the "Submit to Admin" and "Cancel" buttons
    if (toolbar && toolbar.classList.contains('edit-toolbar')) {
        toolbar.style.display = 'flex';
    }
}

function cancelEdit(targetId) {
    const displayDiv = document.getElementById(targetId);
    const toolbar = displayDiv.nextElementSibling;

    displayDiv.contentEditable = "false";
    displayDiv.classList.remove('editing-active');
    
    if (toolbar) toolbar.style.display = 'none';

    if (targetId === 'exercise') displayDiv.innerText = currentExercise;
}

function submitToAdmin(targetId) {
    const displayDiv = document.getElementById(targetId);
    
    const userCorrection = displayDiv.innerText;
    console.log("Sent to Admin Queue:", userCorrection);

    if (targetId === 'exercise') {
        displayDiv.innerText = currentExercise;
    } else if (targetId === 'answer') {
        
        displayDiv.innerText = currentAnswer; 
    }

    
    if (window.MathJax) {
        MathJax.typesetPromise([displayDiv]);
    }


    const toast = document.getElementById('toast');
    toast.style.display = 'block';
    setTimeout(() => { toast.style.display = 'none'; }, 3000);

    cancelEdit(targetId); 
}
let myChart = null;

function renderChart() {
    const canvas = document.getElementById('performanceChart');
    if (!canvas) return;

    if (myChart) {
        myChart.destroy();
    }
    const totalEl = document.getElementById('totalExercises');
    const streakEl = document.getElementById('dayStreak');

    if (totalEl) totalEl.innerText = userStats.total;
    if (streakEl) streakEl.innerText = userStats.streak;

    const styles = getComputedStyle(document.documentElement);
    const cssVar = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;

    const primary = cssVar('--primary', '#3870e7');
    const primaryHover = cssVar('--primary-hover', '#2856c7');
    const textMain = cssVar('--text-main', '#0f172a');
    const textMuted = cssVar('--text-muted', '#64748b');
    const border = cssVar('--border', '#e2e8f0');
    const surface = cssVar('--surface', '#ffffff');

    const labels = Object.keys(userStats.topics);
    const dataValues = labels.map(label => userStats.topics[label] || 0);

    myChart = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Accuracy',
                data: dataValues,
                backgroundColor: primary,
                hoverBackgroundColor: primaryHover,
                borderRadius: 4,
                barPercentage: 0.6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { stepSize: 25, color: textMuted },
                    grid: { color: border, borderDash: [5, 5] }
                },
                x: {
                    ticks: { color: textMuted },
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: surface,
                    titleColor: textMain,
                    bodyColor: primary,
                    borderColor: border,
                    borderWidth: 1,
                    displayColors: false,
                    callbacks: {
                        label: (context) => `accuracy: ${context.raw}`
                    }
                }
            }
        }
    });
}