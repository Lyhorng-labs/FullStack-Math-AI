import {showToast} from './toast.js'
//creating an object box of DOM Element Cache
let els={};

export function initAuth(){
    els ={
        overlay: document.getElementById('auth-overlay'),
        login: document.getElementById('log-in-section'),
        signup: document.getElementById('sign-up'),
        loginForm: document.getElementById('auth-login'),
        signupForm: document.getElementById('auth-signup'),
        loginError: document.getElementById('login-error'),
        signupError: document.getElementById('signup-error')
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
function togglePassword(btn){
    const input= document.getElementById(btn.dataset.target);
    if (!input)return;
    const showing =input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    btn.textContent = showing ? '👁' : '🙈';
}
function handleSignup(e){
    e.preventDefault();
    const name = document.getElementById('signup-fullname').value.trim();
    const emailInput= document.getElementById('signup-email');
    const password= document.getElementById('signup-password').value;

    const error=
        (!name && 'Please enter your full name.') ||
        validateEmail(emailInput) ||
        validatePassword(password);
    if (error) return showError(els.signupError, error);

    closeAuth();
    showToast(`Account created. Welcome, ${name}!`);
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