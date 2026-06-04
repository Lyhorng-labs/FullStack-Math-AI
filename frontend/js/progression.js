import { supabase } from './api.js';

export async function recordExerciseGeneration(){
    const {data: {session}}=await supabase.auth.getSession();
    if(!session) return;

    const userId= session.user.id;
    const todayStr= new Date().toISOString().split('T')[0];

    const {data : stats}= await supabase
        .from('Student_progression')
        .select('total_attempts, day_streak, last_active_date')//last_active_date for store streak
        .eq('user_id', userId)
        .maybeSingle();

    let newAttemps = 1;
    let newStreak= 1;
    if (stats){
        newAttemps= Number(stats.total_attempts) + 1;
        const lastActive= stats.last_active_date;
        const lastDate= new Date(lastActive);
        const todayDate = new Date(todayStr);
        const diffTime = Math.abs(todayDate - lastDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (todayStr === lastActive){
            newStreak = stats.day_streak;
        } else if (diffDays === 1) {
            newStreak= Number(stats.day_streak) + 1;
        }else {
            newStreak =1;
        }
        
    }

    const {error}= await supabase
        .from('Student_progression')
        .upsert([
            {
                user_id: userId,
                total_attempts: newAttemps,
                day_streak: newStreak,
                last_active_date: todayStr,
                updated_at: new Date().toISOString()
            }
        ]);

    if (!error){
        updateDashboardUI(newAttemps, newStreak);
    }else {
        console.error("Failed to save progression: ", error.message);
    }
}

export function updateDashboardUI(attempts, streak){
    const attemptsDisplay = document.getElementById('totalExercises');
    const streakDisplay = document.getElementById('dayStreak');
    if (attemptsDisplay) attemptsDisplay.textContent = attempts;
    if (streakDisplay) streakDisplay.textContent = streak;
}
// Sequence tracker to prevent Asynchronous Race Conditions.
// Ensures that older, slower database fetches are ignored 
// so they don't accidentally overwrite newer data requests.
let loadSeq = 0;
export async function loadDashboard(){
    const mySeq = ++loadSeq;
    const {data: {session}} = await supabase.auth.getSession();
    if (!session){
        if (mySeq !== loadSeq) return;
        updateDashboardUI(0, 0);
        return;
    }

    const {data: stats, error} = await supabase
        .from('Student_progression')
        .select('total_attempts, day_streak, last_active_date')
        .eq('user_id', session.user.id)
        .maybeSingle();
    if (mySeq !== loadSeq) return;
    if (error) {
        console.error("Failed to load progression:", error.message);
    }
    if (stats){
        const streak = isStreakAlive(stats.last_active_date) ? stats.day_streak : 0;
        updateDashboardUI(stats.total_attempts, streak);
    } else {
        updateDashboardUI(0, 0);
    }
}

function isStreakAlive(lastActiveDate) {
    if (!lastActiveDate) return false;
    const todayStr = new Date().toISOString().split('T')[0];
    const diffDays = Math.round(
        (new Date(todayStr) - new Date(lastActiveDate)) / (1000 * 60 * 60 * 24)
    );
    return diffDays <= 1;
}