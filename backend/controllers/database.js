// Supabase logic
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function submitEdit({ userId, contentType, originalText, proposedText }) {
  const { error } = await supabase
    .from('pending_edits')
    .insert({
      user_id: userId,
      content_type: contentType,
      original_text: originalText,
      proposed_text: proposedText,
      status: 'pending'
    });

  if (error) throw error;
}

async function getTopicCounts(userId) {
  const { data, error } = await supabase
    .from('exercise_history')
    .select('topic')
    .eq('user_id', userId);
  if (error) throw error;
  const counts = {};
  (data || []).forEach(row => {
    if (row.topic) counts[row.topic] = (counts[row.topic] || 0) + 1;
  });
  return counts;
}

async function getExerciseHistory(userId) {
  const { data, error } = await supabase
    .from('exercise_history')
    .select('id, topic, exercise_content, generated_at')
    .eq('user_id', userId)
    .order('generated_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

async function lookupGeo(ip) {
  // ipapi.co won't resolve loopback addresses, so skip the call on localhost.
  const isLocal = !ip || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('::ffff:127.');
  if (isLocal) {
    console.log('[geo] skipping local IP:', ip);
    return { country: null, region: null, lat: null, lng: null };
  }

  try {
    const res = await fetch(`https://ipwho.is/${ip}`);
    if (!res.ok) return { country: null, region: null, lat: null, lng: null };
    const geo = await res.json();
    if (!geo.success) {
      console.log('[geo] lookup failed for IP:', ip, '->', geo.message);
      return { country: null, region: null, lat: null, lng: null };
    }
    return {
      country: geo.country_code || null,
      region: geo.region || null,
      lat: typeof geo.latitude === 'number' ? geo.latitude : null,
      lng: typeof geo.longitude === 'number' ? geo.longitude : null,
    };
  } catch (err) {
    console.warn("Geo lookup failed, continuing without it:", err.message);
    return { country: null, region: null, lat: null, lng: null };
  }
}

async function logAnalytics({ userId, ip }) {
  const { country, region, lat, lng } = await lookupGeo(ip);

  const { error } = await supabase
    .from('admin_user_analytics')
    .insert({
      user_id: userId,
      country: country || 'Unknown',
      region: region || 'Unknown',
      latitude: lat,
      longitude: lng
    });

  if (error) throw error;
}

module.exports = {
  submitEdit,
  logAnalytics,
  getExerciseHistory,
  getTopicCounts
};
