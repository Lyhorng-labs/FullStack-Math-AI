require("dotenv").config();
const { createClient }= require('@supabase/supabase-js');
const supabase= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const express= require('express');
const cors= require('cors')
const PORT=process.env.PORT;
const{
  generateExercise,
  generateAnswer
}=require("./gemini"); // telling it to go to gemini file

const app=express();
app.use(cors());
app.use(express.json())//work as a translator by intercept, check, tanslate, attach

app.post("/generate-exercise", async (req, res)=>{
  try{
    const {userId, topic, difficulty}= req.body;
    if (!userId){
      return res.status(401).json({ error: "Unauthorized: You must be logged in to generate exercises."})
    }
    const exercise= await generateExercise(userId, topic, difficulty);
    res.json({
      exercise
    });
  }catch(error){
    console.log(error);
    if (error.status === 429|| error.message?.include("429")){
      return res.status(429).json({
        error:"The AI is taking a short break (Rate Limit): Please try again in 1 minute!"
      });
    }
    res.status(500).json({
      error: "Failed to generate exercise"
    });
  }
});

app.post("/submit-edit", async (req, res)=>{
  try {
    const {userId, contentType, originalText, proposedText }=req.body;
    if (!proposedText || proposedText.trim() === "") {
      return res.status(400).json({ error: "Bad Request: Proposed text cannot be empty." });
    }

    //Insert into the staging area
    const {error}= await supabase
      .from('pending_edits')
      .insert({
        user_id: userId,
        content_type: contentType, 
        original_text: originalText,
        proposed_text: proposedText,
        status: 'pending'
      });
    
    if (error) throw error;

    res.json({message: "Edit submitted successfully! It is now pending admin review."});
  }catch(error){
    console.error("Error submitting edit:", error.message);
    res.status(500).json({ error: "Failed to submit edit to the moderation queue." });
  }
});

app.post("/log-analytics", async (req, res) =>{
  try{
    const { userId, country, region, deviceType }= req.body;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized: Missing user ID." });
    }

    // Insert into the Global Tracker table
    const { error } = await supabase
      .from('admin_user_analytics')
      .insert({
        user_id: userId,
        country: country || 'Unknown',
        region: region || 'Unknown',
        device_type: deviceType || 'desktop'
      });

    if (error) throw error;

    res.json({ message: "Analytics logged successfully!" });
  } catch(error){
    console.error("Error logging analytics:", error.message);
    res.status(200).json({ error: "Analytics skipped." });
  }
});

app.post("/generate-answer", async (req, res)=>{
  try{
    const {exercise}=req.body;
    const answer=await generateAnswer(exercise);
    res.json({
      answer
    });
  }catch(error){
    console.log(error);
    if (error.status === 429|| error.message?.include("429")){
      return res.status(429).json({
        error:"The AI is taking a short break (Rate Limit): Please try again in 1 minute!"
      });
    }
    res.status(500).json({
      error:"Failed to generate answer"
    });
  }
});
app.listen(PORT, ()=>{
  console.log(`server is running on port ${PORT}`);
});