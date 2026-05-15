require("dotenv").config();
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
    const {topic, difficulty}= req.body;
    const exercise= await generateExercise(topic, difficulty);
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