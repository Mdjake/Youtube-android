// StudyTube config.
// Anon key publishable hai — APK mein rehna theek hai.
// Asli secrets (Groq key) server pe hain, yahan nahi.

export const SUPABASE_URL = 'https://pfqwhrjalqnvscewfurq.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmcXdocmphbHFudnNjZXdmdXJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3NTM2NjksImV4cCI6MjExMDMyOTY2OX0.Jd46nVMutR31cZnm3XF0WKWCEUzUg-Ugq1myg69HFpw';

/** Edge function base — search, video metadata, signup. */
export const API_BASE = `${SUPABASE_URL}/functions/v1/studytube`;

export const APP_NAME = 'StudyTube';
