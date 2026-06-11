export function typeset(element) {
    if (!window.MathJax) return;
    window.MathJax.typesetPromise([element]).catch((err) => console.error(err));
}

// Gemini sometimes emits \text{...} outside math delimiters, which MathJax
// leaves as literal text. Unwrap any \text{...} that isn't inside \(...\)/\[...\].
export function unwrapStrayText(s) {
    return s
        .split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/)
        .map((part, i) => (i % 2 === 1 ? part : part.replace(/\\text\{([^{}]*)\}/g, '$1')))
        .join('');
}
