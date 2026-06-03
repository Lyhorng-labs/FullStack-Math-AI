const express = require('express');
const router = express.Router();
const { generateExercise, generateAnswer, explainSelection } = require('../controllers/gemini');
const { getExerciseHistory, getTopicCounts } = require('../controllers/database');

router.post("/generate-exercise", async (req, res) => {
  try {
    const { userId, topic, difficulty } = req.body; //accept these data from client
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized: You must be logged in to generate exercises." });
    }
    const exercise = await generateExercise(userId, topic, difficulty);
    res.json({ exercise });
  } catch (error) {
    console.log(error);
    if (error.status === 429 || error.message?.includes("429")) {
      return res.status(429).json({
        error: "The AI is taking a short break (Rate Limit): Please try again in 1 minute!"
      });
    }
    res.status(500).json({ error: "Failed to generate exercise" }); // 500 server error
  }
});

router.post("/generate-answer", async (req, res) => {
  try {
    const { exercise } = req.body;
    const answer = await generateAnswer(exercise);
    res.json({ answer });
  } catch (error) {
    console.log(error);
    if (error.status === 429 || error.message?.includes("429")) {
      return res.status(429).json({
        error: "The AI is taking a short break (Rate Limit): Please try again in 1 minute!"
      });
    }
    res.status(500).json({ error: "Failed to generate answer" });
  }
});

router.post("/explain", async (req, res) => {
  try {
    const { selection, context, history } = req.body;
    if (!selection || !selection.trim()) {
      return res.status(400).json({ error: "Selection is required." });
    }
    const explanation = await explainSelection(selection, context, history);
    res.json({ explanation });
  } catch (error) {
    console.log(error);
    if (error.status === 429 || error.message?.includes("429")) {
      return res.status(429).json({
        error: "The AI is taking a short break (Rate Limit): Please try again in 1 minute!"
      });
    }
    res.status(500).json({ error: "Failed to generate explanation" });
  }
});

router.post("/history", async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized: You must be logged in." });
    }
    const items = await getExerciseHistory(userId);
    res.json({ items });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

router.post("/topic-counts", async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized: You must be logged in." });
    }
    const counts = await getTopicCounts(userId);
    res.json({ counts });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to fetch topic counts" });
  }
});

module.exports = router;
