# Mach Es — Setup Guide

## 1. Supabase Project Setup

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** → paste and run `supabase/schema.sql`
3. Copy your project URL and anon key from **Settings → API**
4. Create `.env.local` (copy from `.env.example`):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

## 2. Google OAuth

1. Supabase Dashboard → **Authentication → Providers → Google**
2. Enable Google, add your Google OAuth Client ID + Secret
3. Add `https://your-project.supabase.co/auth/v1/callback` as an authorized redirect URI in Google Cloud Console

## 3. Resend Email Setup (for Contact Form)

1. Sign up at [resend.com](https://resend.com)
2. Create an API key
3. **Important:** To send FROM a custom domain, verify your domain in Resend.
   - Until then, use `onboarding@resend.dev` as the `from` address (already set in the edge function) — this works for testing but only delivers to the email you signed up with on Resend.
   - To send to `gvlapoorva@gmail.com` in production: verify a domain and update the `from` field to `contact@yourdomain.com`
4. Add the API key to Supabase Edge Function secrets:
   ```
   supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxx
   ```

## 4. Deploy Edge Function

```bash
# Install Supabase CLI first: https://supabase.com/docs/guides/cli
supabase login
supabase link --project-ref your-project-ref
supabase functions deploy send-contact-email
```

## 5. Email Confirmation Setting

- For **immediate login after signup** (no email confirmation): 
  Supabase Dashboard → Authentication → Settings → **disable "Enable email confirmations"**
- For production, keep it enabled and the app handles the pending state gracefully.

## 6. Run Locally

```bash
npm install
npm run dev
```

## 7. Supabase Auth Redirect URLs

Add these to Supabase → Authentication → URL Configuration:
- Site URL: `http://localhost:5173` (dev) or your production URL
- Redirect URLs: `http://localhost:5173/**`
