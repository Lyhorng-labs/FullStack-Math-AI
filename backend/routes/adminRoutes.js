const express = require('express');
const router = express.Router();
const { submitEdit, logAnalytics } = require('../controllers/database');

router.post("/submit-edit", async (req, res) => {
  try {
    const { userId, contentType, originalText, proposedText } = req.body;
    if (!proposedText || proposedText.trim() === "") {
      return res.status(400).json({ error: "Bad Request: Proposed text cannot be empty." });
    }

    await submitEdit({ userId, contentType, originalText, proposedText });

    res.json({ message: "Edit submitted successfully! It is now pending admin review." });
  } catch (error) {
    console.error("Error submitting edit:", error.message);
    res.status(500).json({ error: "Failed to submit edit to the moderation queue." });
  }
});

router.post("/log-analytics", async (req, res) => {
  try {
    const { userId, country, region, deviceType } = req.body;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized: Missing user ID." });
    }

    await logAnalytics({ userId, country, region, deviceType });

    res.json({ message: "Analytics logged successfully!" });
  } catch (error) {
    console.error("Error logging analytics:", error.message);
    res.status(200).json({ error: "Analytics skipped." });
  }
});

module.exports = router;
