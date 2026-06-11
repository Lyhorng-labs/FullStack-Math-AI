const express = require('express');
const router = express.Router();
const { createClient } = require('@supabase/supabase-js');
const { generateExercise, generateAnswer, explainSelection } = require('../controllers/gemini');
const { getExerciseHistory, getTopicCounts } = require('../controllers/database');

// The "bouncer": verify the user's real Supabase login token before any AI route runs.
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function requireUser(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: "You must be logged in." });

  // Scan the card against Supabase — a faked token won't pass this.
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    return res.status(401).json({ error: "Your session is invalid or expired. Please log in again." });
  }
  req.user = data.user; // the REAL verified user — trust this, not req.body.userId
  next();
}

router.use(requireUser); // every /api/ai route below now requires a valid login

router.post("/generate-exercise", async (req, res) => {
  try {
    const { topic, difficulty } = req.body; //accept these data from client
    const exercise = await generateExercise(req.user.id, topic, difficulty);
    res.json({ exercise });
  } catch (error) {
    console.log(error);
    if (error.status === 429 || error.message?.includes("429")) {
      return res.status(429).json({
        error: "The AI is taking a short break (Rate Limit): Please try again in 1 minute!"
      });
    }
    if (error.status === 503 || error.message?.includes("503")) {
      return res.status(503).json({
        error: "The AI is busy right now (high demand). Please click Generate again in a moment."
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
    if (error.status === 503 || error.message?.includes("503")) {
      return res.status(503).json({
        error: "The AI is busy right now (high demand). Please click Generate again in a moment."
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
    const items = await getExerciseHistory(req.user.id);
    res.json({ items });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

router.post("/topic-counts", async (req, res) => {
  try {
    const counts = await getTopicCounts(req.user.id);
    res.json({ counts });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to fetch topic counts" });
  }
});

module.exports = router;
