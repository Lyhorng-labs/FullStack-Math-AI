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

async function logAnalytics({ userId, country, region, deviceType }) {
  const { error } = await supabase
    .from('admin_user_analytics')
    .insert({
      user_id: userId,
      country: country || 'Unknown',
      region: region || 'Unknown',
      device_type: deviceType || 'desktop'
    });

  if (error) throw error;
}

module.exports = {
  submitEdit,
  logAnalytics
};
