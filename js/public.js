const PAGES = { home:'Home', history:'Our History', timeline:'Timeline', tree:'Generations', photos:'Photo Archive', albums:'Albums', stories:'Stories' };
const MORE = { family:'Our Family', videos:'Videos', capsule:'Time Capsule', calendar:'Calendar', share:'Share a Memory' };
const main = document.querySelector('main'), dialog = document.querySelector('dialog'), top_ = document.querySelector('#top');
const links = o => Object.entries(o).map(([k, v]) => `<a href="#${k}">${v}</a>`).join('');
top_.innerHTML = links(PAGES); document.querySelector('#more').innerHTML = links({ ...PAGES, ...MORE });
document.querySelector('#year').textContent = new Date().getFullYear();
document.querySelector('#menu').onclick = () => top_.classList.toggle('open');
document.querySelector('#close').onclick = () => dialog.close();
let shown = [], albumList = [];
const favs = () => { try { return JSON.parse(localStorage.getItem('favs')) || []; } catch { return []; } };
const when = r => r.circa && r.item_date ? 'About ' + r.item_date.slice(0, 4) : fmt(r.item_date);
const meta = r => [when(r), r.location, r.generation && 'Generation ' + r.generation, albumList.find(a => a.id === r.album_id)?.title].filter(Boolean).map(esc).join(', ');
const masonry = rows => { shown.push(...rows); return rows.length ? `<div class="masonry">${rows.map(r => `<figure><img loading="lazy" data-id="${r.id}" src="${r.url || ''}" alt="${esc(r.title)}" tabindex="0"><figcaption>${esc(r.title)}<small>${meta(r)}</small></figcaption></figure>`).join('')}</div>` : '<p>No photographs published here yet.</p>'; };
function view(id) {
  const r = shown.find(x => x.id === id); if (!r) return;
  dialog.querySelector('img').src = r.url; dialog.querySelector('img').alt = r.title;
  const box = dialog.querySelector('div');
  box.innerHTML = `<h3>${esc(r.title)}</h3><small>${meta(r)}</small><p>${esc(r.description)}</p><button id="fav">${favs().includes(id) ? 'Remove favorite' : 'Add to favorites'}</button><button id="dl">Download original</button>`;
  box.querySelector('#fav').onclick = () => { const f = favs(); try { localStorage.setItem('favs', JSON.stringify(f.includes(id) ? f.filter(x => x !== id) : [...f, id])); } catch {} view(id); };
  box.querySelector('#dl').onclick = async () => { const { data, error } = await db.storage.from('media').download(r.path); if (error) return alert(error.message); const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = r.title + '.' + r.path.split('.').pop(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  if (!dialog.open) dialog.showModal();
}
main.onclick = e => { if (e.target.dataset.id) view(e.target.dataset.id); };
main.onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.id) view(e.target.dataset.id); };

async function get(table) {
  const { data, error } = await db.from(table).select('*').eq('published', true).order('item_date', { ascending: false });
  if (error) throw error;
  return signed(data);
}
const card = (r, video, extra = '') => `<article class="card">${r.url ? (video ? `<video controls preload="metadata" src="${r.url}"></video>` : `<img loading="lazy" src="${r.url}" alt="${esc(r.title)}">`) : ''}<h3>${esc(r.title)}</h3><small>${fmt(r.item_date)}</small>${extra}<p>${esc(r.description)}</p></article>`;
const grid = (rows, video) => rows.length ? `<div class="grid">${rows.map(r => card(r, video)).join('')}</div>` : '<p>Nothing has been published here yet.</p>';

async function events() {
  const [ev, members] = await Promise.all([get('family_events'), get('family_members')]);
  const all = [...ev, ...members.filter(m => m.item_date).map(m => ({ ...m, title: m.title + '’s birthday' }))];
  const now = today();
  all.forEach(e => { const md = e.item_date?.slice(5); let y = +now.slice(0, 4); if (md < now.slice(5)) y++; e.next = md ? `${y}-${md}` : ''; });
  return all.filter(e => e.next).sort((a, b) => a.next.localeCompare(b.next));
}

async function media(table, video) {
  const [rows, albums] = await Promise.all([get(table), get('albums')]);
  const years = [...new Set(rows.map(r => r.item_date?.slice(0, 4)).filter(Boolean))];
  return [`<input id="q" type="search" placeholder="Search"> <select id="a"><option value="">All albums</option>${albums.map(a => `<option value="${a.id}">${esc(a.title)}</option>`).join('')}</select> <select id="y"><option value="">All years</option>${years.map(y => `<option>${y}</option>`).join('')}</select><div id="list">${grid(rows, video)}</div>`, () => {
    const filter = () => { list.innerHTML = grid(rows.filter(r => `${r.title} ${r.description}`.toLowerCase().includes(q.value.toLowerCase()) && (!a.value || r.album_id === a.value) && (r.item_date || '').startsWith(y.value)), video); };
    q.oninput = a.onchange = y.onchange = filter;
  }];
}

const VIEWS = {
  async home() {
    const [photos, stories, albums, ev] = await Promise.all([get('photos'), get('family_stories'), get('albums'), get('timeline_events')]);
    albumList = albums;
    const hero = photos.find(p => p.featured) || photos[0];
    const recent = [...photos].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
    const years = photos.map(p => p.item_date?.slice(0, 4)).filter(Boolean).sort();
    return `<section class="hero"><div><small>Our family heritage</small><h1>Every Generation Leaves a Story.</h1><p>A living collection of photographs, stories, and memories preserved through generations.</p><a class="btn fill" href="#photos">Explore Archive</a><a class="btn" href="#history">Discover Our History</a><p><small>${photos.length} photographs${years.length ? `, ${years[0]} to ${years.at(-1)}` : ''}</small></p></div>${hero?.url ? `<img src="${hero.url}" alt="${esc(hero.title)}">` : ''}</section><h2>Featured memories</h2>${masonry(photos.filter(p => p.featured).slice(0, 3))}<h2>Recently added photographs</h2>${masonry(recent)}<h2>Explore generations</h2><a class="btn" href="#tree">See the generations</a><h2>From the timeline</h2>${ev.slice(0, 3).map(e => `<p><small>${fmt(e.item_date)}</small><br>${esc(e.title)}</p>`).join('') || '<p>No events yet.</p>'}<h2>Family stories</h2>${grid(stories.slice(0, 3))}`;
  },
  history: async () => `<div class="line">${(await get('timeline_events')).reverse().map(r => card(r)).join('') || '<p>No events yet.</p>'}</div>`,
  async timeline() {
    const [photos, albums] = await Promise.all([get('photos'), get('albums')]); albumList = albums;
    const names = { 1950: 'The Beginning', 1960: 'Early Generations', 1970: 'Growing Together', 1980: 'Family Memories', 1990: 'A New Generation', 2000: 'Changing Times', 2010: 'Modern Memories', 2020: 'Continuing Our Legacy' };
    const dec = r => Math.floor(+r.item_date.slice(0, 4) / 10) * 10;
    const dated = photos.filter(p => p.item_date).reverse();
    return [...new Set(dated.map(dec))].map(d => { const set = dated.filter(p => dec(p) === d); return `<section class="decade"><div><b>${d}s</b><p>${names[d] || ''}</p><small>${set.length} photographs</small><p>${albums.filter(a => set.some(p => p.album_id === a.id)).map(a => esc(a.title)).join(', ')}</p></div><div>${masonry(set)}</div></section>`; }).join('') || '<p>Add dated photographs to build the timeline.</p>';
  },
  async photos() {
    const [rows, albums] = await Promise.all([get('photos'), get('albums')]); albumList = albums;
    const uniq = f => [...new Set(rows.map(f).filter(Boolean))].sort();
    const opts = (label, list) => `<option value="">${label}</option>` + list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
    return [`<input id="q" type="search" placeholder="Search photographs"> <select id="y">${opts('All years', uniq(r => r.item_date?.slice(0, 4)).map(v => [v, v]))}</select> <select id="g">${opts('All generations', uniq(r => r.generation).map(v => [v, 'Generation ' + v]))}</select> <select id="a">${opts('All albums', albums.map(x => [x.id, x.title]))}</select> <select id="s"><option value="new">Newest first</option><option value="old">Oldest first</option></select> <label><span><input id="f" type="checkbox"> Favorites only</span></label><div id="list"></div>`, () => {
      const $ = id => main.querySelector('#' + id);
      const filter = () => { const out = rows.filter(r => `${r.title} ${r.description} ${r.location}`.toLowerCase().includes($('q').value.toLowerCase()) && (r.item_date || '').startsWith($('y').value) && (!$('g').value || r.generation == $('g').value) && (!$('a').value || r.album_id === $('a').value) && (!$('f').checked || favs().includes(r.id))); if ($('s').value === 'old') out.reverse(); $('list').innerHTML = masonry(out); };
      ['q', 'y', 'g', 'a', 's', 'f'].forEach(i => $(i).oninput = filter); filter();
      const al = sessionStorage.getItem('album'); if (al) { sessionStorage.removeItem('album'); $('a').value = al; filter(); }
      if (location.hash === '#photos/search') $('q').focus();
    }];
  },
  async albums() {
    const [albums, photos] = await Promise.all([get('albums'), get('photos')]);
    return [`<div class="grid">${albums.map(a => { const set = photos.filter(p => p.album_id === a.id); return `<a class="card" data-al="${a.id}" href="#photos">${set[0]?.url ? `<img src="${set[0].url}" alt="">` : ''}<h3>${esc(a.title)}</h3><small>${set.length} photographs</small><p>${esc(a.description)}</p></a>`; }).join('') || '<p>No albums yet.</p>'}</div>`, () => main.querySelectorAll('[data-al]').forEach(x => x.onclick = () => sessionStorage.setItem('album', x.dataset.al))];
  },
  family: async () => grid(await get('family_members')),
  videos: () => media('videos', true),
  stories: async () => grid(await get('family_stories')),
  capsule: async () => '<p>Capsules appear here on their opening date.</p>' + grid(await get('time_capsules')),
  async tree() {
    const [m, ph, rel] = await Promise.all([get('family_members'), get('photos'), db.from('family_relationships').select('*').then(r => r.data || [])]);
    const name = id => esc(m.find(x => x.id === id)?.title);
    const links_ = id => [['Parents', rel.filter(r => r.relation === 'parent' && r.related_id === id).map(r => r.member_id)], ['Children', rel.filter(r => r.relation === 'parent' && r.member_id === id).map(r => r.related_id)], ['Spouse', rel.filter(r => r.relation === 'spouse' && [r.member_id, r.related_id].includes(id)).map(r => r.member_id === id ? r.related_id : r.member_id)]].filter(x => x[1].length).map(([k, ids]) => `<div>${k}: ${ids.map(name).join(', ')}</div>`).join('');
    return [...new Set([...m, ...ph].map(x => x.generation).filter(Boolean))].sort((a, b) => a - b).map(g => { const set = ph.filter(p => p.generation === g), y = set.map(p => p.item_date?.slice(0, 4)).filter(Boolean).sort(); return `<h2>Generation ${g}</h2><small>${y.length ? `${y[0]} to ${y.at(-1)}` : ''}</small><div class="grid">${m.filter(x => x.generation === g).map(x => card(x, false, links_(x.id))).join('')}</div>${set.length ? masonry(set) : ''}`; }).join('') || '<p>No family members yet.</p>';
  },
  async calendar() {
    const ev = await events();
    return Array.from({ length: 12 }, (_, i) => { const list = ev.filter(e => +e.next.slice(5, 7) === i + 1).sort((a, b) => a.next.slice(8).localeCompare(b.next.slice(8))); return list.length ? `<h2>${new Date(2000, i).toLocaleString('en', { month: 'long' })}</h2>${list.map(e => `<p><b>${+e.next.slice(8)}</b>: ${esc(e.title)}</p>`).join('')}` : ''; }).join('') || '<p>No dates added yet.</p>';
  },
  share: async () => [`<p>An administrator reviews every submission before it appears.</p><form><label>Your name<input name="sender" required maxlength="80"></label><label>Title<input name="title" required maxlength="120"></label><label>Your memory<textarea name="description" rows="6" required maxlength="5000"></textarea></label><label>Photo, optional, up to 50 MB<input type="file" name="file" accept="image/jpeg,image/png,image/webp"></label><button>Send for review</button><output></output></form>`, () => {
    const f = main.querySelector('form'), out = f.querySelector('output');
    f.onsubmit = async e => {
      e.preventDefault(); const btn = f.querySelector('button'); btn.disabled = true;
      try {
        const d = Object.fromEntries(new FormData(f)), file = d.file; delete d.file;
        if (file.size) d.path = await upload(file, 'submissions');
        const { error } = await db.from('memory_submissions').insert(d);
        if (error) throw error;
        f.reset(); out.textContent = 'Sent for review.';
      } catch (err) { out.textContent = 'Not sent: ' + err.message; }
      btn.disabled = false;
    };
  }]
};

async function route() {
  const name = location.hash.slice(1).split('/')[0], key = VIEWS[name] ? name : 'home', at = location.hash;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + key));
  top_.classList.remove('open'); if (dialog.open) dialog.close();
  main.innerHTML = 'Loading…';
  try {
    shown = [];
    const result = await VIEWS[key](), [html, init] = Array.isArray(result) ? result : [result];
    if (at !== location.hash) return;
    main.innerHTML = key === 'home' ? html : `<h1>${{ ...PAGES, ...MORE }[key]}</h1>${html}`; init?.();
  } catch (e) { main.textContent = 'Could not load this page. Check js/config.js and the database setup. ' + e.message; }
}
onhashchange = route; route();
