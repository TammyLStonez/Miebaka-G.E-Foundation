// Shows the 6 latest uploaded photos on the home page.
// If none exist yet (or loading fails), the original two images stay visible.
(async () => {
    const box = document.getElementById('latest');
    const fallback = document.querySelector('#gallery .imgs');
    if (!box || typeof db === 'undefined') return;
    try {
        const { data, error } = await db.from('photos').select('id,title,category,image_url')
            .order('taken_on', { ascending: false }).order('created_at', { ascending: false }).limit(6);
        if (error || !data.length) return;
        data.forEach((p) => {
            const a = document.createElement('a');
            a.className = 'photo';
            a.href = 'gallery.html';
            a.setAttribute('aria-label', `${p.title} - open the gallery`);
            const img = document.createElement('img');
            img.src = p.image_url; img.alt = p.title; img.loading = 'lazy';
            const tag = document.createElement('span');
            tag.textContent = p.category;
            a.append(img, tag);
            box.append(a);
        });
        box.hidden = false;
        if (fallback) fallback.hidden = true;
    } catch (e) { /* keep fallback images */ }
})();