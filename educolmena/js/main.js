'use strict';

/* EduColmena — comportamiento común a todas las páginas: menú, enlaces, redes y formulario de participación.
   participationEndpoint: una URL real que acepte POST con JSON (name, email, profile, country, line, interest,
   newsletter). Mientras esté vacía, el formulario genera una ficha .txt que se descarga en el dispositivo.
   social: pega aquí cada dirección cuando exista (por ejemplo whatsapp: 'https://wa.me/54911XXXXXXXX').
   Mientras estén vacías, los íconos se muestran pero no llevan a ningún lado. */
const siteConfig = Object.freeze({
  participationEndpoint: '',
  social: { instagram: '', facebook: '', linkedin: '', youtube: '', whatsapp: '' }
});

/* ---------- Abierto con doble clic (file://): las carpetas no abren su index.html solas ---------- */
if (location.protocol === 'file:') {
  document.querySelectorAll('a[href]').forEach(link => {
    const href = link.getAttribute('href');
    if (/^(https?:|mailto:|tel:|#)/.test(href)) return;
    const [path, hash] = href.split('#');
    if (path === '' || path.endsWith('/')) link.setAttribute('href', `${path || './'}index.html${hash !== undefined ? `#${hash}` : ''}`);
  });
}

/* ---------- Menú (tableta y teléfono) ---------- */
const menu = document.getElementById('menu');
const toggle = document.querySelector('.nav__toggle');
if (menu && toggle) {
  const setMenu = (open, restoreFocus = false) => {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    toggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    document.body.style.overflow = open ? 'hidden' : '';
    if (restoreFocus) toggle.focus();
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false, true); });
  matchMedia('(min-width: 1024px)').addEventListener('change', () => setMenu(false));

  /* sección activa en la cabecera (solo en la página de inicio, con enlaces a anclas de esa misma página) */
  const local = [...menu.querySelectorAll('a.nav__link[href^="#"], a.nav__link[href*="index.html#"]')]
    .filter(link => link.pathname === location.pathname && link.hash);
  if (local.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      local.forEach(link => (link.hash === `#${entry.target.id}` ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current')));
    }), { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section[id]').forEach(section => io.observe(section));
  }
}

/* ---------- Redes sociales y WhatsApp ---------- */
document.querySelectorAll('[data-social]').forEach(link => {
  const href = siteConfig.social[link.dataset.social];
  if (!href) return;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener';
  link.removeAttribute('aria-disabled');
  link.title = link.title.replace(' (próximamente)', '');
});

const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

/* ---------- Atajo desde el newsletter ---------- */
const newsletterLink = document.getElementById('newsletter-interest');
const newsletterBox = document.getElementById('newsletter-checkbox');
if (newsletterLink && newsletterBox) newsletterLink.addEventListener('click', () => { newsletterBox.checked = true; });

/* ---------- Tarjetas de la comunidad: preseleccionan el perfil en el formulario ---------- */
const profileSelect = document.getElementById('profile');
if (profileSelect) document.querySelectorAll('[data-profile]').forEach(link => link.addEventListener('click', () => {
  profileSelect.value = link.dataset.profile;
  profileSelect.dispatchEvent(new Event('change'));
}));

/* ---------- Formulario de participación (página de inicio) ---------- */
const form = document.getElementById('participation-form');
if (form) {
  const status = document.getElementById('form-status');
  const submit = form.querySelector('[type="submit"]');
  const submitLabel = submit.firstChild;
  const required = [...form.querySelectorAll('[required]')];
  let sending = false;
  let fileUrl;

  const messages = {
    'full-name': { empty: 'Escribe tu nombre y apellido.', invalid: 'Escribe al menos dos caracteres.' },
    email: { empty: 'Escribe tu correo electrónico.', invalid: 'Revisa el correo. Por ejemplo: nombre@dominio.com.' },
    profile: { empty: 'Elige el perfil con el que participas.', invalid: 'Elige un perfil de la lista.' }
  };
  const validate = field => {
    const text = messages[field.id];
    let error = '';
    if (!field.value.trim()) error = text.empty;
    else if (!field.validity.valid) error = text.invalid;
    field.setAttribute('aria-invalid', String(Boolean(error)));
    document.getElementById(field.getAttribute('aria-describedby')).textContent = error;
    return !error;
  };
  required.forEach(field => {
    field.addEventListener('blur', () => { if (field.value || field.getAttribute('aria-invalid') === 'true') validate(field); });
    field.addEventListener('input', () => { if (field.getAttribute('aria-invalid') === 'true') validate(field); });
    field.addEventListener('change', () => { if (field.getAttribute('aria-invalid') === 'true') validate(field); });
  });
  const setStatus = (text, kind) => {
    status.textContent = text;
    status.className = `form__status${kind ? ` is-${kind}` : ''}`;
  };
  const readForm = () => {
    const data = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(data)) data[key] = String(data[key]).trim();
    data.newsletter = form.elements.newsletter.checked;
    return data;
  };
  const downloadCard = data => {
    const text = [
      'EDUCOLMENA · FICHA DE PARTICIPACIÓN', '',
      `Nombre: ${data.name}`, `Correo: ${data.email}`, `Perfil: ${data.profile}`,
      `País: ${data.country || 'No indicado'}`, `Línea de interés: ${data.line || 'Por definir'}`, '',
      'Lo que me gustaría aportar:', data.interest || 'Por conversar con el equipo de EduColmena.', '',
      `Quiero recibir el newsletter: ${data.newsletter ? 'Sí' : 'No'}`, '',
      'Ficha preparada en el sitio de EduColmena. Todavía no fue enviada: compártela con el equipo por su canal oficial.'
    ].join('\r\n');
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/plain;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: fileUrl, download: 'ficha-educolmena.txt', hidden: true });
    document.body.append(link);
    link.click();
    link.remove();
  };

  if (siteConfig.participationEndpoint) {
    submitLabel.textContent = 'Enviar mi solicitud ';
    form.querySelector('.form__help').textContent = 'Usaremos tus datos solo para responder a esta solicitud.';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    setStatus('');
    const results = required.map(validate);
    if (results.includes(false)) {
      setStatus('Revisa los campos marcados.', 'error');
      required[results.indexOf(false)].focus();
      return;
    }
    const data = readForm();
    if (!siteConfig.participationEndpoint) {
      downloadCard(data);
      setStatus('Tu ficha se descargó. Todavía no fue enviada: compártela con el equipo de EduColmena.', 'ok');
      return;
    }
    sending = true;
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    submitLabel.textContent = 'Enviando… ';
    try {
      const response = await fetch(siteConfig.participationEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error(String(response.status));
      setStatus('Recibimos tu solicitud. Gracias por sumarte a EduColmena.', 'ok');
      form.reset();
      required.forEach(field => field.removeAttribute('aria-invalid'));
    } catch {
      setStatus('No se pudo enviar. Tus datos siguen en el formulario: revisa tu conexión e inténtalo de nuevo.', 'error');
    } finally {
      sending = false;
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
      submitLabel.textContent = 'Enviar mi solicitud ';
    }
  });
  window.addEventListener('pagehide', () => { if (fileUrl) URL.revokeObjectURL(fileUrl); });
}
