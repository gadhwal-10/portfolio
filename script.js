'use strict';

(() => {
  'use strict';

  // =========================================================================
  // Configuration Constants
  // =========================================================================

  const MARQUEE_DURATIONS = {
    left: 26,
    right: 31,
    'left-slow': 36
  };

  const MOTION_CONSTANTS = {
    mobileBreakpointPx: 640,
    anchorScrollOffsetPx: 82,
    scrollNavbarThresholdPx: 24,
    bottomDetectionSlackPx: 24,
    scrollProbeMaxPx: 320,
    scrollProbeViewportRatio: 0.36,
    dockRadiusPx: 235,
    dockMaxScaleDelta: 0.22,
    dockMaxLiftPx: 9,
    dockNearThreshold: 0.22,
    carouselCardGapPx: 24,
    carouselFallbackStepPx: 380,
    carouselEdgeEpsilonPx: 2,
    dragThresholdPx: 4,
    dragSpeedMultiplier: 1.15,
    fontTimeoutMs: 650,
    heroPlayDelayAfterLoaderSec: 0.32
  };

  // =========================================================================
  // DOM & Runtime Utilities
  // =========================================================================

  function byId(id, ctor) {
    const el = document.getElementById(id);
    return el instanceof ctor ? el : null;
  }

  function qs(selector, root = document) {
    return root.querySelector(selector);
  }

  function qsa(selector, root = document) {
    return Array.from(root.querySelectorAll(selector));
  }

  function setCssVar(el, name, value) {
    el.style.setProperty(name, value);
  }

  function toPx(value, decimals = 2) {
    const rounded = Number(value.toFixed(decimals));
    return `${rounded}px`;
  }

  function toPercent(value) {
    return `${value}%`;
  }

  function getGsap() {
    return typeof gsap !== 'undefined' ? gsap : null;
  }

  function getScrollTrigger() {
    return typeof ScrollTrigger !== 'undefined' ? ScrollTrigger : null;
  }

  function isMarqueeDirection(value) {
    return value === 'left' || value === 'right' || value === 'left-slow';
  }

  function computeNormalizedPointer(e, rect) {
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    return {
      nx: localX / width - 0.5,
      ny: localY / height - 0.5,
      localX,
      localY
    };
  }

  function detectCapabilities() {
    return {
      prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      isFinePointer: window.matchMedia('(hover: hover) and (pointer: fine)').matches
    };
  }

  function splitWords(element) {
    if (!element) return [];
    const created = [];

    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = (node.textContent ?? '').split(/(\s+)/);
        const frag = document.createDocumentFragment();

        for (const part of parts) {
          if (!part) continue;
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
        }

        const parent = node.parentNode;
        if (parent) {
          parent.replaceChild(frag, node);
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        for (const child of Array.from(node.childNodes)) {
          walk(child);
        }
      }
    }

    walk(element);
    return created;
  }

  // =========================================================================
  // Feature Controllers
  // =========================================================================

  class LiquidNavbarController {
    constructor(env) {
      this.env = env;
      this.name = 'LiquidNavbarController';
      this.isHoveringNavLinks = false;
      this.navbar = byId('navbar', HTMLElement);
      this.navToggle = byId('navToggle', HTMLButtonElement);
      this.navLinks = byId('navLinks', HTMLElement);
      this.navPill = byId('navPill', HTMLElement);
      this.navAnchors = this.navLinks ? qsa('a', this.navLinks) : [];
      this.sections = qsa('main section[id]');
    }

    init() {
      this.bindMobileDrawer();
      this.bindLiquidGlassAndPill();
      this.bindSmoothAnchorScroll();
      window.addEventListener('scroll', () => this.updateOnScroll(), { passive: true });
      this.updateOnScroll();
    }

    moveNavPill(target, immediate = false) {
      if (
        !this.navPill ||
        !this.navLinks ||
        window.innerWidth <= MOTION_CONSTANTS.mobileBreakpointPx
      ) {
        return;
      }

      const gsapApi = getGsap();

      if (target.kind === 'hidden') {
        if (gsapApi && !immediate) {
          gsapApi.to(this.navPill, {
            opacity: 0,
            duration: 0.25,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        } else {
          this.navPill.style.opacity = '0';
        }
        return;
      }

      const left = target.el.offsetLeft;
      const width = target.el.offsetWidth;

      if (gsapApi && !immediate && !this.env.prefersReducedMotion) {
        gsapApi.to(this.navPill, {
          x: left,
          width,
          opacity: 1,
          duration: 0.45,
          ease: 'back.out(1.45)',
          overwrite: 'auto'
        });
      } else {
        this.navPill.style.transform = `translate3d(${left}px, 0, 0)`;
        this.navPill.style.width = `${width}px`;
        this.navPill.style.opacity = '1';
      }
    }

    setMenuOpen(isOpen) {
      if (!this.navToggle || !this.navLinks) return;
      this.navToggle.classList.toggle('active', isOpen);
      this.navLinks.classList.toggle('open', isOpen);
      if (this.navbar) {
        this.navbar.classList.toggle('menu-open', isOpen);
      }
      this.navToggle.setAttribute('aria-expanded', String(isOpen));
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }

    bindMobileDrawer() {
      if (!this.navToggle || !this.navLinks) return;
      const navLinksEl = this.navLinks;

      this.navToggle.addEventListener('click', () => {
        this.setMenuOpen(!navLinksEl.classList.contains('open'));
      });

      for (const link of this.navAnchors) {
        link.addEventListener('click', () => this.setMenuOpen(false));
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navLinksEl.classList.contains('open')) {
          this.setMenuOpen(false);
        }
      });
    }

    bindLiquidGlassAndPill() {
      if (!this.navbar) return;
      const navbarEl = this.navbar;

      if (this.env.isFinePointer && !this.env.prefersReducedMotion) {
        navbarEl.addEventListener('mousemove', (e) => {
          const rect = navbarEl.getBoundingClientRect();
          setCssVar(navbarEl, '--nav-mx', `${e.clientX - rect.left}px`);
          setCssVar(navbarEl, '--nav-my', `${e.clientY - rect.top}px`);
        });
      }

      if (!this.navLinks || !this.navPill) return;
      const navLinksEl = this.navLinks;

      for (const link of this.navAnchors) {
        link.addEventListener('mouseenter', () => {
          this.isHoveringNavLinks = true;
          this.moveNavPill({ kind: 'element', el: link });
        });
      }

      navLinksEl.addEventListener('mouseleave', () => {
        this.isHoveringNavLinks = false;
        const activeLink = qs('a.active', navLinksEl);
        this.moveNavPill(
          activeLink ? { kind: 'element', el: activeLink } : { kind: 'hidden' }
        );
      });

      window.addEventListener('resize', () => {
        const activeLink = this.isHoveringNavLinks
          ? null
          : qs('a.active', navLinksEl);
        this.moveNavPill(
          activeLink ? { kind: 'element', el: activeLink } : { kind: 'hidden' },
          true
        );
      });
    }

    bindSmoothAnchorScroll() {
      const anchors = qsa('a[href^="#"]');
      for (const anchor of anchors) {
        anchor.addEventListener('click', (e) => {
          const href = anchor.getAttribute('href');
          if (!href || href === '#') return;
          const target = qs(href);
          if (!target) return;
          e.preventDefault();
          const top =
            target.getBoundingClientRect().top +
            window.scrollY -
            MOTION_CONSTANTS.anchorScrollOffsetPx;
          window.scrollTo({ top, behavior: 'smooth' });
        });
      }
    }

    updateOnScroll() {
      const scrollY = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));

      if (this.navbar) {
        this.navbar.classList.toggle(
          'scrolled',
          scrollY > MOTION_CONSTANTS.scrollNavbarThresholdPx
        );
        setCssVar(this.navbar, '--scroll-progress', progress.toFixed(4));
      }

      const atBottom =
        scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - MOTION_CONSTANTS.bottomDetectionSlackPx;
      const probe =
        scrollY +
        Math.min(
          MOTION_CONSTANTS.scrollProbeMaxPx,
          window.innerHeight * MOTION_CONSTANTS.scrollProbeViewportRatio
        );

      let activeId = '';
      const lastSection = this.sections[this.sections.length - 1];
      if (atBottom && lastSection) {
        activeId = lastSection.id;
      } else {
        for (const section of this.sections) {
          const top = section.offsetTop;
          const bottom = top + section.offsetHeight;
          if (probe >= top && probe < bottom) {
            activeId = section.id;
            break;
          }
        }
      }

      let activeLinkEl = null;
      for (const link of this.navAnchors) {
        const matches = Boolean(activeId && link.getAttribute('href') === `#${activeId}`);
        link.classList.toggle('active', matches);
        if (matches) {
          activeLinkEl = link;
        }
      }

      if (!this.isHoveringNavLinks) {
        this.moveNavPill(
          activeLinkEl ? { kind: 'element', el: activeLinkEl } : { kind: 'hidden' }
        );
      }
    }
  }

  class SkillMarqueeController {
    constructor(env) {
      this.env = env;
      this.name = 'SkillMarqueeController';
    }

    init() {
      const rows = qsa('.marquee-row');
      const gsapApi = getGsap();

      for (const row of rows) {
        const track = qs('[data-marquee]', row);
        if (!track) continue;

        const group = qs('.marquee-group', track);
        if (!group) continue;

        const clonedNode = group.cloneNode(true);
        if (clonedNode instanceof HTMLElement) {
          clonedNode.setAttribute('aria-hidden', 'true');
          track.appendChild(clonedNode);
        }

        if (this.env.prefersReducedMotion || !gsapApi) continue;

        const rawDirection = track.getAttribute('data-marquee');
        const direction = isMarqueeDirection(rawDirection) ? rawDirection : 'left';
        const isRight = direction === 'right';
        const duration = MARQUEE_DURATIONS[direction];

        const tween = gsapApi.fromTo(
          track,
          { xPercent: isRight ? -50 : 0 },
          {
            xPercent: isRight ? 0 : -50,
            duration,
            ease: 'none',
            repeat: -1
          }
        );

        if (this.env.isFinePointer) {
          this.bindDockWave(row, tween, gsapApi);
        }
      }
    }

    bindDockWave(row, tween, gsapApi) {
      const items = qsa('.marquee-item', row);
      let rafId = null;
      let pointerX = 0;

      const applyDockWave = () => {
        rafId = null;
        const radius = MOTION_CONSTANTS.dockRadiusPx;

        for (const item of items) {
          const rect = item.getBoundingClientRect();
          const centerX = rect.left + rect.width * 0.5;
          const dist = Math.abs(pointerX - centerX);

          if (dist < radius) {
            const proximity = 1 - dist / radius;
            const bell = Math.pow(Math.cos((1 - proximity) * Math.PI * 0.5), 1.5);
            const scale = 1 + bell * MOTION_CONSTANTS.dockMaxScaleDelta;
            const lift = -bell * MOTION_CONSTANTS.dockMaxLiftPx;

            setCssVar(item, '--dock-scale', scale.toFixed(3));
            setCssVar(item, '--dock-y', toPx(lift, 2));
            item.classList.toggle('is-dock-near', proximity > MOTION_CONSTANTS.dockNearThreshold);
          } else {
            setCssVar(item, '--dock-scale', '1');
            setCssVar(item, '--dock-y', '0px');
            item.classList.remove('is-dock-near');
          }
        }
      };

      row.addEventListener('mouseenter', () => {
        row.classList.add('has-hover');
        gsapApi.to(tween, { timeScale: 0.04, duration: 0.38, ease: 'power3.out' });
      });

      row.addEventListener('mousemove', (e) => {
        pointerX = e.clientX;
        if (rafId === null) {
          rafId = requestAnimationFrame(applyDockWave);
        }
      });

      row.addEventListener('mouseleave', () => {
        row.classList.remove('has-hover');
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        for (const item of items) {
          setCssVar(item, '--dock-scale', '1');
          setCssVar(item, '--dock-y', '0px');
          item.classList.remove('is-dock-near', 'is-hovered');
        }
        gsapApi.to(tween, { timeScale: 1, duration: 0.55, ease: 'power2.inOut' });
      });
    }
  }

  class CustomCursorController {
    constructor(env) {
      this.env = env;
      this.name = 'CustomCursorController';
    }

    init() {
      const gsapApi = getGsap();
      if (!this.env.isFinePointer || this.env.prefersReducedMotion || !gsapApi) return;

      const dot = byId('cursorDot', HTMLElement);
      const ring = byId('cursorRing', HTMLElement);
      if (!dot || !ring) return;

      document.body.classList.add('has-custom-cursor');

      const dotX = gsapApi.quickTo(dot, 'x', { duration: 0.08, ease: 'power3.out' });
      const dotY = gsapApi.quickTo(dot, 'y', { duration: 0.08, ease: 'power3.out' });
      const ringX = gsapApi.quickTo(ring, 'x', { duration: 0.24, ease: 'power3.out' });
      const ringY = gsapApi.quickTo(ring, 'y', { duration: 0.24, ease: 'power3.out' });

      const orb1 = qs('.ambient-orb--1');
      const orb2 = qs('.ambient-orb--2');
      const orb1X = orb1 ? gsapApi.quickTo(orb1, 'x', { duration: 1.6, ease: 'power2.out' }) : null;
      const orb1Y = orb1 ? gsapApi.quickTo(orb1, 'y', { duration: 1.6, ease: 'power2.out' }) : null;
      const orb2X = orb2 ? gsapApi.quickTo(orb2, 'x', { duration: 1.8, ease: 'power2.out' }) : null;
      const orb2Y = orb2 ? gsapApi.quickTo(orb2, 'y', { duration: 1.8, ease: 'power2.out' }) : null;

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

        if (orb1X && orb1Y && orb2X && orb2Y) {
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          orb1X(nx * 55);
          orb1Y(ny * 45);
          orb2X(-nx * 65);
          orb2Y(-ny * 50);
        }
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

      const hoverTargets = qsa(
        'a, button, .connect-card, .marquee-item, .project-row, .tag-list span'
      );
      for (const el of hoverTargets) {
        el.addEventListener('mouseenter', () => ring.classList.add('is-hovering'));
        el.addEventListener('mouseleave', () => ring.classList.remove('is-hovering'));
      }
    }
  }

  class Hero3dCardController {
    constructor(env) {
      this.env = env;
      this.name = 'Hero3dCardController';
    }

    init() {
      const gsapApi = getGsap();
      const stage = byId('hero3dStage', HTMLElement);
      const card = byId('hero3dCard', HTMLElement);
      if (!stage || !card || this.env.prefersReducedMotion || !gsapApi) return;

      const shadow = qs('.hero-3d-shadow', stage);

      gsapApi.to(stage, {
        y: -8,
        duration: 2.8,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut'
      });

      const rotXTo = gsapApi.quickTo(card, 'rotationX', { duration: 0.38, ease: 'power3.out' });
      const rotYTo = gsapApi.quickTo(card, 'rotationY', { duration: 0.38, ease: 'power3.out' });
      const xTo = gsapApi.quickTo(card, 'x', { duration: 0.34, ease: 'power3.out' });
      const yTo = gsapApi.quickTo(card, 'y', { duration: 0.34, ease: 'power3.out' });
      const scaleTo = gsapApi.quickTo(card, 'scale', { duration: 0.35, ease: 'power3.out' });
      const shadowXTo = shadow
        ? gsapApi.quickTo(shadow, 'x', { duration: 0.45, ease: 'power3.out' })
        : null;
      const shadowYTo = shadow
        ? gsapApi.quickTo(shadow, 'y', { duration: 0.45, ease: 'power3.out' })
        : null;

      stage.addEventListener('mousemove', (e) => {
        const { nx, ny } = computeNormalizedPointer(e, stage.getBoundingClientRect());

        rotXTo(-ny * 16);
        rotYTo(nx * 16);
        xTo(nx * 10);
        yTo(ny * 10);
        scaleTo(1.03);

        if (shadowXTo && shadowYTo) {
          shadowXTo(-nx * 18);
          shadowYTo(-ny * 14);
        }

        setCssVar(card, '--glare-x', toPercent((nx + 0.5) * 100));
        setCssVar(card, '--glare-y', toPercent((ny + 0.5) * 100));
      });

      stage.addEventListener('mouseleave', () => {
        rotXTo(0);
        rotYTo(0);
        xTo(0);
        yTo(0);
        scaleTo(1);
        if (shadowXTo && shadowYTo) {
          shadowXTo(0);
          shadowYTo(0);
        }
      });
    }
  }

  class InteractiveTiltController {
    constructor(env) {
      this.env = env;
      this.name = 'InteractiveTiltController';
    }

    init() {
      const gsapApi = getGsap();
      if (!this.env.isFinePointer || this.env.prefersReducedMotion || !gsapApi) return;

      for (const card of qsa('.project-row')) {
        const rotXTo = gsapApi.quickTo(card, 'rotationX', { duration: 0.38, ease: 'power3.out' });
        const rotYTo = gsapApi.quickTo(card, 'rotationY', { duration: 0.38, ease: 'power3.out' });
        const yTo = gsapApi.quickTo(card, 'y', { duration: 0.35, ease: 'power3.out' });
        const scaleTo = gsapApi.quickTo(card, 'scale', { duration: 0.35, ease: 'power3.out' });

        card.addEventListener('mousemove', (e) => {
          const { nx, ny, localX, localY } = computeNormalizedPointer(
            e,
            card.getBoundingClientRect()
          );

          setCssVar(card, '--card-mx', `${localX}px`);
          setCssVar(card, '--card-my', `${localY}px`);

          rotXTo(-ny * 8);
          rotYTo(nx * 8);
          yTo(-7);
          scaleTo(1.015);
        });

        card.addEventListener('mouseleave', () => {
          rotXTo(0);
          rotYTo(0);
          yTo(0);
          scaleTo(1);
        });
      }

      for (const card of qsa('.connect-card')) {
        const xTo = gsapApi.quickTo(card, 'x', { duration: 0.32, ease: 'power3.out' });
        const yTo = gsapApi.quickTo(card, 'y', { duration: 0.32, ease: 'power3.out' });

        card.addEventListener('mousemove', (e) => {
          const { nx, ny, localX, localY } = computeNormalizedPointer(
            e,
            card.getBoundingClientRect()
          );

          setCssVar(card, '--card-mx', `${localX}px`);
          setCssVar(card, '--card-my', `${localY}px`);
          xTo(nx * 10);
          yTo(ny * 8 - 4);
        });

        card.addEventListener('mouseleave', () => {
          xTo(0);
          yTo(0);
        });
      }
    }
  }

  class ProjectsCarouselController {
    constructor(env) {
      this.env = env;
      this.name = 'ProjectsCarouselController';
      this.dragState = { active: false };
    }

    init() {
      const list = byId('projectsList', HTMLElement);
      const prev = byId('projectsPrev', HTMLButtonElement);
      const next = byId('projectsNext', HTMLButtonElement);
      if (!list || !prev || !next) return;

      const updateButtons = () => {
        const maxScroll = list.scrollWidth - list.clientWidth;
        prev.disabled = list.scrollLeft <= MOTION_CONSTANTS.carouselEdgeEpsilonPx;
        next.disabled = list.scrollLeft >= maxScroll - MOTION_CONSTANTS.carouselEdgeEpsilonPx;
      };

      const scrollByCard = (dir) => {
        const card = qs('.project-row', list);
        const step = card
          ? card.getBoundingClientRect().width + MOTION_CONSTANTS.carouselCardGapPx
          : MOTION_CONSTANTS.carouselFallbackStepPx;
        list.scrollBy({ left: dir * step, behavior: 'smooth' });
      };

      prev.addEventListener('click', () => scrollByCard(-1));
      next.addEventListener('click', () => scrollByCard(1));
      list.addEventListener('scroll', updateButtons, { passive: true });
      window.addEventListener('resize', updateButtons);
      updateButtons();

      if (this.env.isFinePointer) {
        this.bindDragScroll(list);
      }
    }

    bindDragScroll(list) {
      list.addEventListener('mousedown', (e) => {
        if (e.target instanceof Element && e.target.closest('a, button')) return;
        this.dragState = {
          active: true,
          startX: e.pageX,
          scrollStart: list.scrollLeft,
          hasMoved: false
        };
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.dragState.active) return;
        const dx = e.pageX - this.dragState.startX;
        const hasMoved =
          this.dragState.hasMoved || Math.abs(dx) > MOTION_CONSTANTS.dragThresholdPx;

        if (hasMoved !== this.dragState.hasMoved) {
          this.dragState = { ...this.dragState, hasMoved };
        }

        if (hasMoved) {
          list.scrollLeft =
            this.dragState.scrollStart - dx * MOTION_CONSTANTS.dragSpeedMultiplier;
        }
      });

      window.addEventListener('mouseup', () => {
        this.dragState = { active: false };
      });
    }
  }

  class PreloaderAndRevealController {
    constructor(env) {
      this.env = env;
      this.name = 'PreloaderAndRevealController';
    }

    init() {
      const preloader = byId('preloader', HTMLElement);
      const gsapApi = getGsap();

      if (this.env.prefersReducedMotion || !gsapApi) {
        if (preloader) preloader.remove();
        document.body.classList.remove('is-loading');
        return;
      }

      const scrollTriggerApi = getScrollTrigger();
      if (scrollTriggerApi) {
        gsapApi.registerPlugin(scrollTriggerApi);
      }

      const heroTl = this.buildHeroTimeline(gsapApi);

      if (!preloader) {
        heroTl.play();
        this.initScrollAnimations(gsapApi);
        return;
      }

      document.body.classList.add('is-loading');
      const loaderText = byId('loaderText', SVGElement);
      const loaderFlourish = byId('loaderFlourish', SVGElement);

      const waitForFonts =
        document.fonts && document.fonts.ready
          ? Promise.race([
              document.fonts.ready,
              new Promise((resolve) =>
                setTimeout(resolve, MOTION_CONSTANTS.fontTimeoutMs)
              )
            ])
          : Promise.resolve();

      void waitForFonts.then(() => {
        const loaderTl = gsapApi.timeline({
          onComplete: () => {
            preloader.remove();
            document.body.classList.remove('is-loading');
            this.initScrollAnimations(gsapApi);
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

        loaderTl.to(preloader, {
          yPercent: -100,
          duration: 0.72,
          ease: 'expo.inOut',
          delay: 0.14,
          onStart: () => {
            gsapApi.delayedCall(MOTION_CONSTANTS.heroPlayDelayAfterLoaderSec, () => {
              heroTl.play();
            });
          }
        });
      });
    }

    buildHeroTimeline(gsapApi) {
      const navbar = byId('navbar', HTMLElement);
      const heroTitle = qs('.hero-title');
      const heroWords = splitWords(heroTitle);

      const heroTl = gsapApi.timeline({
        paused: true,
        defaults: { ease: 'power3.out' }
      });

      if (navbar) {
        heroTl.from(navbar, {
          y: -22,
          opacity: 0,
          duration: 0.72,
          clearProps: 'transform'
        });
      }

      heroTl.from('.hero-kicker', { y: 16, opacity: 0, duration: 0.55 }, '-=0.4');

      if (heroWords.length > 0) {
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

      return heroTl;
    }

    initScrollAnimations(gsapApi) {
      const scrollTriggerApi = getScrollTrigger();
      if (this.env.prefersReducedMotion || !scrollTriggerApi) return;

      gsapApi.to('.hero-inner', {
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

      for (const header of qsa('.section-header')) {
        const indexEl = qs('.section-index', header);
        const titleEl = qs('.section-title', header);
        const targets = [indexEl, titleEl].filter((el) => el !== null);

        const tl = gsapApi.timeline({
          scrollTrigger: {
            trigger: header,
            start: 'top 86%',
            once: true
          }
        });

        if (targets.length > 0) {
          tl.from(targets, {
            y: 18,
            opacity: 0,
            duration: 0.65,
            stagger: 0.07,
            ease: 'power3.out'
          });
        }

        tl.fromTo(
          header,
          { '--rule-scale': 0 },
          { '--rule-scale': 1, duration: 0.85, ease: 'power3.out' },
          '-=0.45'
        );
      }

      gsapApi.from('.profile-frame', {
        scale: 0.9,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '#about',
          start: 'top 80%',
          once: true
        }
      });

      gsapApi.from('.about-facts > div', {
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

      gsapApi.from('.about-body > *', {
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

      gsapApi.from('.project-row', {
        y: 30,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.projects-list',
          start: 'top 85%',
          once: true
        }
      });

      for (const item of qsa('.experience-item')) {
        const tl = gsapApi.timeline({
          scrollTrigger: {
            trigger: item,
            start: 'top 85%',
            once: true
          }
        });

        const metaEl = qs('.experience-meta', item);
        const headingEl = qs('.experience-details h3', item);
        const listItems = qsa('.experience-details li', item);

        if (metaEl) {
          tl.from(metaEl, {
            x: -18,
            opacity: 0,
            duration: 0.65,
            ease: 'power3.out'
          });
        }

        if (headingEl) {
          tl.from(
            headingEl,
            {
              y: 16,
              opacity: 0,
              duration: 0.6,
              ease: 'power3.out'
            },
            '-=0.45'
          );
        }

        if (listItems.length > 0) {
          tl.from(
            listItems,
            {
              x: -12,
              opacity: 0,
              duration: 0.55,
              stagger: 0.06,
              ease: 'power2.out'
            },
            '-=0.4'
          );
        }
      }

      gsapApi.from('.skills-marquee', {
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

      gsapApi.from(['.connect-inner .section-index', '.connect-title', '.connect-subtitle'], {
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

      gsapApi.from('.connect-card', {
        y: 24,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.connect-actions',
          start: 'top 88%',
          once: true
        }
      });

      if (this.env.isFinePointer) {
        for (const btn of qsa('.btn-primary, .btn-secondary')) {
          const xTo = gsapApi.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
          const yTo = gsapApi.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });

          btn.addEventListener('mousemove', (e) => {
            const rect = btn.getBoundingClientRect();
            const relX = (e.clientX - rect.left - rect.width / 2) * 0.22;
            const relY = (e.clientY - rect.top - rect.height / 2) * 0.26;
            xTo(relX);
            yTo(relY);
          });

          btn.addEventListener('mouseleave', () => {
            xTo(0);
            yTo(0);
          });
        }
      }

      scrollTriggerApi.refresh();
    }
  }

  // =========================================================================
  // Application Bootstrap
  // =========================================================================

  class PortfolioApp {
    constructor(env) {
      this.controllers = [
        new LiquidNavbarController(env),
        new SkillMarqueeController(env),
        new CustomCursorController(env),
        new Hero3dCardController(env),
        new InteractiveTiltController(env),
        new ProjectsCarouselController(env),
        new PreloaderAndRevealController(env)
      ];
    }

    mount() {
      for (const controller of this.controllers) {
        controller.init();
      }
    }
  }

  const app = new PortfolioApp(detectCapabilities());
  app.mount();
})();
