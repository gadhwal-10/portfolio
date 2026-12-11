(function () {
  'use strict';

  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  const navAnchors = navLinks ? Array.from(navLinks.querySelectorAll('a')) : [];
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const preloader = document.getElementById('preloader');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function setMenuOpen(isOpen) {
    if (!navToggle || !navLinks) return;
    navToggle.classList.toggle('active', isOpen);
    navLinks.classList.toggle('open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
    document.body.style.overflow = isOpen ? 'hidden' : '';
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      setMenuOpen(!navLinks.classList.contains('open'));
    });

    navAnchors.forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) {
        setMenuOpen(false);
      }
    });
  }

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  function updateOnScroll() {
    const scrollY = window.scrollY;
    if (navbar) {
      navbar.classList.toggle('scrolled', scrollY > 24);
    }

    const probe = scrollY + 140;
    let activeId = '';
    for (const section of sections) {
      if (probe >= section.offsetTop && probe < section.offsetTop + section.offsetHeight) {
        activeId = section.id;
        break;
      }
    }

    navAnchors.forEach((link) => {
      const matches = activeId && link.getAttribute('href') === `#${activeId}`;
      link.classList.toggle('active', Boolean(matches));
    });
  }

  window.addEventListener('scroll', updateOnScroll, { passive: true });
  updateOnScroll();

  function splitWords(element) {
    if (!element) return [];
    const created = [];

    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = (node.textContent || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            const wrap = document.createElement('span');
            wrap.className = 'word-wrap';
            const inner = document.createElement('span');
            inner.className = 'word-inner';
            inner.textContent = part;
            wrap.appendChild(inner);
            frag.appendChild(wrap);
            created.push(inner);
          }
        });
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        Array.from(node.childNodes).forEach(walk);
      }
    }

    walk(element);
    return created;
  }

  function initSkillMarquees() {
    const tracks = document.querySelectorAll('[data-marquee]');
    const tweens = [];

    tracks.forEach((track) => {
      const group = track.querySelector('.marquee-group');
      if (!group) return;

      const clone = group.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);

      if (prefersReducedMotion || typeof gsap === 'undefined') return;

      const dir = track.getAttribute('data-marquee');
      const isRight = dir === 'right';
      const duration = dir === 'left-slow' ? 34 : isRight ? 30 : 25;
      const tween = gsap.fromTo(
        track,
        { xPercent: isRight ? -50 : 0 },
        {
          xPercent: isRight ? 0 : -50,
          duration,
          ease: 'none',
          repeat: -1
        }
      );
      tweens.push(tween);
    });

    const marqueeBox = document.querySelector('.skills-marquee');
    if (marqueeBox && tweens.length && typeof gsap !== 'undefined') {
      marqueeBox.addEventListener('mouseenter', () => {
        tweens.forEach((tw) => gsap.to(tw, { timeScale: 0.16, duration: 0.45, ease: 'power2.out' }));
      });
      marqueeBox.addEventListener('mouseleave', () => {
        tweens.forEach((tw) => gsap.to(tw, { timeScale: 1, duration: 0.45, ease: 'power2.out' }));
      });
    }
  }

  function initCustomCursor() {
    if (!isFinePointer || prefersReducedMotion || typeof gsap === 'undefined') return;

    const dot = document.getElementById('cursorDot');
    const ring = document.getElementById('cursorRing');
    if (!dot || !ring) return;

    document.body.classList.add('has-custom-cursor');

    const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3.out' });
    const ringX = gsap.quickTo(ring, 'x', { duration: 0.26, ease: 'power3.out' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.26, ease: 'power3.out' });

    let shown = false;
    window.addEventListener('mousemove', (e) => {
      if (!shown) {
        dot.classList.add('is-visible');
        ring.classList.add('is-visible');
        shown = true;
      }
      dotX(e.clientX);
      dotY(e.clientY);
      ringX(e.clientX);
      ringY(e.clientY);
    });

    document.addEventListener('mouseleave', () => {
      dot.classList.remove('is-visible');
      ring.classList.remove('is-visible');
      shown = false;
    });

    document.addEventListener('mousedown', () => {
      dot.classList.add('is-down');
      ring.classList.add('is-down');
    });

    document.addEventListener('mouseup', () => {
      dot.classList.remove('is-down');
      ring.classList.remove('is-down');
    });

    document.querySelectorAll('a, button, .connect-card, .marquee-item').forEach((el) => {
      el.addEventListener('mouseenter', () => ring.classList.add('is-hovering'));
      el.addEventListener('mouseleave', () => ring.classList.remove('is-hovering'));
    });
  }

  function initHero3dCard() {
    const stage = document.getElementById('hero3dStage');
    const card = document.getElementById('hero3dCard');
    if (!stage || !card || prefersReducedMotion || typeof gsap === 'undefined') return;

    const rotXTo = gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power3.out' });
    const rotYTo = gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power3.out' });
    const xTo = gsap.quickTo(card, 'x', { duration: 0.35, ease: 'power3.out' });
    const yTo = gsap.quickTo(card, 'y', { duration: 0.35, ease: 'power3.out' });
    const scaleTo = gsap.quickTo(card, 'scale', { duration: 0.35, ease: 'power3.out' });

    stage.addEventListener('mousemove', (e) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;

      rotXTo(-ny * 12);
      rotYTo(nx * 12);
      xTo(nx * 8);
      yTo(ny * 8);
      scaleTo(1.015);

      card.style.setProperty('--glare-x', `${(nx + 0.5) * 100}%`);
      card.style.setProperty('--glare-y', `${(ny + 0.5) * 100}%`);
    });

    stage.addEventListener('mouseleave', () => {
      rotXTo(0);
      rotYTo(0);
      xTo(0);
      yTo(0);
      scaleTo(1);
    });
  }

  function initProjectsScroll() {
    const list = document.getElementById('projectsList');
    const prev = document.getElementById('projectsPrev');
    const next = document.getElementById('projectsNext');
    if (!list || !prev || !next) return;

    function updateButtons() {
      const maxScroll = list.scrollWidth - list.clientWidth;
      prev.disabled = list.scrollLeft <= 2;
      next.disabled = list.scrollLeft >= maxScroll - 2;
    }

    function scrollByCard(dir) {
      const card = list.querySelector('.project-row');
      const step = card ? card.getBoundingClientRect().width + 24 : 380;
      list.scrollBy({ left: dir * step, behavior: 'smooth' });
    }

    prev.addEventListener('click', () => scrollByCard(-1));
    next.addEventListener('click', () => scrollByCard(1));
    list.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons);
    updateButtons();
  }

  function runPreloaderAndHero() {
    if (prefersReducedMotion || typeof gsap === 'undefined') {
      if (preloader) preloader.remove();
      document.body.classList.remove('is-loading');
      return;
    }

    if (typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);
    }

    const heroTitle = document.querySelector('.hero-title');
    const heroWords = splitWords(heroTitle);

    const heroTl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
    if (navbar) {
      heroTl.from(navbar, { y: -16, opacity: 0, duration: 0.65 });
    }
    heroTl.from('.hero-kicker', { y: 16, opacity: 0, duration: 0.55 }, '-=0.35');
    if (heroWords.length) {
      heroTl.from(
        heroWords,
        {
          yPercent: 115,
          opacity: 0,
          duration: 0.8,
          stagger: 0.038,
          ease: 'power4.out'
        },
        '-=0.35'
      );
    }
    heroTl.from(
      ['.hero-description', '.hero-actions', '.hero-meta'],
      {
        y: 22,
        opacity: 0,
        duration: 0.65,
        stagger: 0.09
      },
      '-=0.45'
    );
    heroTl.from(
      '.hero-3d-stage',
      {
        scale: 0.9,
        y: 26,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out'
      },
      '-=0.65'
    );

    if (!preloader) {
      heroTl.play();
      initScrollAnimations();
      return;
    }

    document.body.classList.add('is-loading');
    const loaderText = document.getElementById('loaderText');
    const loaderFlourish = document.getElementById('loaderFlourish');

    const waitForFonts =
      document.fonts && document.fonts.ready
        ? Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 650))])
        : Promise.resolve();

    waitForFonts.then(() => {
      const loaderTl = gsap.timeline({
        onComplete: () => {
          preloader.remove();
          document.body.classList.remove('is-loading');
          initScrollAnimations();
        }
      });

      if (loaderText) {
        loaderTl
          .to(loaderText, {
            strokeDashoffset: 0,
            duration: 1.25,
            ease: 'power2.inOut'
          })
          .to(
            loaderText,
            {
              fill: 'rgba(237, 242, 247, 1)',
              strokeOpacity: 0.25,
              duration: 0.45,
              ease: 'power2.out'
            },
            '-=0.2'
          );
      }

      if (loaderFlourish) {
        loaderTl.to(
          loaderFlourish,
          {
            strokeDashoffset: 0,
            duration: 0.55,
            ease: 'power2.out'
          },
          '-=0.35'
        );
      }

      loaderTl
        .to(preloader, {
          yPercent: -100,
          duration: 0.72,
          ease: 'expo.inOut',
          delay: 0.14,
          onStart: () => {
            gsap.delayedCall(0.32, () => heroTl.play());
          }
        });
    });
  }

  function initScrollAnimations() {
    if (prefersReducedMotion || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

    gsap.to('.hero-inner', {
      y: 34,
      opacity: 0.45,
      ease: 'none',
      scrollTrigger: {
        trigger: '#hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true
      }
    });

    document.querySelectorAll('.section-header').forEach((header) => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: header,
          start: 'top 86%',
          once: true
        }
      });

      tl.from([header.querySelector('.section-index'), header.querySelector('.section-title')], {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.07,
        ease: 'power3.out'
      }).fromTo(
        header,
        { '--rule-scale': 0 },
        { '--rule-scale': 1, duration: 0.85, ease: 'power3.out' },
        '-=0.45'
      );
    });

    gsap.from('.profile-frame', {
      scale: 0.9,
      opacity: 0,
      duration: 0.85,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '#about',
        start: 'top 80%',
        once: true
      }
    });

    gsap.from('.about-facts > div', {
      y: 18,
      opacity: 0,
      duration: 0.65,
      stagger: 0.12,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.about-facts',
        start: 'top 86%',
        once: true
      }
    });

    gsap.from('.about-body > *', {
      y: 24,
      opacity: 0,
      duration: 0.7,
      stagger: 0.08,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.about-body',
        start: 'top 82%',
        once: true
      }
    });

    gsap.from('.project-row', {
      y: 30,
      opacity: 0,
      duration: 0.75,
      stagger: 0.1,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.projects-list',
        start: 'top 85%',
        once: true
      }
    });

    document.querySelectorAll('.experience-item').forEach((item) => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: item,
          start: 'top 85%',
          once: true
        }
      });

      tl.from(item.querySelector('.experience-meta'), {
        x: -18,
        opacity: 0,
        duration: 0.65,
        ease: 'power3.out'
      })
        .from(
          item.querySelector('.experience-details h3'),
          {
            y: 16,
            opacity: 0,
            duration: 0.6,
            ease: 'power3.out'
          },
          '-=0.45'
        )
        .from(
          item.querySelectorAll('.experience-details li'),
          {
            x: -12,
            opacity: 0,
            duration: 0.55,
            stagger: 0.06,
            ease: 'power2.out'
          },
          '-=0.4'
        );
    });

    gsap.from('.skills-marquee', {
      y: 22,
      opacity: 0,
      duration: 0.75,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.skills-marquee',
        start: 'top 88%',
        once: true
      }
    });

    gsap.from(['.connect-inner .section-index', '.connect-title', '.connect-subtitle'], {
      y: 22,
      opacity: 0,
      duration: 0.7,
      stagger: 0.08,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '#connect',
        start: 'top 82%',
        once: true
      }
    });

    gsap.from('.connect-card', {
      y: 24,
      opacity: 0,
      duration: 0.65,
      stagger: 0.1,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.connect-actions',
        start: 'top 88%',
        once: true
      }
    });

    if (isFinePointer) {
      document.querySelectorAll('.btn-primary, .btn-secondary').forEach((btn) => {
        const xTo = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
        const yTo = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });

        btn.addEventListener('mousemove', (e) => {
          const rect = btn.getBoundingClientRect();
          const relX = (e.clientX - rect.left - rect.width / 2) * 0.18;
          const relY = (e.clientY - rect.top - rect.height / 2) * 0.22;
          xTo(relX);
          yTo(relY);
        });

        btn.addEventListener('mouseleave', () => {
          xTo(0);
          yTo(0);
        });
      });
    }

    ScrollTrigger.refresh();
  }

  initSkillMarquees();
  initCustomCursor();
  initHero3dCard();
  initProjectsScroll();
  runPreloaderAndHero();
})();
