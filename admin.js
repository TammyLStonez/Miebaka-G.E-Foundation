const $ = (id) => document.getElementById(id);
const BUCKET = 'gallery';
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const WARN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v8"/><path d="M12 18.2h.01"/></svg>';

let photos = [];
let selecting = false;
let ready = false;
let adminEmail = ADMIN_EMAIL;
const picked = new Set();      // ids of selected photos
const tiles = new Map();       // id -> tile element
let dayButtons = [];           // [{ btn, list }]

/* ---------- small helpers ---------- */

let toastTimer;
const toast = (text, err = false) => {
    const el = $('toast');
    el.textContent = text;
    el.classList.toggle('is-error', err);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Turns a Supabase/network error into a plain-English reason
const explainError = (e) => {
    const raw = String((e && (e.message || e.error_description)) || e || '').trim();
    const msg = raw.toLowerCase();
    const status = Number(e && (e.statusCode || e.status)) || 0;

    if (status === 403 || msg.includes('row-level security') || msg.includes('permission denied') || msg.includes('not authorized'))
        return 'The server refused permission. The Supabase access rules need fixing.';
    if (msg.includes('jwt') || msg.includes('expired') || status === 401)
        return 'Your admin session has expired. Sign out, then triple-tap the logo to sign in again.';
    if (msg.includes('bucket not found') || status === 404)
        return `The "${BUCKET}" storage bucket was not found in Supabase.`;
    if (status === 413 || msg.includes('too large') || msg.includes('exceeded the maximum'))
        return 'A photo is larger than the storage limit allows.';
    if (msg.includes('column'))
        return 'The photos table is missing a column the site expects.';
    if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed'))
        return 'Could not reach the server. Check your connection.';
    return raw ? `Technical detail: ${raw}` : 'Something unexpected went wrong.';
};

const dayKey = (d) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const dayLabel = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((today - date) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

/* ---------- gallery grouped by upload date ---------- */

const makeTile = (p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'photo';
    b.setAttribute('aria-label', 'Open photo');

    const img = document.createElement('img');
    img.src = p.image_url; img.alt = p.title || 'Foundation photo'; img.loading = 'lazy'; img.draggable = false;
    const check = document.createElement('span');
    check.className = 'check'; check.innerHTML = CHECK_SVG; check.setAttribute('aria-hidden', 'true');
    b.append(img, check);

    // tap and hold turns on multiselect
    let timer, sx = 0, sy = 0, held = false;
    const cancel = () => clearTimeout(timer);
    b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        held = false; sx = e.clientX; sy = e.clientY;
        timer = setTimeout(() => {
            if (selecting) return;
            held = true;
            if (navigator.vibrate) navigator.vibrate(15);
            selecting = true;
            picked.add(p.id);
            refresh();
        }, 450);
    });
    b.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, cancel));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', () => {
        if (held) { held = false; return; }
        if (selecting) toggle(p.id);
        else openPhoto(p.image_url, p.title || 'Foundation photo');
    });
    return b;
};

const render = () => {
    const root = $('sections');
    root.replaceChildren();
    tiles.clear();
    dayButtons = [];
    $('empty').hidden = photos.length > 0;

    const groups = new Map();
    photos.forEach((p) => {
        const k = dayKey(p.created_at);
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(p);
    });

    groups.forEach((list, key) => {
        const sec = document.createElement('section');
        sec.className = 'day';

        const head = document.createElement('div');
        head.className = 'day-head';
        const h = document.createElement('h2'); h.textContent = dayLabel(key);
        const count = document.createElement('span'); count.className = 'day-count'; count.textContent = plural(list.length, 'photo');
        const all = document.createElement('button'); all.type = 'button'; all.className = 'day-select'; all.hidden = true;
        all.addEventListener('click', () => {
            const every = list.every((p) => picked.has(p.id));
            list.forEach((p) => (every ? picked.delete(p.id) : picked.add(p.id)));
            refresh();
        });
        head.append(h, count, all);
        dayButtons.push({ btn: all, list });

        const grid = document.createElement('div');
        grid.className = 'photo-grid';
        list.forEach((p) => { const t = makeTile(p); tiles.set(p.id, t); grid.append(t); });

        sec.append(head, grid);
        root.append(sec);
    });
};

const refresh = () => {
    document.body.classList.toggle('selecting', selecting);
    tiles.forEach((el, id) => {
        const on = picked.has(id);
        el.classList.toggle('is-selected', on);
        if (selecting) el.setAttribute('aria-pressed', String(on)); else el.removeAttribute('aria-pressed');
    });
    dayButtons.forEach(({ btn, list }) => {
        btn.hidden = !selecting;
        btn.textContent = list.every((p) => picked.has(p.id)) ? 'Clear' : 'Select all';
    });
    $('bar-default').hidden = selecting;
    $('bar-select').hidden = !selecting;
    $('acts-default').hidden = selecting;
    $('acts-select').hidden = !selecting;
    $('sel-count').textContent = picked.size ? `${picked.size} selected` : 'Select photos';
    $('trash-btn').disabled = picked.size === 0;
    $('sel-all').textContent = photos.length && picked.size === photos.length ? 'Clear' : 'Select all';
    $('fab').hidden = selecting || !ready;
};

const toggle = (id) => { picked.has(id) ? picked.delete(id) : picked.add(id); refresh(); };
const exitSelect = () => { selecting = false; picked.clear(); refresh(); };

const load = async () => {
    const { data, error } = await db.from('photos').select('id,title,image_url,path,created_at').order('created_at', { ascending: false });
    if (error) {
        console.error('Could not load photos:', error);
        toast(`Could not load photos. ${explainError(error)}`, true);
        return;
    }
    photos = data;
    [...picked].forEach((id) => { if (!photos.some((p) => p.id === id)) picked.delete(id); });
    render();
    refresh();
};

/* ---------- header menu ---------- */

const menu = $('menu'), menuBtn = $('menu-btn');
const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); };
menuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(menu.hidden); });
document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
$('m-select').addEventListener('click', () => { setMenu(false); selecting = true; refresh(); });
$('m-add').addEventListener('click', () => { setMenu(false); openUpload(); });
$('m-out').addEventListener('click', async () => { await db.auth.signOut(); location.replace(HOME_URL); });

$('sel-exit').addEventListener('click', exitSelect);
$('sel-all').addEventListener('click', () => {
    if (photos.length && picked.size === photos.length) picked.clear();
    else photos.forEach((p) => picked.add(p.id));
    refresh();
});
$('fab').addEventListener('click', openUpload);

/* ---------- upload dialog ---------- */

const up = $('upload');
const fileInput = $('file');
const VIEWS = ['v-pick', 'v-review', 'v-progress', 'v-done'];
const STAGES = ['Getting your images ready', 'Polishing images', 'Refining edges', 'Uploading', 'Finishing'];
let queue = [];     // { key, file, url }
let busy = false;

const showView = (id) => VIEWS.forEach((v) => { $(v).hidden = v !== id; });
const fileKey = (f) => `${f.name}|${f.size}|${f.lastModified}`;
const setNote = (text) => { $('pick-note').textContent = text; $('review-note').textContent = text; };
const clearQueue = () => { queue.forEach((q) => URL.revokeObjectURL(q.url)); queue = []; };

// green tick for success, red exclamation mark when something failed
const setBadge = (good) => {
    const badge = document.querySelector('.done-badge');
    badge.innerHTML = good ? CHECK_SVG : WARN_SVG;
    badge.style.color = good ? '' : '#fff';
    badge.style.background = good ? '' : 'var(--danger)';
    badge.style.boxShadow = good ? '' : '0 0 0 10px hsl(2 78% 52% / .22)';
};

const renderQueue = () => {
    if (!queue.length) { showView('v-pick'); return; }
    showView('v-review');
    $('review-title').textContent = `${plural(queue.length, 'photo')} ready`;
    const wrap = $('thumbs');
    wrap.replaceChildren();
    queue.forEach((q) => {
        const cell = document.createElement('div'); cell.className = 'thumb';
        const img = document.createElement('img'); img.src = q.url; img.alt = q.file.name;
        const rm = document.createElement('button');
        rm.type = 'button'; rm.className = 'thumb-remove'; rm.setAttribute('aria-label', `Remove ${q.file.name}`); rm.innerHTML = '&times;';
        rm.addEventListener('click', () => {
            URL.revokeObjectURL(q.url);
            queue = queue.filter((x) => x !== q);
            setNote('');
            renderQueue();
        });
        cell.append(img, rm);
        wrap.append(cell);
    });
};

function openUpload() {
    clearQueue(); setNote('');
    $('up-close').hidden = false;
    renderQueue();
    up.showModal();
}

$('pick-btn').addEventListener('click', () => fileInput.click());
$('add-more').addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', () => {
    const have = new Set(queue.map((q) => q.key));
    let dupes = 0, notImages = 0;
    [...fileInput.files].forEach((f) => {
        if (!f.type.startsWith('image/')) { notImages++; return; }
        const key = fileKey(f);
        if (have.has(key)) { dupes++; return; }
        have.add(key);
        queue.push({ key, file: f, url: URL.createObjectURL(f) });
    });
    fileInput.value = '';
    const notes = [];
    if (dupes) notes.push(`${plural(dupes, 'duplicate')} skipped`);
    if (notImages) notes.push(`${plural(notImages, 'file')} skipped (not an image)`);
    setNote(notes.join('. '));
    renderQueue();
});

up.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
up.addEventListener('close', () => { if (!busy) clearQueue(); });
$('up-close').addEventListener('click', () => up.close());
$('finish').addEventListener('click', () => up.close());
$('more').addEventListener('click', () => { setNote(''); renderQueue(); });

const setStage = (i) => {
    const el = $('stage');
    el.textContent = STAGES[i];
    el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
};
const setProgress = (pct) => {
    $('meter-fill').style.width = `${pct}%`;
    $('pct').textContent = `${Math.round(pct)}%`;
    $('meter').setAttribute('aria-valuenow', String(Math.round(pct)));
};

const uploadOne = async (file) => {
    const dot = file.name.lastIndexOf('.');
    const ext = (dot > -1 ? file.name.slice(dot + 1) : 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000' });
    if (error) throw error;
    const image_url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const { error: rowError } = await db.from('photos').insert({ title: '', caption: '', category: 'General', taken_on: dayKey(new Date()), path, image_url });
    if (rowError) { await db.storage.from(BUCKET).remove([path]); throw rowError; }
};

$('start-upload').addEventListener('click', async () => {
    if (busy || !queue.length) return;
    busy = true;
    const batch = [...queue];
    const failed = [];
    const reasons = new Set();   // plain-English reasons, shown if anything fails

    $('up-close').hidden = true;
    showView('v-progress');
    setProgress(4);
    let stage = 0; setStage(0);
    const ticker = setInterval(() => { if (stage < 3) setStage(++stage); }, 1300);

    for (let i = 0; i < batch.length; i++) {
        setProgress(4 + 92 * ((i + 0.5) / batch.length));
        try {
            await uploadOne(batch[i].file);
        } catch (e) {
            console.error('Upload failed for', batch[i].file.name, e);
            failed.push(batch[i]);
            reasons.add(explainError(e));
        }
        setProgress(4 + 92 * ((i + 1) / batch.length));
    }

    clearInterval(ticker);
    while (stage < 3) { setStage(++stage); await sleep(800); }   // let every stage be seen
    setStage(4);
    await load();
    await sleep(900);
    setProgress(100);
    await sleep(500);

    batch.filter((b) => !failed.includes(b)).forEach((b) => URL.revokeObjectURL(b.url));
    queue = failed;
    const ok = batch.length - failed.length;
    const why = [...reasons].join(' ');

    setBadge(!failed.length);
    if (!failed.length) {
        $('done-title').textContent = 'Upload complete';
        $('done-sub').textContent = `${plural(ok, 'photo')} added to the gallery.`;
    } else if (ok) {
        $('done-title').textContent = 'Some photos did not upload';
        $('done-sub').textContent = `${plural(ok, 'photo')} added. ${failed.length} failed and ${failed.length === 1 ? 'is' : 'are'} still in your list. ${why} Choose Upload More to try again.`;
    } else {
        $('done-title').textContent = 'Upload failed';
        $('done-sub').textContent = `Nothing was uploaded. ${why} Choose Upload More to try again.`;
    }
    showView('v-done');
    $('up-close').hidden = false;
    busy = false;
});

/* ---------- delete: confirm, then admin password ---------- */

const cf = $('confirm');
const cfStep = (n) => { $('cf-1').hidden = n !== 1; $('cf-2').hidden = n !== 2; };

$('trash-btn').addEventListener('click', () => {
    if (!picked.size) return;
    $('cf-title').textContent = `Delete ${plural(picked.size, 'photo')}?`;
    $('cf-pw').value = ''; $('cf-msg').textContent = ''; $('cf-go').disabled = false;
    cfStep(1);
    cf.showModal();
});
cf.querySelectorAll('.cf-cancel').forEach((b) => b.addEventListener('click', () => cf.close()));
$('cf-yes').addEventListener('click', () => { cfStep(2); $('cf-pw').focus(); });

$('cf-2').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = $('cf-pw').value;
    const msg = $('cf-msg'), go = $('cf-go');
    if (!pw) { msg.textContent = 'Enter the admin password.'; return; }

    go.disabled = true; msg.textContent = 'Checking\u2026';
    const { error: authError } = await db.auth.signInWithPassword({ email: adminEmail, password: pw });
    if (authError) { msg.textContent = 'Wrong password. Nothing was deleted.'; $('cf-pw').select(); go.disabled = false; return; }

    msg.textContent = 'Deleting\u2026';
    const chosen = photos.filter((p) => picked.has(p.id));
    const { data: gone, error } = await db.from('photos').delete().in('id', chosen.map((p) => p.id)).select('id');
    if (error || !gone || !gone.length) {
        if (error) console.error('Delete failed:', error);
        msg.textContent = error ? explainError(error) : 'Could not delete the photos. Try again.';
        go.disabled = false;
        return;
    }
    const goneIds = new Set(gone.map((r) => r.id));
    const { error: removeError } = await db.storage.from(BUCKET).remove(chosen.filter((p) => goneIds.has(p.id)).map((p) => p.path));
    if (removeError) console.error('Photos removed from the gallery, but files stayed in storage:', removeError);

    cf.close();
    exitSelect();
    await load();
    if (goneIds.size < chosen.length) toast(`${goneIds.size} of ${chosen.length} photos deleted. Some could not be removed.`, true);
    else toast(`${plural(goneIds.size, 'photo')} deleted.`);
});

/* ---------- start ---------- */

(async () => {
    const { data } = await db.auth.getSession();
    if (!data.session) { location.replace(HOME_URL); return; }
    adminEmail = data.session.user.email || ADMIN_EMAIL;
    ready = true;
    $('app').hidden = false;
    refresh();
    load();
})();