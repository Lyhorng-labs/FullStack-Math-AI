export function typeset(element) {
    if (!window.MathJax) return;
    window.MathJax.typesetPromise([element]).catch((err) => console.error(err));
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

// Gemini sometimes emits \text{...} outside math delimiters, which MathJax
// leaves as literal text. Unwrap any \text{...} that isn't inside \(...\)/\[...\].
export function unwrapStrayText(s) {
    return s
        .split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/)
        .map((part, i) => (i % 2 === 1 ? part : part.replace(/\\text\{([^{}]*)\}/g, '$1')))
        .join('');
}
