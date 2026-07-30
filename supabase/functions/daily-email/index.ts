import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!
const APP_URL = Deno.env.get('APP_URL') || 'https://maches.study'
const FROM = 'Mach Es <maches.study@gmail.com>'

function toDateStr(d: Date) { return d.toISOString().slice(0, 10) }
function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r }

function computeStreak(actDates: string[], freezeDates: string[]): number {
  const actSet = new Set(actDates)
  const fzSet = new Set(freezeDates)
  let d = new Date(); d.setHours(0,0,0,0)
  let streak = 0
  while (actSet.has(toDateStr(d)) || fzSet.has(toDateStr(d))) {
    streak++
    d = addDays(d, -1)
  }
  return streak
}

function subjectLine(name: string, streak: number, points: number): string {
  if (streak >= 30) return `🔥 ${name}, you're on FIRE — ${streak} days straight!`
  if (streak >= 14) return `⚡ ${streak}-day streak, ${name}! Spider-Man would be proud.`
  if (streak >= 7)  return `🕷️ One week strong, ${name}! Keep swinging.`
  if (streak >= 3)  return `${name}, your streak is building — don't drop it now!`
  if (streak === 0) return `${name}, your streak needs you today — suit up! 🕷️`
  return `${name}, day ${streak} — every rep counts. Keep going!`
}

function buildHtml(name: string, streak: number, maxStreak: number, points: number, freezes: number, pendingTodos: number, pendingHabits: number): string {
  const streakMsg = streak === 0
    ? `<p style="color:#e63946;font-weight:600">⚠️ Your streak is at 0 — but today is a fresh start. One check-in is all it takes.</p>`
    : `<p>🔥 You're on a <strong>${streak}-day streak</strong> (personal best: ${maxStreak} days). Don't let it snap!</p>`

  const nudge = (pendingTodos > 0 || pendingHabits > 0)
    ? `<p style="margin-top:12px">📋 Quick heads-up: you have <strong>${pendingTodos} pending to-do${pendingTodos !== 1 ? 's' : ''}</strong>${pendingHabits > 0 ? ` and <strong>${pendingHabits} habit${pendingHabits !== 1 ? 's' : ''}</strong> left to tick today` : ''}. Small wins add up.</p>`
    : `<p style="margin-top:12px;color:#22c55e">✅ All caught up — you're crushing it today!</p>`

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a1a;font-family:'Segoe UI',system-ui,sans-serif;color:#f0f0f0">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a1a;padding:40px 20px">
    <tr><td align="center">
      <table width="100%" style="max-width:560px;background:#12122a;border-radius:16px;border:1px solid #2a2a4a;overflow:hidden">

        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#1a1a2e,#16213e);padding:32px 36px;text-align:center;border-bottom:1px solid #2a2a4a">
          <div style="width:48px;height:48px;background:#e63946;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:1rem;color:#fff;margin-bottom:12px">ME</div>
          <h1 style="margin:0;font-size:1.4rem;font-weight:700;color:#fff">Mach Es</h1>
          <p style="margin:6px 0 0;color:#a0a0b0;font-size:0.88rem">Your daily productivity briefing</p>
        </td></tr>

        <!-- Body -->
        <tr><td style="padding:32px 36px">
          <p style="font-size:1.05rem;margin:0 0 20px">Hey <strong>${name}</strong> 👋</p>

          ${streakMsg}

          <!-- Stats row -->
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border-radius:10px;overflow:hidden;border:1px solid #2a2a4a">
            <tr>
              <td style="padding:16px;text-align:center;border-right:1px solid #2a2a4a;background:#1a1a2e">
                <div style="font-size:1.6rem;font-weight:800;color:#e63946">${streak}</div>
                <div style="font-size:0.72rem;color:#a0a0b0;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px">Current Streak</div>
              </td>
              <td style="padding:16px;text-align:center;border-right:1px solid #2a2a4a;background:#1a1a2e">
                <div style="font-size:1.6rem;font-weight:800;color:#a78bfa">${points}</div>
                <div style="font-size:0.72rem;color:#a0a0b0;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px">Total Points</div>
              </td>
              <td style="padding:16px;text-align:center;background:#1a1a2e">
                <div style="font-size:1.6rem;font-weight:800;color:#60a5fa">${freezes}</div>
                <div style="font-size:0.72rem;color:#a0a0b0;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px">Freezes Left</div>
              </td>
            </tr>
          </table>

          ${nudge}

          <p style="margin-top:20px;color:#a0a0b0;font-size:0.88rem;line-height:1.6">
            With great productivity comes great responsibility. 🕷️<br>
            Log in, tick something off, and keep that streak alive.
          </p>
        </td></tr>

        <!-- CTA -->
        <tr><td style="padding:0 36px 32px;text-align:center">
          <a href="${APP_URL}/dashboard" style="display:inline-block;padding:14px 36px;background:#e63946;color:#fff;font-weight:700;font-size:0.95rem;border-radius:10px;text-decoration:none;box-shadow:0 4px 20px rgba(230,57,70,0.4)">
            Open Mach Es →
          </a>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:20px 36px;border-top:1px solid #2a2a4a;text-align:center">
          <p style="margin:0;font-size:0.75rem;color:#555577">
            You're receiving this because you have a Mach Es account.<br>
            © ${new Date().getFullYear()} Mach Es
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`
}

serve(async (req) => {
  // Allow manual trigger via POST or scheduled cron
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Fetch all users with profiles
    const { data: profiles, error: profErr } = await admin.from('profiles').select('id, name')
    if (profErr) throw new Error(profErr.message)

    const today = toDateStr(new Date())
    let sent = 0, failed = 0

    for (const profile of (profiles || [])) {
      try {
        const uid = profile.id

        // Get user email
        const { data: { user } } = await admin.auth.admin.getUserById(uid)
        if (!user?.email) continue

        // Fetch activity data in parallel
        const [
          { data: logs },
          { data: freezes },
          { data: todos },
          { data: habits },
          { data: habitChecks },
        ] = await Promise.all([
          admin.from('points_log').select('created_at, points').eq('user_id', uid),
          admin.from('streak_freezes').select('*').eq('user_id', uid),
          admin.from('todos').select('done').eq('user_id', uid),
          admin.from('habits').select('id').eq('user_id', uid),
          admin.from('habit_checks').select('habit_id').eq('user_id', uid).eq('date', today),
        ])

        const actDates = [...new Set((logs || []).map((l: any) => l.created_at.slice(0, 10)))]
        const fzUsed = (freezes || []).filter((f: any) => f.used_on).map((f: any) => f.used_on)
        const fzAvail = Math.min((freezes || []).filter((f: any) => !f.used_on).length, 2)
        const totalPoints = (logs || []).reduce((a: number, l: any) => a + l.points, 0)

        const streak = computeStreak(actDates, fzUsed)
        const maxStreak = (() => {
          const sorted = [...actDates].sort()
          let max = streak, cur = 1
          for (let i = 1; i < sorted.length; i++) {
            const diff = (new Date(sorted[i]).getTime() - new Date(sorted[i-1]).getTime()) / 86400000
            if (diff === 1) { cur++; if (cur > max) max = cur } else cur = 1
          }
          return max
        })()

        const pendingTodos = (todos || []).filter((t: any) => !t.done).length
        const checkedHabitIds = new Set((habitChecks || []).map((c: any) => c.habit_id))
        const pendingHabits = (habits || []).filter((h: any) => !checkedHabitIds.has(h.id)).length

        const name = profile.name || user.email.split('@')[0]
        const subject = subjectLine(name, streak, totalPoints)
        const html = buildHtml(name, streak, maxStreak, totalPoints, fzAvail, pendingTodos, pendingHabits)

        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ from: FROM, to: [user.email], subject, html }),
        })

        if (res.ok) sent++ else failed++
      } catch (_) { failed++ }
    }

    return new Response(JSON.stringify({ sent, failed }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
