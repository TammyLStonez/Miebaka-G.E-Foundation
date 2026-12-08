// Shared photo preview. Call openPhoto(url, alt) from any page.
// Closes with: the x button, a tap outside the image, Esc, or the phone's back button.
(() => {
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Photo preview');
    dlg.innerHTML = `
        <button class="btn btn-glass lightbox-close" type="button" aria-label="Close preview">&times;</button>
        <img alt="">`;
    document.body.append(dlg);

    const img = dlg.querySelector('img');
    let pushed = false;

    const finish = () => { if (dlg.open) dlg.close(); };

    // Going through history.back() keeps the back stack tidy:
    // popstate (below) is what actually closes the dialog.
    const close = () => { if (pushed) history.back(); else finish(); };

    window.openPhoto = (url, alt = '') => {
        img.src = url;
        img.alt = alt;
        dlg.showModal();
        history.pushState({ lightbox: true }, '');
        pushed = true;
    };

    dlg.querySelector('.lightbox-close').addEventListener('click', close);
    dlg.addEventListener('click', (e) => { if (e.target !== img) close(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    window.addEventListener('popstate', () => { pushed = false; finish(); });
})();