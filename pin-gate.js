// Triple-tap the logo on the home page -> PIN prompt -> admin panel.
// The PIN is the admin account's password in Supabase, so it is checked by the
// server and never stored in this file.
(() => {
    const ADMIN_URL = new URL('admin.html', document.currentScript.src).href;
    const logo = document.querySelector('.site-header .brand');
    if (!logo || typeof db === 'undefined') return;

    const dlg = document.createElement('dialog');
    dlg.className = 'pin-dialog';
    dlg.setAttribute('aria-labelledby', 'pin-title');
    dlg.innerHTML = `
        <form method="dialog" id="pin-form" novalidate>
            <h2 id="pin-title">Enter PIN</h2>
            <label class="sr-only" for="pin">PIN</label>
            <input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="PIN">
            <p class="pin-msg" role="status"></p>
            <div class="pin-actions">
                <button class="btn btn-gold btn-sm" type="submit">Unlock</button>
                <button class="btn btn-glass btn-sm" type="button" id="pin-cancel">Cancel</button>
            </div>
        </form>`;
    document.body.append(dlg);

    const form = dlg.querySelector('form');
    const input = dlg.querySelector('#pin');
    const msg = dlg.querySelector('.pin-msg');
    const close = () => { dlg.close(); form.reset(); msg.textContent = ''; };
    dlg.querySelector('#pin-cancel').addEventListener('click', close);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

    let taps = 0, timer;
    logo.addEventListener('click', (e) => {
        taps += 1;
        clearTimeout(timer);
        timer = setTimeout(() => { taps = 0; }, 650);
        if (taps >= 3) {
            taps = 0;
            e.preventDefault();
            dlg.showModal();
            input.focus();
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pin = input.value.trim();
        if (!pin) return;
        msg.textContent = 'Checking\u2026';
        const { error } = await db.auth.signInWithPassword({ email: ADMIN_EMAIL, password: pin });
        if (error) { msg.textContent = 'Wrong PIN. Try again.'; input.select(); return; }
        location.href = ADMIN_URL;
    });
})();