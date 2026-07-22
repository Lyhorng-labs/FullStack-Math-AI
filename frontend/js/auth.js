import {showToast} from './toast.js'
import {supabase} from './api.js'
import {API_BASE} from './config.js'
import {resetExerciseUI} from './exercise.js'
import {loadDashboard} from './progression.js'
//creating an object box of DOM Element Cache
let els={};
let currentSession = null;

export function isLoggedIn(){
    return currentSession !== null;
}

export function initAuth(){
    els ={
        overlay: document.getElementById('auth-overlay'),
        login: document.getElementById('log-in-section'),
        signup: document.getElementById('sign-up'),
        loginForm: document.getElementById('auth-login'),
        signupForm: document.getElementById('auth-signup'),
        loginError: document.getElementById('login-error'),
        signupError: document.getElementById('signup-error'),
        logoutBtn: document.querySelector(".btn-logout")
        
    }

    document.getElementById('go-to-signup')?.addEventListener('click', ()=> openAuth('signup'));
    document.getElementById('go-to-login')?.addEventListener('click', ()=>openAuth('login'));
    
    

    els.overlay.addEventListener('click', (e) =>{
        if(e.target === els.overlay) closeAuth();
    });

    document.addEventListener('keydown', (e)=>{
        if(e.key === 'Escape' && els.overlay.classList.contains('active')) closeAuth();
    });

    document.querySelectorAll('.toggle-password').forEach((btn)=>{
        btn.addEventListener('click', ()=> togglePassword(btn));
    });

    els.loginForm.addEventListener('submit', handleLogin);
    els.signupForm.addEventListener('submit', handleSignup);
    els.logoutBtn?.addEventListener('click', handleLogout);

    document.getElementById('google-login-btn')?.addEventListener('click', handleGoogleAuth);
    document.getElementById('google-signup-btn')?.addEventListener('click', handleGoogleAuth);

    async function checkCurrentSession(){
        const {data, error}= await supabase.auth.getSession();
        if (error) console.error("Error loading session", error.message);

        currentSession = data.session || null;
        updateAuthUI(currentSession !== null);

        if (currentSession) {
            updateLastSeen(); // mark online right away, don't wait for the interval
            if (await redirectIfAdmin(currentSession.access_token)) return;
            trackUserSession();
        }
    }
    checkCurrentSession();

    supabase.auth.onAuthStateChange(async (event, session) => {
        currentSession = session || null;
        updateAuthUI(currentSession !== null);
        loadDashboard();

        if (currentSession && event === 'SIGNED_IN') {
            updateLastSeen(); // mark online right away, don't wait for the interval
            if (await redirectIfAdmin(currentSession.access_token)) return;
            trackUserSession();
        }
    });

    // Refresh "last seen" every 2 minutes — must be shorter than the 5-min
    // "online" window so a logged-in user's heartbeat never goes stale.
    setInterval(updateLastSeen, 120000);
}

async function updateLastSeen() {
    if (!currentSession) return;
    try {
        await fetch(`${API_BASE}/api/admin/ping`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentSession.user.id })
        });
    } catch (error) {
        console.warn('Heartbeat ping failed. Ignoring.', error.message);
    }
}

function updateAuthUI(loggedIn){
    const loginBtn = document.querySelector('.btn-login');
    const signupBtn = document.querySelector('.btn-signup');
    const logoutBtn = document.querySelector('.btn-logout');
    
    if (loginBtn) loginBtn.hidden = loggedIn;
    if (signupBtn) signupBtn.hidden = loggedIn;
    if (logoutBtn) logoutBtn.hidden = !loggedIn;
    
}


export function openAuth(view='login'){ // view ='login' sets up Default Parameter
    clearErrors();
    setView(view);
    els.overlay.classList.add('active');
    els.overlay.setAttribute('aria-hidden', 'false'); //aria-hidden operate true ignore everything or false show screen is active
    const firstInput = (view === 'signup' ? els.signup : els.login).querySelector('input');
    setTimeout(() => firstInput?.focus(), 50);
}

export function closeAuth(){
    if (document.activeElement) {
        document.activeElement.blur(); 
    }
    els.overlay.classList.remove('active');
    els.overlay.setAttribute('aria-hidden', 'true');
    clearErrors();
    els.loginForm.reset();
    els.signupForm.reset();
}
function setView(view){
    if (view === 'signup'){
        els.signup.classList.remove('hidden'); 
        els.login.classList.add('hidden');
    }else{
        els.signup.classList.add('hidden');
        els.login.classList.remove('hidden');
    }
}
const EYE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const EYE_OFF_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
function togglePassword(btn){
    const input= document.getElementById(btn.dataset.target);
    if (!input)return;
    const showing =input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    btn.innerHTML = showing ? EYE_ICON : EYE_OFF_ICON;
}
async function handleSignup(e){
    e.preventDefault();
    const name = document.getElementById('signup-fullname').value.trim();
    const emailInput= document.getElementById('signup-email');
    const password= document.getElementById('signup-password').value;

    const error=
        (!name && 'Please enter your full name.') ||
        validateEmail(emailInput) ||
        validatePassword(password);
    if (error) return showError(els.signupError, error);

    const res= await supabase.auth.signUp({
        email: emailInput.value.trim(),
        password: password
    }); 
    if (res.error){
        return showError(els.signupError, res.error.message);
    }
    closeAuth();
    showToast(`Account created. Welcome, ${name}!`);
}
async function handleLogin(e){
    e.preventDefault();
    const emailInput= document.getElementById('login-email');
    const password= document.getElementById('login-password').value;

    if (!emailInput.value || !password){
        return showError(els.loginError, "Please enter both email and password.");
    }

    const res= await supabase.auth.signInWithPassword({
        email: emailInput.value.trim(),
        password: password
    });
    if (res.error){
        return showError(els.loginError, res.error.message);
    }
    if (await redirectIfAdmin(res.data?.session?.access_token)) return;
    closeAuth();
    showToast(` Welcome back !`);
}

async function redirectIfAdmin(token) {
    if (!token) return false;
    try {
        const check = await fetch(`${API_BASE}/api/admin/check`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (check.ok) {
            window.location.href = 'admin.html';
            return true;
        }
    } catch (_) { /* network error — fall through to user flow */ }
    return false;
}

function validateEmail(input){
    if (!input.value.trim()) return 'Email is required.';
    if(!input.checkValidity()) return 'Enter a valid email address.';
    return null;
}
function validatePassword(password) {
    if (!password) return 'Password is required.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    return null;
}

function showError(node, message) {
    node.textContent = message;
    node.classList.add('visible');
}

function clearErrors() {
    if(els.loginError){
        els.loginError.textContent='';
        els.loginError.classList.remove('visible');
    }
    if(els.signupError){
        els.signupError.textContent='';
        els.signupError.classList.remove('visible');
    }
    // [els.loginError, els.signupError].forEach((n) => {
    //     if (!n) return;
    //     n.textContent = '';
    //     n.classList.remove('visible');
    // });
}


async function handleGoogleAuth(){
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) showToast(`Google sign-in failed: ${error.message}`);
}

async function handleLogout(){
    const {error} = await supabase.auth.signOut();
    if (error){
        showToast(`Error signing out: ${error.message}`);
        return;
    }
    resetExerciseUI();
    showToast("Logged out successfully.");
}

async function trackUserSession() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        await fetch(`${API_BASE}/api/admin/log-analytics`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: session.user.id })
        });
    } catch (error) {
        console.warn("Analytics request failed. Ignoring.", error.message);
    }
}
