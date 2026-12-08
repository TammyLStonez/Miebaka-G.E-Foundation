const $ = (id) => document.getElementById(id);
let editing = null;
let rows = [];

const say = (el, text, err = false) => { el.textContent = text; el.classList.toggle('is-error', err); };
const show = (signedIn) => { $('login').hidden = signedIn; $('dash').hidden = !signedIn; };

$('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) return say($('login-msg'), 'Wrong email or password. Try again.', true);
    start();
});
$('signout').addEventListener('click', async () => { await db.auth.signOut(); location.replace(HOME_URL); });

$('pick').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } });
$('file').addEventListener('change', () => {
    const f = $('file').files[0];
    $('picked').textContent = f ? f.name : '';
    $('thumb').style.display = f ? 'block' : 'none';
    if (f) $('thumb').src = URL.createObjectURL(f);
});

const resetForm = () => {
    editing = null;
    $('photo-form').reset();
    $('thumb').style.display = 'none'; $('picked').textContent = '';
    $('date').value = new Date().toISOString().slice(0, 10);
    $('form-title').textContent = 'Add a photo';
    $('save').textContent = 'Publish photo';
    $('cancel').hidden = true;
    $('pick').textContent = 'Upload your picture';
};
$('cancel').addEventListener('click', resetForm);

const load = async () => {
    const { data, error } = await db.from('photos').select('*').order('created_at', { ascending: false });
    if (error) return say($('msg'), 'Could not load photos. Refresh and try again.', true);
    rows = data;
    $('cats').replaceChildren(...[...new Set(rows.map((r) => r.category))].map((c) => { const o = document.createElement('option'); o.value = c; return o; }));
    const list = $('manage');
    list.replaceChildren();
    if (!rows.length) { const p = document.createElement('p'); p.textContent = 'No photos yet. Use the big button above to add your first one.'; list.append(p); return; }
    rows.forEach((r) => {
        const item = document.createElement('div'); item.className = 'item';
        const img = document.createElement('img'); img.src = r.image_url; img.alt = r.title;
        const info = document.createElement('div');
        const t = document.createElement('strong'); t.textContent = r.title;
        const s = document.createElement('small'); s.textContent = `${r.category} \u2022 ${fmtDate(r.taken_on)}`;
        info.append(t, s);
        const acts = document.createElement('div'); acts.className = 'item-actions';
        const ed = document.createElement('button'); ed.className = 'btn btn-glass'; ed.type = 'button'; ed.textContent = 'Edit';
        ed.addEventListener('click', () => startEdit(r));
        const del = document.createElement('button'); del.className = 'btn btn-glass btn-danger'; del.type = 'button'; del.textContent = 'Remove';
        del.addEventListener('click', () => remove(r));
        acts.append(ed, del);
        item.append(img, info, acts);
        list.append(item);
    });
};

const startEdit = (r) => {
    editing = r;
    $('title').value = r.title; $('caption').value = r.caption || ''; $('category').value = r.category; $('date').value = r.taken_on;
    $('thumb').src = r.image_url; $('thumb').style.display = 'block';
    $('picked').textContent = 'Keeping current picture. Pick a new one only to replace it.';
    $('form-title').textContent = 'Edit photo';
    $('save').textContent = 'Save changes';
    $('cancel').hidden = false;
    $('pick').textContent = 'Replace picture';
    $('photo-form').scrollIntoView({ behavior: 'smooth' });
};

const remove = async (r) => {
    if (!confirm(`Remove "${r.title}" from the gallery?`)) return;
    await db.storage.from('gallery').remove([r.path]);
    const { error } = await db.from('photos').delete().eq('id', r.id);
    say($('msg'), error ? 'Could not remove the photo. Try again.' : 'Photo removed.', !!error);
    if (editing && editing.id === r.id) resetForm();
    load();
};

const upload = async (file) => {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage.from('gallery').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
    if (error) throw error;
    return { path, image_url: db.storage.from('gallery').getPublicUrl(path).data.publicUrl };
};

$('photo-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = $('file').files[0];
    if (!editing && !file) return say($('msg'), 'Pick a picture first with the big button.', true);
    $('save').disabled = true; say($('msg'), 'Saving\u2026');
    try {
        const fields = { title: $('title').value.trim(), caption: $('caption').value.trim(), category: $('category').value.trim() || 'General', taken_on: $('date').value };
        if (editing) {
            let extra = {};
            if (file) { extra = await upload(file); await db.storage.from('gallery').remove([editing.path]); }
            const { error } = await db.from('photos').update({ ...fields, ...extra }).eq('id', editing.id);
            if (error) throw error;
        } else {
            const up = await upload(file);
            const { error } = await db.from('photos').insert({ ...fields, ...up });
            if (error) { await db.storage.from('gallery').remove([up.path]); throw error; }
        }
        const wasEdit = !!editing;
        resetForm(); await load();
        say($('msg'), wasEdit ? 'Changes saved.' : 'Photo published.');
    } catch (err) {
        say($('msg'), 'Something went wrong while saving. Check your connection and try again.', true);
    }
    $('save').disabled = false;
});

const start = async () => { show(true); resetForm(); load(); };
(async () => {
    const { data } = await db.auth.getSession();
    data.session ? start() : location.replace(HOME_URL);
})();