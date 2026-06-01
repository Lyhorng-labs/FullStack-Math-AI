const express = require('express');
const router = express.Router();
const { submitEdit, logAnalytics } = require('../controllers/database');
const { createClient } = require('@supabase/supabase-js');

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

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

router.get('/dashboard-stats', async (req, res)=>{
  try{
    //fetch total students 
    const { count: studentCount, error: countError } = await supabaseAdmin
      .from('profiles')
      .select('*', { count: 'exact', head:true});
    
    //Fetch topic perfomance
    const { data: topicData, error: topicError } = await supabaseAdmin
      .from('exercise_history')
      .select('topic');

    //fetch student progression and Provinces
    const { data: studentData, error: studentError } = await supabaseAdmin
      .from('Student_progression')
      .select('user_id, total_attempts, day_streak, last_active_date');

    //fetch daily activity
    const { data: activityData, error: activityError }= await supabaseAdmin
      .from('admin_user_analytics')
      .select('session_start, device_type');

    const { data: regionData, error: regionError } = await supabaseAdmin
      .from('admin_user_analytics')
      .select('region');

    if (countError || topicError || studentError || activityError || regionError) {
      console.error("Supabase Error:", { countError, topicError, studentError, activityError, regionError });
      return res.status(500).json({ error: "Failed to fetch database records" });
    }

    res.status(200).json({
      totalStudents: studentCount,
      rawTopics: topicData,
      studentStats: studentData,
      rawActivity: activityData,
      rawRegions: regionData
        });
  }catch(error){
    console.error("Admin API Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
