// Admin: "Subscribers" tab. Loads after admin.js and reuses its toast() and explainError().
(() => {
    const el = (id) => document.getElementById(id);
    const tabPhotos = el('tab-photos');
    const tabSubs = el('tab-subs');
    const panel = el('subs-panel');
    if (!tabPhotos || !tabSubs || !panel) return;

    const PAGE = 200;            // rows drawn at once; search or export for the rest
    let subs = [];
    let query = '';
    let shown = PAGE;
    let busy = false;

    const fmt = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const word = (n) => `${n.toLocaleString('en-GB')} subscriber${n === 1 ? '' : 's'}`;

    const reason = (e) => {
        const msg = String((e && e.message) || '').toLowerCase();
        if ((e && e.code === '42P01') || msg.includes('does not exist') || msg.includes('schema cache'))
            return 'The subscribers table has not been created yet. Run subscribers.sql in Supabase.';
        return explainError(e);
    };

    /* ---------- data ---------- */

    // Supabase returns at most 1000 rows per request, so read in pages until done.
    const fetchAll = async () => {
        const rows = [];
        const size = 1000;
        for (let from = 0; ; from += size) {
            const { data, error } = await db.from('subscribers')
                .select('id,email,token,created_at')
                .order('created_at', { ascending: false })
                .order('id')
                .range(from, from + size - 1);
            if (error) throw error;
            rows.push(...data);
            if (data.length < size) break;
        }
        return rows;
    };

    const load = async () => {
        el('subs-state').textContent = 'Loading\u2026';
        try {
            subs = await fetchAll();
            el('subs-state').textContent = '';
        } catch (e) {
            console.error('Could not load subscribers:', e);
            subs = [];
            el('subs-state').textContent = `Could not load subscribers. ${reason(e)}`;
        }
        render();
    };

    /* ---------- view ---------- */

    const filtered = () => {
        const q = query.trim().toLowerCase();
        return q ? subs.filter((s) => s.email.includes(q)) : subs;
    };

    const render = () => {
        const list = filtered();
        const total = subs.length;
        el('subs-count').textContent = query.trim()
            ? `${list.length.toLocaleString('en-GB')} of ${word(total)}`
            : word(total);
        el('subs-export').disabled = total === 0;

        const ul = el('subs-list');
        ul.replaceChildren();

        list.slice(0, shown).forEach((s) => {
            const li = document.createElement('li');
            li.className = 'sub-row';

            const who = document.createElement('div');
            who.className = 'sub-who';
            const mail = document.createElement('span');
            mail.className = 'sub-email';
            mail.textContent = s.email;
            const when = document.createElement('span');
            when.className = 'sub-date';
            when.textContent = `Joined ${fmt(s.created_at)}`;
            who.append(mail, when);

            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'icon-btn icon-danger sub-del';
            del.setAttribute('aria-label', `Remove ${s.email}`);
            del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
            del.addEventListener('click', () => remove(s));

            li.append(who, del);
            ul.append(li);
        });

        const more = el('subs-more');
        more.hidden = list.length <= shown;
        more.textContent = `Show more (${(list.length - shown).toLocaleString('en-GB')} left)`;

        if (!el('subs-state').textContent) {
            el('subs-empty').hidden = list.length > 0;
            el('subs-empty').textContent = total ? 'No one matches that search.' : 'No subscribers yet. They will appear here as people sign up.';
        } else {
            el('subs-empty').hidden = true;
        }
    };

    /* ---------- actions ---------- */

    const remove = async (s) => {
        if (busy) return;
        if (!window.confirm(`Remove ${s.email} from the list?`)) return;
        busy = true;
        const { data, error } = await db.from('subscribers').delete().eq('id', s.id).select('id');
        busy = false;
        if (error || !data || !data.length) {
            if (error) console.error('Remove failed:', error);
            toast(error ? reason(error) : 'Could not remove that address. Try again.', true);
            return;
        }
        subs = subs.filter((x) => x.id !== s.id);
        render();
        toast('Subscriber removed.');
    };

    // CSV cells starting with = + - @ can run as formulas in Excel, so we defuse them.
    const cell = (v) => {
        let s = String(v ?? '');
        if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return `"${s.replace(/"/g, '""')}"`;
    };

    const exportCsv = () => {
        if (!subs.length) return;
        const base = new URL('unsubscribe.html', location.href).href;
        const lines = [['email', 'joined_on', 'unsubscribe_link'].join(',')];
        subs.forEach((s) => {
            lines.push([
                cell(s.email),
                cell(s.created_at.slice(0, 10)),
                cell(`${base}?t=${s.token}`)
            ].join(','));
        });
        // BOM so Excel reads the file as UTF-8
        const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(`Exported ${word(subs.length)}.`);
    };

    /* ---------- tabs ---------- */

    const setView = (name) => {
        const on = name === 'subs';
        document.body.classList.toggle('view-subs', on);
        tabPhotos.setAttribute('aria-selected', String(!on));
        tabSubs.setAttribute('aria-selected', String(on));
        panel.hidden = !on;
        el('fab').hidden = on;                       // "add photos" only belongs on the photos tab
        el('m-add').hidden = on;
        el('m-select').hidden = on;
        if (on) { query = ''; shown = PAGE; el('subs-search').value = ''; load(); }
    };

    tabPhotos.addEventListener('click', () => setView('photos'));
    tabSubs.addEventListener('click', () => setView('subs'));
    el('subs-export').addEventListener('click', exportCsv);
    el('subs-more').addEventListener('click', () => { shown += PAGE; render(); });
    el('subs-search').addEventListener('input', (e) => { query = e.target.value; shown = PAGE; render(); });
})();