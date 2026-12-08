const grid = document.getElementById('grid');
const empty = document.getElementById('empty');

(async () => {
    const { data, error } = await db.from('photos').select('id,title,image_url').order('created_at', { ascending: false });
    if (error) { empty.hidden = false; empty.textContent = 'We could not load the photos. Please refresh the page.'; return; }
    if (!data.length) { empty.hidden = false; empty.textContent = 'Photos are coming soon. Check back shortly.'; return; }

    data.forEach((p) => {
        const alt = p.title || 'Photo from Miebaka G.E Foundation';
        const btn = document.createElement('button');
        btn.className = 'photo';
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Open photo');
        const img = document.createElement('img');
        img.src = p.image_url; img.alt = alt; img.loading = 'lazy';
        btn.append(img);
        btn.addEventListener('click', () => openPhoto(p.image_url, alt));
        grid.append(btn);
    });
})();