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
        .from('excersie_content')
        .from('user_id', userId)
        .from('topic', topic)
        .order('generated-at', { ascending: false})
        .limit(5);

    if (fetchError){
        console.error("Faild to fetch exercise history: ", fetchError);
        return []
    }
    let historyConstraint="";
    if (historyData && historyData.length >0){
        const pastProblem= historyData.map((row, index)=>
            `${index + 1}. ${row.exercise_content}`).join('\n');
        historyConstraint = `\nCRITICAL RULE: You MUST NOT generate any of the following exact exercises or near-identical variations:\n${pastProblems}\n`;
    }
    const prompt=`
        You are a top professional Grade 12 mathematic teacher in Cambodia.

        Generate ONE mathematics exercise in Khmer languange.

        Topic: ${topic}

        Difficulty: ${difficulty}

        ${historyConstraint}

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