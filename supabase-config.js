// Paste your values from Supabase: Project Settings > API
const SUPABASE_URL = 'https://ioerzvjdbnsaghmfzvdv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_qpHFQTZgVF0WYAYlv9y8Gg_b4XEpn38';
// The admin's account email (create this user in Supabase). The PIN is that account's password.
const ADMIN_EMAIL = 'miebakagefoundation@gmail.com';
// Where admin.html sends people who aren't signed in. Use 'index.html' if the files sit in the site root.
const HOME_URL = '../index.html';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });