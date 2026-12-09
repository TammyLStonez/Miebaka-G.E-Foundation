// Shared photo preview. Call openPhoto(url, alt) from any page.
// Closes with: the x button, a tap outside the image, Esc, or the phone's back button.
// Closing always leaves you on the page you were on (admin stays admin, gallery stays gallery).
(() => {
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Photo preview');
    dlg.innerHTML = `
        <button class="btn btn-glass lightbox-close" type="button" aria-label="Close preview">&times;</button>
        <img alt="">`;
    document.body.append(dlg);

    const img = dlg.querySelector('img');
    let pushed = false;   // true while the preview owns one extra history entry

    // Every way of closing ends up here, exactly once.
    // We give back the single history entry we added, and never more than one.
    dlg.addEventListener('close', () => {
        if (pushed) {
            pushed = false;
            history.back();
        }
    });

    window.openPhoto = (url, alt = '') => {
        img.src = url;
        img.alt = alt;
        dlg.showModal();
        if (!pushed) {
            history.pushState({ lightbox: true }, '');
            pushed = true;
        }
    };

    // x button, tap outside the image, Esc: just close the dialog
    dlg.querySelector('.lightbox-close').addEventListener('click', (e) => {
        e.stopPropagation();
        dlg.close();
    });
    dlg.addEventListener('click', (e) => { if (e.target !== img) dlg.close(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); dlg.close(); });

    // Phone/browser back button: the entry is already gone, so don't go back again
    window.addEventListener('popstate', () => {
        if (!dlg.open) return;
        pushed = false;
        dlg.close();
    });
})();