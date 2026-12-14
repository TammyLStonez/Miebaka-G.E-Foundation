// Miebaka G.E Foundation - small, optional enhancements.
// The page is fully readable without this file.

// 1. Header turns to light glass once the hero is behind it
const header = document.querySelector('.site-header');
const hero = document.getElementById('hero');

const updateHeader = () => {
    const limit = hero ? hero.offsetHeight - 120 : 80;
    header.classList.toggle('scrolled', window.scrollY > limit);
};
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });
window.addEventListener('resize', updateHeader);

// 2. A pill that glides between nav links
const navList = document.querySelector('.site-nav ul');
if (navList) {
    const pill = document.createElement('span');
    pill.className = 'nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    navList.prepend(pill);

    const moveTo = (link) => {
        const li = link.getBoundingClientRect();
        const ul = navList.getBoundingClientRect();
        pill.style.width = `${li.width}px`;
        pill.style.transform = `translateX(${li.left - ul.left}px)`;
        pill.style.opacity = '1';
    };

    navList.querySelectorAll('a').forEach((link) => {
        link.addEventListener('mouseenter', () => moveTo(link));
        link.addEventListener('focus', () => moveTo(link));
    });
    navList.addEventListener('mouseleave', () => { pill.style.opacity = '0'; });
    navList.addEventListener('focusout', () => { pill.style.opacity = '0'; });
}

// 3. Objectives and programmes ease in one after another as they scroll into view
const revealItems = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
    revealItems.forEach((el) => {
        const siblings = [...el.parentElement.children];
        el.style.setProperty('--d', `${siblings.indexOf(el) * 90}ms`);
    });

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });

    revealItems.forEach((el) => observer.observe(el));
} else {
    revealItems.forEach((el) => el.classList.add('in'));
}

// 4. Newsletter form: validate, save to Supabase (table: subscribers), confirm in place.
// Run subscribers.sql in Supabase once so the table and its access rules exist.
const form = document.querySelector('.subscribe-form');
const status = document.querySelector('.form-status');

if (form && status) {
    const field = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Hidden "honeypot" box: people never see it, simple spam bots fill it in.
    const trap = document.createElement('input');
    trap.type = 'text';
    trap.name = 'website';
    trap.tabIndex = -1;
    trap.autocomplete = 'off';
    trap.setAttribute('aria-hidden', 'true');
    trap.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0;';
    form.append(trap);

    const say = (text, isError = false) => {
        status.textContent = text;
        status.classList.toggle('is-error', isError);
    };

    let sending = false;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (sending) return;

        const value = field.value.trim().toLowerCase();
        const valid = EMAIL_RE.test(value) && value.length <= 254;

        field.setAttribute('aria-invalid', String(!valid));

        if (!valid) {
            say('Enter a valid email address, like name@example.com.', true);
            field.focus();
            return;
        }

        // A bot filled the hidden box: pretend it worked, save nothing.
        if (trap.value) {
            say('You\'re on the list. Watch your inbox for our next update.');
            form.reset();
            return;
        }

        if (typeof db === 'undefined') {
            say('Sign-up is not available right now. Please try again later.', true);
            return;
        }

        sending = true;
        button.disabled = true;
        say('Saving\u2026');

        try {
            const { error } = await db.from('subscribers').insert({ email: value });
            // 23505 = this address is already on the list, which is fine
            if (error && error.code !== '23505') throw error;
            say(error
                ? 'You\'re already on our list. Thank you!'
                : 'You\'re on the list. Watch your inbox for our next update.');
            form.reset();
        } catch (e) {
            console.error('Subscribe failed:', e);
            say('Something went wrong. Please try again in a moment.', true);
        } finally {
            sending = false;
            button.disabled = false;
        }
    });

    field.addEventListener('input', () => {
        field.removeAttribute('aria-invalid');
        status.textContent = '';
        status.classList.remove('is-error');
    });
}