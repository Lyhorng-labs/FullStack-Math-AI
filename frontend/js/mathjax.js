export function typeset(element) {
    if (!window.MathJax) return;
    window.MathJax.typesetPromise([element]).catch((err) => console.error(err));
}
