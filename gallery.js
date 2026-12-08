const grid = document.getElementById('grid');
const filters = document.getElementById('filters');
const empty = document.getElementById('empty');
const viewer = document.getElementById('viewer');
let photos = [];
let active = 'All';

const renderGrid = () => {
    grid.replaceChildren();
    const list = active === 'All' ? photos : photos.filter((p) => p.category === active);
    empty.hidden = list.length > 0;
    if (!list.length) empty.textContent = photos.length ? 'No photos in this category yet.' : 'Photos are coming soon. Check back shortly.';
    list.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = 'photo';
        btn.type = 'button';
        btn.setAttribute('aria-label', `Open ${p.title}`);
        const img = document.createElement('img');
        img.src = p.image_url; img.alt = p.title; img.loading = 'lazy';
        const tag = document.createElement('span');
        tag.textContent = p.category;
        btn.append(img, tag);
        btn.addEventListener('click', () => openViewer(p));
        grid.append(btn);
    });
};

const renderFilters = () => {
    const cats = ['All', ...new Set(photos.map((p) => p.category))];
    filters.replaceChildren();
    cats.forEach((c) => {
        const b = document.createElement('button');
        b.className = 'chip'; b.type = 'button'; b.textContent = c;
        b.setAttribute('aria-pressed', String(c === active));
        b.addEventListener('click', () => {
            active = c;
            filters.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            renderGrid();
        });
        filters.append(b);
    });
    filters.hidden = cats.length < 3;
};

const openViewer = (p) => {
    document.getElementById('v-img').src = p.image_url;
    document.getElementById('v-img').alt = p.title;
    document.getElementById('v-title').textContent = p.title;
    document.getElementById('v-meta').textContent = `${fmtDate(p.taken_on)} \u2022 ${p.category}`;
    document.getElementById('v-cap').textContent = p.caption || '';
    viewer.showModal();
};
document.getElementById('v-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });

(async () => {
    const { data, error } = await db.from('photos').select('*').order('taken_on', { ascending: false }).order('created_at', { ascending: false });
    if (error) { empty.hidden = false; empty.textContent = 'We could not load the photos. Please refresh the page.'; return; }
    photos = data;
    renderFilters();
    renderGrid();
})();