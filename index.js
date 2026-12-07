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

// 4. Newsletter form: validate and confirm in place.
// NOTE: this is front-end only. Connect it to your email service (Mailchimp,
// Brevo, Formspree, etc.) where marked below so addresses are actually saved.
const form = document.querySelector('.subscribe-form');
const status = document.querySelector('.form-status');

if (form && status) {
    const field = form.querySelector('input[type="email"]');

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const value = field.value.trim();
        const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

        field.setAttribute('aria-invalid', String(!valid));
        status.classList.toggle('is-error', !valid);

        if (!valid) {
            status.textContent = 'Enter a valid email address, like name@example.com.';
            field.focus();
            return;
        }

        // TODO: send `value` to your email service here.
        status.textContent = 'You\'re on the list. Watch your inbox for our next update.';
        form.reset();
    });

    field.addEventListener('input', () => {
        field.removeAttribute('aria-invalid');
        status.textContent = '';
        status.classList.remove('is-error');
    });
}