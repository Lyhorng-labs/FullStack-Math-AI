//set up
//work as a translator
const { GoogleGenerativeAI} = require("@google/generative-ai"); 
const genAI= new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

//Choosing the brain
const model = genAI.getGenerativeModel({
    model: "gemini-3-flash-preview",
});

async function generateExercise(topic, difficulty){
    

    const prompt=`
        You are a top professional Grade 12 mathematic teacher in Cambodia.

        Generate ONE mathematics exercise in Khmer languange.

        Topic: ${topic}

        Difficulty: ${difficulty}

        "Please provide the exercise in Khmer. Use plain text only (no Markdown like ### or **).
        Wrap all math formulas in single dollar signs like $f(x)$.
        Ensure there are no spaces between Khmer characters and the math dollar signs."

        IMPORTANT RULE:
        _ Use proper Khmer education writing
        _ Use clean formatting
        _ Generate ONLY the question
        _ Do NOT generate solution
        _ Do NOT generate final answer
        Format Rules: > 
        1. Wrap ALL math in LaTeX.
        2. Use \\( ... \\) for inline math and \\[ ... \\] for centered equations.
        3. Do NOT use any Markdown bold (**) or bullet points.
        4. Use \\text{...} for Khmer words inside math formulas."
        
        Do not use English except mathematical notation.

    `;
    const result=await model.generateContent(prompt);
    const response=await result.response;
    return response.text();
}

async function generateAnswer(exercise){
    const prompt=`
        You are a Cambodian Grade 12 mathematic teacher.

        Solve this Cambodian Grade 12 mathematics exercise.
        
        Exercise:
        ${exercise}

        "Please provide the exercise in Khmer. Use plain text only (no Markdown like ### or **).
        Wrap all math formulas in single dollar signs like $f(x)$.
        Ensure there are no spaces between Khmer characters and the math dollar signs."

        IMPORTANT RULE:
        _ Use proper Khmer education writing
        _ Show step-by-step solution and tell why?
        _ Include final answer

        Format Rules: > 
        1. Wrap ALL math in LaTeX.
        2. Use \\( ... \\) for inline math and \\[ ... \\] for centered equations.
        3. Do NOT use any Markdown bold (**) or bullet points.
        4. Use \\text{...} for Khmer words inside math formulas."
        Do not use English except mathematical notation.
    `;
    const result=await model.generateContent(prompt);
    const response=await result.response;
    return response.text();
}
module.exports={
    generateExercise,
    generateAnswer
}