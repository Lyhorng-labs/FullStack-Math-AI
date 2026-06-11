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

// Cloudflare geolocates every request for free and adds the result as headers.
// CF-IPCountry is always present; the lat/lng/region headers require the
// "Add visitor location headers" Managed Transform to be enabled in Cloudflare.
function geoFromHeaders(headers) {
  const cc = headers['cf-ipcountry'];
  // XX = unknown, T1 = Tor — treat both as no country.
  const country = cc && cc !== 'XX' && cc !== 'T1' ? cc : null;
  const lat = parseFloat(headers['cf-iplatitude']);
  const lng = parseFloat(headers['cf-iplongitude']);
  return {
    country,
    region: headers['cf-region'] || null,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

async function logAnalytics({ userId, geo }) {
  const { country, region, lat, lng } = geo || {};

  const { error } = await supabase
    .from('admin_user_analytics')
    .insert({
      user_id: userId,
      country: country || 'Unknown',
      region: region || 'Unknown',
      latitude: Number.isFinite(lat) ? lat : null,
      longitude: Number.isFinite(lng) ? lng : null
    });

  if (error) throw error;
}

module.exports = {
  submitEdit,
  logAnalytics,
  geoFromHeaders,
  getExerciseHistory,
  getTopicCounts
};
