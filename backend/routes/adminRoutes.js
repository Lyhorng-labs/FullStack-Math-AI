const express = require('express');
const router = express.Router();
const { submitEdit, logAnalytics, geoFromHeaders } = require('../controllers/database');
const { createClient } = require('@supabase/supabase-js');

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Missing auth token' });

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: 'Invalid session' });

  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (data.user.email?.trim().toLowerCase() !== adminEmail) {
    return res.status(403).json({ error: 'Not an admin' });
  }
  req.adminUser = data.user;
  next();
}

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
    const { userId } = req.body;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized: Missing user ID." });
    }

    // Cloudflare geolocates the visitor and passes it via CF-* headers (free, no rate limit).
    const geo = geoFromHeaders(req.headers);
    console.log('[geo] country=', req.headers['cf-ipcountry'], 'lat=', req.headers['cf-iplatitude'], 'lng=', req.headers['cf-iplongitude']);

    await logAnalytics({
      userId,
      geo
    });

    res.json({ message: "Analytics logged successfully!" });
  } catch (error) {
    console.error("Error logging analytics:", error.message);
    res.status(200).json({ error: "Analytics skipped." });
  }
});

// Heartbeat: upsert last_active so online/offline status works. Uses the
// service role (bypasses RLS) and upsert (creates the profile row if missing).
router.post("/ping", async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "Missing user ID." });

    const { error } = await supabaseAdmin
      .from('profiles')
      .upsert({ id: userId, last_active: new Date().toISOString() }, { onConflict: 'id' });

    if (error) {
      console.error("Ping upsert failed:", error.message);
      return res.status(500).json({ error: "Failed to update heartbeat." });
    }
    res.json({ ok: true });
  } catch (error) {
    console.error("Ping error:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get('/check', requireAdmin, (req, res) => {
  res.json({ ok: true });
});

router.get('/dashboard-stats', requireAdmin, async (req, res)=>{
  try{
    //Fetch topic perfomance
    const { data: topicData, error: topicError } = await supabaseAdmin
      .from('exercise_history')
      .select('topic');

    //fetch student progression and Provinces
    const { data: studentData, error: studentError } = await supabaseAdmin
      .from('Student_progression')
      .select('user_id, total_attempts, day_streak, last_active_date');

    //fetch daily activity + regions (single source)
    const { data: activityData, error: activityError }= await supabaseAdmin
      .from('admin_user_analytics')
      .select('user_id, session_start, region, country, latitude, longitude');

    //fetch auth users (email + banned flag) for the student table
    const { data: usersData, error: usersError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });

    //fetch last_seen heartbeat for online/offline status
    const { data: profilesData, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('id, last_active');

    if (topicError || studentError || activityError || usersError || profilesError) {
      console.error("Supabase Error:", { topicError, studentError, activityError, usersError, profilesError });
      return res.status(500).json({ error: "Failed to fetch database records" });
    }

    const lastSeenById = new Map((profilesData || []).map(p => [p.id, p.last_active]));

    const users = (usersData?.users || []).map(u => ({
      id: u.id,
      email: u.email,
      created_at: u.created_at,
      banned: !!u.banned_until,
      last_seen: lastSeenById.get(u.id) || null
    }));

    res.status(200).json({
      totalStudents: users.length,
      rawTopics: topicData,
      studentStats: studentData,
      rawActivity: activityData,
      users
        });
  }catch(error){
    console.error("Admin API Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get('/pending-edits', requireAdmin, async (req, res) => {
  try {
    const { data: edits, error: editsError } = await supabaseAdmin
      .from('pending_edits')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (editsError) {
      console.error("Supabase Error:", editsError);
      return res.status(500).json({ error: "Failed to fetch pending edits" });
    }

    const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    const emailById = new Map((usersData?.users || []).map(u => [u.id, u.email]));

    const enriched = (edits || []).map(e => ({
      ...e,
      user_email: emailById.get(e.user_id) || '—'
    }));

    res.status(200).json({ edits: enriched });
  } catch (error) {
    console.error("Pending edits API Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch('/pending-edits/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });
    }

    const { error } = await supabaseAdmin
      .from('pending_edits')
      .update({ status })
      .eq('id', id);

    if (error) {
      console.error("Supabase Error:", error);
      return res.status(500).json({ error: "Failed to update edit." });
    }

    res.status(200).json({ message: `Edit ${status}.` });
  } catch (error) {
    console.error("Update edit API Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
