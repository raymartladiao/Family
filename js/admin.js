const main = document.querySelector('main'), out = document.querySelector('#out');
const base = ['title', 'description', 'item_date'];
const T = { albums: base, photos: [...base, 'circa', 'location', 'generation', 'album_id', 'featured', 'file'], videos: [...base, 'album_id', 'file'], family_stories: [...base, 'featured', 'file'], timeline_events: [...base, 'file'], family_members: [...base, 'generation', 'file'], family_relationships: ['member_id', 'relation', 'related_id'], time_capsules: [...base, 'file'], family_events: [...base, 'kind'], memory_submissions: [] };
const label = (t, f) => f === 'title' && t === 'family_members' ? 'Name' : f === 'item_date' ? (t === 'family_members' ? 'Birth date' : t === 'time_capsules' ? 'Unlock date' : 'Date') : f === 'relation' ? 'First person is the ___ of the second' : f.replace('circa', 'year is estimated').replace('_id', '').replace('_', ' ');
let current = 'photos';
const check = r => { if (r.error) throw r.error; return r.data; };

function login(msg = '') {
  out.hidden = true;
  main.innerHTML = `<h1>Sign in</h1><form><label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" required></label><button>Sign in</button><output>${esc(msg)}</output></form>`;
  main.querySelector('form').onsubmit = async e => { e.preventDefault(); const { error } = await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target))); error ? login(error.message) : start(); };
}
async function start() {
  const { data } = await db.auth.getSession();
  if (!data.session) return login();
  const { data: ok } = await db.rpc('is_admin');
  if (!ok) { await db.auth.signOut(); return login('This account is not an administrator.'); }
  out.hidden = false; show();
}
out.onclick = async () => { await db.auth.signOut(); login(); };

async function field(t, f, v) {
  let input;
  if (f === 'description') input = `<textarea name="${f}" rows="4">${esc(v)}</textarea>`;
  else if (f === 'file') input = `<input type="file" name="file" accept="${t === 'videos' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'}">`;
  else if (f === 'featured' || f === 'circa') input = `<input type="checkbox" name="${f}" ${v ? 'checked' : ''}>`;
  else if (f === 'relation' || f === 'kind') input = `<select name="${f}">${(f === 'kind' ? ['birthday', 'anniversary'] : ['parent', 'spouse']).map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  else if (f.endsWith('_id')) { const rows = check(await db.from(f === 'album_id' ? 'albums' : 'family_members').select('id,title').order('title')); input = `<select name="${f}" ${f === 'album_id' ? '' : 'required'}><option value="">None</option>${rows.map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(r.title)}</option>`).join('')}</select>`; }
  else input = `<input name="${f}" type="${f === 'item_date' ? 'date' : f === 'generation' ? 'number' : 'text'}" value="${esc(v ?? (f === 'generation' ? 1 : ''))}" ${f === 'title' || (t === 'time_capsules' && f === 'item_date') ? 'required' : ''}>`;
  return `<label>${label(t, f)}${input}</label>`;
}

async function show(edit = {}) {
  try {
    const t = current, rows = await signed(check(await db.from(t).select('*').order('created_at', { ascending: false })));
    const inbox = t === 'memory_submissions', rel = t === 'family_relationships';
    const fields = await Promise.all(T[t].map(f => field(t, f, edit[f])));
    const members = rel ? check(await db.from('family_members').select('id,title')) : [];
    const name = id => members.find(m => m.id === id)?.title;
    main.innerHTML = `<select id="tab">${Object.keys(T).map(k => `<option value="${k}" ${k === t ? 'selected' : ''}>${k.replaceAll('_', ' ')}</option>`).join('')}</select>${inbox ? '<h2>Submissions to review</h2>' : `<h2>${edit.id ? 'Edit' : 'Add'}</h2><form>${fields.join('')}<button>Save</button><output></output></form>`}<div>${rows.map(r => `<div class="row" data-id="${r.id}"><span>${rel ? esc(`${name(r.member_id)} is ${r.relation} of ${name(r.related_id)}`) : `<b>${esc(r.title)}</b> ${inbox ? esc(`from ${r.sender}: ${r.description}`) : r.published ? '(published)' : '(draft)'}`}</span>${r.url ? `<a href="${r.url}" target="_blank">View file</a>` : ''}${inbox ? '<button data-a="photo">Approve</button>' : rel ? '' : `<button data-a="edit">Edit</button><button data-a="toggle">${r.published ? 'Unpublish' : 'Publish'}</button>`}<button data-a="del">Delete</button></div>`).join('') || '<p>Nothing here yet.</p>'}</div>`;
    tab.onchange = () => { current = tab.value; show(); };
    const form = main.querySelector('form');
    if (form) form.onsubmit = async e => {
      e.preventDefault(); const btn = form.querySelector('button'), msg = form.querySelector('output'); btn.disabled = true; msg.textContent = 'Saving…';
      try {
        const d = Object.fromEntries(new FormData(form)), file = d.file; delete d.file;
        if (T[t].includes('featured')) d.featured = !!d.featured;
        if (T[t].includes('circa')) d.circa = !!d.circa;
        for (const k in d) if (d[k] === '') d[k] = null;
        if (file?.size) d.path = await upload(file, t);
        check(edit.id ? await db.from(t).update(d).eq('id', edit.id) : await db.from(t).insert(d));
        show();
      } catch (err) { msg.textContent = 'Not saved: ' + err.message; btn.disabled = false; }
    };
    main.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const r = rows.find(x => x.id === b.closest('.row').dataset.id), a = b.dataset.a;
      try {
        if (a === 'edit') return show(r);
        if (a === 'toggle') check(await db.from(t).update({ published: !r.published }).eq('id', r.id));
        if (a === 'photo') check(await db.from(r.path ? 'photos' : 'family_stories').insert({ title: r.title, description: `${r.description}\nShared by ${r.sender}`, path: r.path, item_date: today(), published: true }));
        if (a === 'del' && !confirm('Delete this permanently?')) return;
        if (a === 'del' || a === 'photo') { check(await db.from(t).delete().eq('id', r.id)); if (a === 'del' && r.path) await db.storage.from('media').remove([r.path]); }
        show();
      } catch (err) { alert(err.message); }
    });
  } catch (e) { main.textContent = e.message; }
}
start();
