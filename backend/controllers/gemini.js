//set up
//work as a translator
const { GoogleGenerativeAI} = require("@google/generative-ai"); 
const { createClient } = require('@supabase/supabase-js');

const genAI= new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

//Choosing the brain
const model = genAI.getGenerativeModel({
    model: "gemini-3-flash-preview",
});

const supabase=createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function generateExercise(userId, topic, difficulty){
    
    //Fetch recent history
    // data: historyData = const historyData = res.data;
    const { data: historyData, error: fetchError }= await supabase
        .from('exercise_history')
        .select('exercise_content')
        .eq('user_id', userId)
        .eq('topic', topic)
        .order('generated_at', { ascending: false})
        .limit(6);

    if (fetchError){
        console.error("Failed to fetch exercise history: ", fetchError);
    }
    let historyConstraint="";
    if (historyData && historyData.length >0){
        const pastProblems= historyData.map((row, index)=>
            `${index + 1}. ${row.exercise_content}`).join('\n');
        historyConstraint = `\nCRITICAL RULE: You MUST NOT generate any of the following exact exercises or near-identical variations:\n${pastProblems}\n`;
    }
    const prompt=`
        You are a top professional Grade 12 mathematics teacher in Cambodia.

        Generate ONE mathematics exercise in Khmer to prepare for upcoming BACII National Examination.
        YOU CAN USE THE PAST YEARS EXERCISE (1995-NOW) or GENERATE THE NEW ONE THAT NEVER EXIST BEFORE ESPECIALLY FOR HARD.

        Topic: ${topic}
        Difficulty: ${difficulty}
        ${historyConstraint}

        NOTE:

        IF the Topic is Limit, then generate 5 different questions. 
        IF the Topic is Integrals, then generate 5 different questions. 
        IF the Topic is Differential_Equations, then YOU should generate either first or second-order AS STANDARD BACII.
        Else if the Topic is Curve, the exercise should be in exponential or polynormial or Logarithm or Natural Log in one of this form: Polynormial or Fraction
        CONTENT RULES:
        - Write only in Khmer. Do not use English except for math notation.
        - Generate ONLY the question. Do NOT include the solution or the final answer.
        - Use clean, proper Khmer education writing.

        FORMAT RULES (very important):
        - Wrap ALL math expressions in \\( ... \\) for inline math or \\[ ... \\] for display math.
        - Do NOT use single dollar signs like $...$. Only use \\( ... \\) or \\[ ... \\].
        - Use \\text{...} ONLY when inserting Khmer words INSIDE a math expression. Never use \\text{} outside math.
        - Khmer punctuation such as "។", "៖", "៚" must be plain Khmer text. Never wrap them in \\text{} and never put them inside \\( ... \\).
        - Do NOT use Markdown: no **, no ##, no bullet points, no lists.
        - Output plain Khmer prose with math inserted using \\( ... \\) only.
    `;
    const result=await model.generateContent(prompt);
    const response=await result.response;
    const finalExerciseText= response.text();

    const { error: insertError } = await supabase
        .from('exercise_history')
        .insert({
            user_id: userId,
            topic: topic,
            exercise_content: finalExerciseText
        });
    if (insertError) {
        console.error("Failed to save new exercise to history:", insertError.message);
    } 
    return finalExerciseText;
}

async function explainSelection(selection, context, history) {
    const historyText = Array.isArray(history) && history.length
        ? history.map(m => `${m.role === 'user' ? 'សិស្ស' : 'គ្រូ'}: ${m.text}`).join('\n')
        : '';

    const prompt = `
        You are a Grade 12 mathematics teacher in Cambodia.

    The student is studying the exercise/answer below:
    ---
    ${context || '(no context)'}
    ---

    The student has selected this part and is asking for an explanation:
    "${selection}"

    ${historyText ? `Previous conversation:\n${historyText}\n` : ''}

    IMPORTANT RULES:
    _ Just give them hint only
    _ Answer in Khmer only (do not use English except for mathematical notation)
    _ Explain directly, briefly, and clearly. Do NOT start with phrases like "What a great question" or "Excellent"
    _ Do NOT repeat the student's question back to them
    _ If it is a mathematical symbol, explain its exact meaning
    _ If it is a solution step, explain why
    _ If it is a Khmer word, explain its meaning in the mathematical context

    CONTENT RULES:
        - Write only in Khmer. Do not use English except for math notation.
        - Generate ONLY the question. Do NOT include the solution or the final answer.
        - Use clean, proper Khmer education writing.
        - Don't anwer any questions that is not related to exercise

    FORMAT RULES (very important):
        - Wrap ALL math expressions in \\( ... \\) for inline math or \\[ ... \\] for display math.
        - Do NOT use single dollar signs like $...$. Only use \\( ... \\) or \\[ ... \\].
        - Use \\text{...} ONLY when inserting Khmer words INSIDE a math expression. Never use \\text{} outside math.
        - Khmer punctuation such as "។", "៖", "៚" must be plain Khmer text. Never wrap them in \\text{} and never put them inside \\( ... \\).
        - Do NOT use Markdown: no **, no ##, no bullet points, no lists.
        - Output plain Khmer prose with math inserted using \\( ... \\) only.

    Now answer directly:
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
}

async function generateAnswer(exercise){
    const prompt=`
        You are a Cambodian Grade 12 mathematics teacher.

        Solve this Cambodian Grade 12 mathematics exercise.

        Exercise:
        ${exercise}

        NOTE:
        ANSWER LINE BY LINE FOR READABILITY,  DON'T JUST ANSWER IN ONE PARAGRAPH.

        GRAPH RULE:
        IF the exercise asks to draw/sketch a curve,or Barabola, or Ellipse, or Hyperbola, append a fenced JSON block at the VERY END of your answer, in this exact format (no extra text inside the fence, only valid JSON):
        \`\`\`graph
        {
          "type": "graph",
          "data": {
            "functions": [
              { "expression": "<expression in x using ^ for power, exp(x), ln(x), sin(x), etc.>", "color": "blue", "label": "f(x) = ..." }
            ],
            "points": [ { "x": 0, "y": 0, "label": "(0,0)" } ],
            "settings": { "x_range": [-5, 5], "y_range": [-5, 5], "grid": true, "vertical_asymptotes": [] }
          }
        }
        \`\`\`
        Use "style": "dashed" inside a function entry for asymptote lines like y = 1.
        Do NOT describe the picture in Khmer prose — only the JSON block represents the graph.
        CONTENT RULES:
        - Write only in Khmer. Do not use English except for math notation.
        - Show a clear step-by-step solution and explain why each step works.
        - Include the final answer.

        FORMAT RULES (very important):
        - Wrap ALL math expressions in \\( ... \\) for inline math or \\[ ... \\] for display math.
        - Do NOT use single dollar signs like $...$. Only use \\( ... \\) or \\[ ... \\].
        - Use \\text{...} ONLY when inserting Khmer words INSIDE a math expression. Never use \\text{} outside math.
        - Khmer punctuation such as "។", "៖", "៚" must be plain Khmer text. Never wrap them in \\text{} and never put them inside \\( ... \\).
        - Do NOT use Markdown: no **, no ##, no bullet points, no lists.
        - Output plain Khmer prose with math inserted using \\( ... \\) only.
        CRITICAL MATH FORMATTING RULE FOR VARIATION TABLES (តារាងអថេរភាព):
        You MUST NEVER use markdown tables or plain text with "|" characters. 
        You MUST use the LaTeX \\begin{array} environment with alternating columns for values and signs.
        For asymptotes, use "||" directly inside the cell.
        Use this EXACT template structure:
        $$
        \\begin{array}{|c|ccccccccc|}
        \\hline
        x & -\\infty & & 1 & & 2 & & 3 & & +\\infty \\\\
        \\hline
        f'(x) & & + & 0 & - & || & - & 0 & + & \\\\
        \\hline
        f(x) & -\\infty & \\nearrow & 1 & \\searrow & -\\infty \\, || \\, +\\infty & \\searrow & 5 & \\nearrow & +\\infty \\\\
        \\hline
        \\end{array}
        $$
    `;
    const result=await model.generateContent(prompt);
    const response=await result.response;
    return response.text();
}
module.exports={
    generateExercise,
    generateAnswer,
    explainSelection
}