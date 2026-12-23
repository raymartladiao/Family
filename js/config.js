// Supabase dashboard > Project Settings > API keys. Never put the service_role/secret key here.
const SUPABASE_URL = 'https://dvxflvvkhjsfjyafuwnt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_wpIC8zLGnBGurNlJHYknHw_GhuxxGU9';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const fmt = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-PH', { dateStyle: 'long' }) : '';
async function signed(rows) {
  const paths = rows.map(r => r.path).filter(Boolean);
  if (paths.length) {
    const { data } = await db.storage.from('media').createSignedUrls(paths, 3600);
    const map = Object.fromEntries((data || []).map(x => [x.path, x.signedUrl]));
    rows.forEach(r => r.url = map[r.path]);
  }
  return rows;
}
async function upload(file, folder) {
  const path = `${folder}/${crypto.randomUUID()}.${file.name.split('.').pop().toLowerCase()}`;
  const { error } = await db.storage.from('media').upload(path, file);
  if (error) throw error;
  return path;
}