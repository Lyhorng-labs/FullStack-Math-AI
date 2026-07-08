export function typeset(element) {
    if (!window.MathJax) return;
    window.MathJax.typesetPromise([element])
        .then(() => fitMath(element))
        .catch((err) => console.error(err));
}


function fitMath(element) {
    const maxWidth = element.clientWidth;
    if (!maxWidth) return;
    element.querySelectorAll('mjx-container').forEach((c) => {
        c.style.fontSize = '';
        const full = c.scrollWidth;
        if (full > maxWidth) {
            const scale = Math.max(maxWidth / full, 0.6); // never below 60% size
            const base = parseFloat(getComputedStyle(c).fontSize) || 16;
            c.style.fontSize = `${base * scale}px`;
        }
    });
}


export function normalizeMath(s) {
    return s
        .replace(/\$\$([\s\S]*?)\$\$/g, (_, body) => `\\[${body}\\]`) 
        .replace(/\$\$/g, '')                                        
        .replace(/\$([^$\n]+?)\$/g, (_, body) => `\\(${body}\\)`)    
        .replace(/\$/g, '')                                          
        .replace(/\\\[\s*\\\]/g, '')                                 
        .replace(/\\\(\s*\\\)/g, '');                               
}


export function unwrapStrayText(s) {
    return s
        .split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/)
        .map((part, i) => (i % 2 === 1 ? part : part
            .replace(/\\text\{([^{}]*)\}/g, '$1')
            .replace(/\*\*([^*\n]+?)\*\*/g, '$1') 
            .replace(/^[ \t]*#{1,6}[ \t]+/gm, '') 
            .replace(/^[ \t]*\*[ \t]+/gm, '')     
            .replace(/^[ \t]*\*[ \t]*$/gm, '')))  
        .join('');
}
