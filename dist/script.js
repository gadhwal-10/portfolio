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
      let floatTween = null;
      let lastCompact = null;

      const syncFloatAmplitude = () => {
        const isCompact =
          window.innerWidth <= MOTION_CONSTANTS.mobileBreakpointPx || !this.env.isFinePointer;
        if (lastCompact === isCompact) return;
        lastCompact = isCompact;

        if (floatTween) {
          floatTween.kill();
        }
        floatTween = gsapApi.to(stage, {
          y: isCompact ? -2 : -8,
          duration: isCompact ? 3.8 : 2.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut'
        });
      };

      syncFloatAmplitude();
      window.addEventListener('resize', syncFloatAmplitude);

      if (!this.env.isFinePointer) return;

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
        if (window.innerWidth <= MOTION_CONSTANTS.mobileBreakpointPx) return;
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
                fill: 'rgba(23, 25, 28, 1)',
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

      const isCompactHero =
        window.innerWidth <= MOTION_CONSTANTS.mobileBreakpointPx || !this.env.isFinePointer;

      heroTl.from(
        '.hero-3d-stage',
        {
          scale: isCompactHero ? 0.94 : 0.9,
          y: isCompactHero ? 8 : 26,
          opacity: 0,
          duration: isCompactHero ? 0.65 : 0.85,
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
  // 3D Background Parallax Scene + Spider-Man Scroll Web Shooter
  // =========================================================================

  const createIcosahedronGeometry = () => {
    const phi = (1 + Math.sqrt(5)) / 2;
    const raw = [
      { x: -1, y: phi, z: 0 }, { x: 1, y: phi, z: 0 },
      { x: -1, y: -phi, z: 0 }, { x: 1, y: -phi, z: 0 },
      { x: 0, y: -1, z: phi }, { x: 0, y: 1, z: phi },
      { x: 0, y: -1, z: -phi }, { x: 0, y: 1, z: -phi },
      { x: phi, y: 0, z: -1 }, { x: phi, y: 0, z: 1 },
      { x: -phi, y: 0, z: -1 }, { x: -phi, y: 0, z: 1 }
    ];
    const vertices = raw.map((v) => {
      const len = Math.hypot(v.x, v.y, v.z);
      return { x: v.x / len, y: v.y / len, z: v.z / len };
    });
    const faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ];
    const edgeSet = new Set();
    const edges = [];
    for (const face of faces) {
      for (let i = 0; i < face.length; i += 1) {
        const a = face[i];
        const b = face[(i + 1) % face.length];
        if (a === undefined || b === undefined) continue;
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          edges.push([a, b]);
        }
      }
    }
    return { vertices, edges, faces };
  };

  const createOctahedronGeometry = () => ({
    vertices: [
      { x: 0, y: 1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
      { x: 0.92, y: 0, z: 0 },
      { x: -0.92, y: 0, z: 0 },
      { x: 0, y: 0, z: 0.92 },
      { x: 0, y: 0, z: -0.92 }
    ],
    edges: [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2]
    ],
    faces: [
      [0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2],
      [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]
    ]
  });

  const createTetrahedronGeometry = () => {
    const s = 0.85;
    return {
      vertices: [
        { x: s, y: s, z: s },
        { x: -s, y: -s, z: s },
        { x: -s, y: s, z: -s },
        { x: s, y: -s, z: -s }
      ],
      edges: [
        [0, 1], [0, 2], [0, 3],
        [1, 2], [2, 3], [3, 1]
      ],
      faces: [
        [0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]
      ]
    };
  };

  const createTesseractGeometry = () => {
    const vertices = [];
    const outer = 0.92;
    const inner = 0.46;
    const signs = [-1, 1];
    for (const sx of signs) {
      for (const sy of signs) {
        for (const sz of signs) {
          vertices.push({ x: sx * outer, y: sy * outer, z: sz * outer });
        }
      }
    }
    for (const sx of signs) {
      for (const sy of signs) {
        for (const sz of signs) {
          vertices.push({ x: sx * inner, y: sy * inner, z: sz * inner });
        }
      }
    }
    const cubeEdges = [
      [0, 1], [0, 2], [0, 4],
      [1, 3], [1, 5],
      [2, 3], [2, 6],
      [3, 7],
      [4, 5], [4, 6],
      [5, 7],
      [6, 7]
    ];
    const edges = [];
    for (const [a, b] of cubeEdges) {
      edges.push([a, b]);
      edges.push([a + 8, b + 8]);
    }
    for (let i = 0; i < 8; i += 1) {
      edges.push([i, i + 8]);
    }
    const faces = [
      [0, 1, 3, 2], [4, 6, 7, 5],
      [0, 2, 6, 4], [1, 5, 7, 3],
      [0, 4, 5, 1], [2, 3, 7, 6]
    ];
    return { vertices, edges, faces };
  };

  const rotateVec3 = (v, rx, ry, rz) => {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const x1 = v.x * cy + v.z * sy;
    const z1 = -v.x * sy + v.z * cy;

    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const y2 = v.y * cx - z1 * sx;
    const z2 = v.y * sx + z1 * cx;

    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    return {
      x: x1 * cz - y2 * sz,
      y: x1 * sz + y2 * cz,
      z: z2
    };
  };

  const projectVec3 = (v, cx, cy, size, fov = 620) => {
    const zWorld = v.z * size;
    const scale = fov / Math.max(160, fov - zWorld);
    return {
      x: cx + v.x * size * scale,
      y: cy + v.y * size * scale,
      z: v.z,
      scale
    };
  };

  const faceNormal = (a, b, c) => {
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  };

  const SCENE_OBJECT_CONFIGS = [
    {
      id: 'hero-ico',
      kind: 'icosahedron',
      anchorX: 0.88,
      mobileAnchorX: 0.92,
      baseY: 0.28,
      depth: 0.42,
      size: 112,
      mobileScale: 0.56,
      rotSpeedX: 0.19,
      rotSpeedY: 0.28,
      rotSpeedZ: 0.08,
      phase: 0.4,
      accentColor: 'coral',
      opacity: 0.92,
      mobileOpacity: 0.52,
      initialRotX: 0.45,
      initialRotY: 0.25
    },
    {
      id: 'hero-gyro',
      kind: 'gyro',
      anchorX: 0.09,
      mobileAnchorX: 0.07,
      baseY: 0.68,
      depth: 0.26,
      size: 92,
      mobileScale: 0.5,
      rotSpeedX: 0.24,
      rotSpeedY: -0.32,
      rotSpeedZ: 0.16,
      phase: 1.7,
      accentColor: 'charcoal',
      opacity: 0.8,
      mobileOpacity: 0.4,
      initialRotX: 0.85,
      initialRotY: -0.4
    },
    {
      id: 'about-tesseract',
      kind: 'tesseract',
      anchorX: 0.1,
      mobileAnchorX: 0.08,
      baseY: 1.24,
      depth: 0.52,
      size: 86,
      mobileScale: 0.48,
      rotSpeedX: 0.21,
      rotSpeedY: 0.27,
      rotSpeedZ: 0.14,
      phase: 2.3,
      accentColor: 'charcoal',
      opacity: 0.86,
      mobileOpacity: 0.42,
      initialRotX: 0.35,
      initialRotY: 0.6
    },
    {
      id: 'projects-octa',
      kind: 'octahedron',
      anchorX: 0.91,
      mobileAnchorX: 0.92,
      baseY: 1.66,
      depth: 0.46,
      size: 88,
      mobileScale: 0.5,
      rotSpeedX: -0.25,
      rotSpeedY: 0.34,
      rotSpeedZ: 0.12,
      phase: 0.9,
      accentColor: 'coral',
      opacity: 0.9,
      mobileOpacity: 0.48,
      initialRotX: 0.2,
      initialRotY: 0.8
    },
    {
      id: 'exp-tetra',
      kind: 'tetrahedron',
      anchorX: 0.08,
      mobileAnchorX: 0.1,
      baseY: 2.28,
      depth: 0.62,
      size: 74,
      mobileScale: 0.5,
      rotSpeedX: 0.32,
      rotSpeedY: -0.26,
      rotSpeedZ: 0.19,
      phase: 3.1,
      accentColor: 'coral',
      opacity: 0.85,
      mobileOpacity: 0.44,
      initialRotX: 0.5,
      initialRotY: 0.15
    },
    {
      id: 'skills-gyro',
      kind: 'gyro',
      anchorX: 0.91,
      mobileAnchorX: 0.91,
      baseY: 2.74,
      depth: 0.38,
      size: 98,
      mobileScale: 0.48,
      rotSpeedX: -0.2,
      rotSpeedY: 0.31,
      rotSpeedZ: -0.17,
      phase: 4.2,
      accentColor: 'coral',
      opacity: 0.86,
      mobileOpacity: 0.44,
      initialRotX: 0.6,
      initialRotY: 0.4
    },
    {
      id: 'connect-ico',
      kind: 'icosahedron',
      anchorX: 0.11,
      mobileAnchorX: 0.1,
      baseY: 3.35,
      depth: 0.48,
      size: 96,
      mobileScale: 0.52,
      rotSpeedX: 0.17,
      rotSpeedY: -0.24,
      rotSpeedZ: 0.11,
      phase: 5.0,
      accentColor: 'steel',
      opacity: 0.84,
      mobileOpacity: 0.46,
      initialRotX: 0.3,
      initialRotY: 0.7
    }
  ];

  class SpatialWebSceneController {
    constructor(env) {
      this.env = env;
      this.name = 'SpatialWebSceneController';
      this.sceneCanvas = null;
      this.webCanvas = null;
      this.sceneCtx = null;
      this.webCtx = null;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.lastFrameTime = 0;
      this.startTime = 0;
      this.pointerX = 0;
      this.pointerY = 0;
      this.smoothPointerX = 0;
      this.smoothPointerY = 0;
      this.scrollY = 0;
      this.smoothScrollY = 0;
      this.lastScrollY = 0;
      this.scrollVelocity = 0;
      this.distanceSinceLastShot = 0;
      this.lastShotAt = 0;
      this.nextOriginSide = 'left';
      this.anchors = new Map();
      this.strands = [];
      this.spidey = {
        x: -60,
        y: 120,
        vx: 0,
        vy: 0,
        angle: 0,
        facing: 1,
        pose: 'swing',
        flipTimer: 0,
        flipDuration: 0.62,
        flipSpinDir: 1,
        anchorId: null,
        anchorX: 0,
        anchorY: 0,
        anchorScrollY: 0,
        swingLength: 140,
        swingAngle: 0.6,
        swingAngVel: 0,
        nextAutoSwingAt: 0,
        lastWebAt: 0,
        trail: []
      };
      this.geometries = {
        icosahedron: createIcosahedronGeometry(),
        octahedron: createOctahedronGeometry(),
        tesseract: createTesseractGeometry(),
        tetrahedron: createTetrahedronGeometry()
      };
      this.depthNodes = Array.from({ length: 28 }, (_, i) => ({
        x: ((i * 37.3) % 94 + 3) / 100,
        y: ((i * 53.7) % 100) / 100,
        z: 0.18 + ((i * 19.1) % 62) / 100,
        r: 1.1 + (i % 3) * 0.65
      }));

      this.loop = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        const elapsed = (now - this.startTime) / 1000;

        this.smoothPointerX += (this.pointerX - this.smoothPointerX) * Math.min(1, dt * 5);
        this.smoothPointerY += (this.pointerY - this.smoothPointerY) * Math.min(1, dt * 5);
        this.smoothScrollY += (this.scrollY - this.smoothScrollY) * Math.min(1, dt * 9);
        this.scrollVelocity *= Math.pow(0.08, dt);

        this.render3dScene(elapsed);
        this.renderWebShooter(now, dt);

        requestAnimationFrame(this.loop);
      };
    }

    init() {
      if (this.env.prefersReducedMotion) return;

      this.sceneCanvas = byId('scene3dCanvas', HTMLCanvasElement);
      this.webCanvas = byId('webShooterCanvas', HTMLCanvasElement);
      if (!this.sceneCanvas || !this.webCanvas) return;

      this.sceneCtx = this.sceneCanvas.getContext('2d');
      this.webCtx = this.webCanvas.getContext('2d');
      if (!this.sceneCtx || !this.webCtx) return;

      this.scrollY = window.scrollY;
      this.smoothScrollY = window.scrollY;
      this.lastScrollY = window.scrollY;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('scroll', () => this.onScroll(), { passive: true });

      if (this.env.isFinePointer) {
        window.addEventListener('mousemove', (e) => {
          this.pointerX = e.clientX / Math.max(1, this.width) - 0.5;
          this.pointerY = e.clientY / Math.max(1, this.height) - 0.5;
        }, { passive: true });
      }

      this.startTime = performance.now();
      this.lastFrameTime = this.startTime;
      this.spidey.x = this.width * 0.06;
      this.spidey.y = this.height * 0.34;
      this.spidey.anchorX = this.width * 0.22;
      this.spidey.anchorY = this.height * 0.14;
      this.spidey.anchorScrollY = this.smoothScrollY;
      this.spidey.nextAutoSwingAt = this.startTime + 2100;
      this.loop(this.startTime);

      window.setTimeout(() => {
        if (this.strands.length === 0) {
          this.fireWeb(1, 0.35);
        }
      }, 1900);
    }

    resize() {
      if (!this.sceneCanvas || !this.webCanvas || !this.sceneCtx || !this.webCtx) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;

      for (const canvas of [this.sceneCanvas, this.webCanvas]) {
        canvas.width = Math.round(this.width * this.dpr);
        canvas.height = Math.round(this.height * this.dpr);
        canvas.style.width = `${this.width}px`;
        canvas.style.height = `${this.height}px`;
      }
      this.sceneCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.webCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    onScroll() {
      const currentY = window.scrollY;
      const dy = currentY - this.lastScrollY;
      this.lastScrollY = currentY;
      this.scrollY = currentY;
      this.scrollVelocity = Math.max(-95, Math.min(95, this.scrollVelocity + dy * 0.42));

      const absDy = Math.abs(dy);
      this.distanceSinceLastShot += absDy;
      const now = performance.now();
      const isMobile = this.width <= MOTION_CONSTANTS.mobileBreakpointPx;
      const threshold = isMobile ? 165 : 135;

      if (this.distanceSinceLastShot >= threshold && now - this.lastShotAt > 140) {
        const direction = dy >= 0 ? 1 : -1;
        this.fireWeb(direction, Math.min(1, absDy / 90));
        this.distanceSinceLastShot = 0;
        this.lastShotAt = now;

        if (!isMobile && absDy > 85) {
          window.setTimeout(() => {
            this.fireWeb(direction, 0.72);
          }, 85);
        }
      }
    }

    fireWeb(scrollDir, intensity) {
      const now = performance.now();
      const isMobile = this.width <= MOTION_CONSTANTS.mobileBreakpointPx;
      const originSide = this.nextOriginSide;
      this.nextOriginSide = originSide === 'left' ? 'right' : 'left';

      const originX = originSide === 'left' ? -8 : this.width + 8;
      const originY = scrollDir >= 0
        ? this.height * (0.14 + Math.random() * 0.42)
        : this.height * (0.44 + Math.random() * 0.42);

      const targetSide = originSide === 'left' ? 'right' : 'left';
      let bestAnchor = null;
      let bestScore = Infinity;

      for (const anchor of this.anchors.values()) {
        if (anchor.y < 36 || anchor.y > this.height - 36) continue;
        if (!isMobile && anchor.side !== targetSide) continue;
        const dist = Math.hypot(anchor.x - originX, anchor.y - originY);
        const score = Math.abs(anchor.y - this.height * (scrollDir >= 0 ? 0.62 : 0.36)) + dist * 0.1;
        if (score < bestScore) {
          bestScore = score;
          bestAnchor = anchor;
        }
      }

      const fallbackX = targetSide === 'right'
        ? this.width * (isMobile ? 0.87 + Math.random() * 0.1 : 0.78 + Math.random() * 0.17)
        : this.width * (isMobile ? 0.04 + Math.random() * 0.1 : 0.05 + Math.random() * 0.17);
      const fallbackY = scrollDir >= 0
        ? this.height * (0.28 + Math.random() * 0.56)
        : this.height * (0.16 + Math.random() * 0.54);

      const targetX = bestAnchor ? bestAnchor.x : fallbackX;
      const targetY = bestAnchor ? bestAnchor.y : fallbackY;

      let bridgeFrom = null;
      const previous = this.strands[this.strands.length - 1];
      if (previous && now - previous.createdAt < 1800) {
        bridgeFrom = {
          x: previous.targetX,
          y: previous.targetY,
          scrollY: previous.targetScrollY
        };
      }

      this.strands.push({
        originX,
        originY,
        originSide,
        targetAnchorId: bestAnchor ? bestAnchor.id : null,
        targetX,
        targetY,
        targetScrollY: this.smoothScrollY,
        createdAt: now,
        shootDuration: 150 + Math.random() * 75,
        lifetime: isMobile ? 3400 : 4400 + Math.random() * 900,
        bendSign: Math.random() > 0.5 ? 1 : -1,
        seed: Math.random() * Math.PI * 2,
        bridgeFrom,
        recoilAmp: (18 + intensity * 26) * (scrollDir >= 0 ? 1 : -1),
        recoilVel: 0,
        hasSplattered: false,
        splatterRadius: bestAnchor ? Math.min(34, bestAnchor.radius * 0.42 + 12) : isMobile ? 16 : 24
      });

      const maxStrands = isMobile ? 5 : 9;
      while (this.strands.length > maxStrands) {
        this.strands.shift();
      }

      this.attachSpideyToAnchor(
        bestAnchor ? bestAnchor.id : null,
        targetX,
        targetY,
        now,
        intensity
      );
    }

    attachSpideyToAnchor(anchorId, tx, ty, now, intensity) {
      const s = this.spidey;
      const dx = s.x - tx;
      const dy = s.y - ty;
      const dist = Math.hypot(dx, dy);
      const isMobile = this.width <= MOTION_CONSTANTS.mobileBreakpointPx;
      const maxLen = isMobile ? Math.min(180, this.width * 0.42) : Math.min(260, this.width * 0.24);
      const minLen = isMobile ? 86 : 120;

      if (now - s.lastWebAt > 420 && dist > (isMobile ? 120 : 180)) {
        s.pose = 'flip';
        s.flipTimer = 0;
        s.flipDuration = 0.46 + Math.random() * 0.16;
        s.flipSpinDir = tx >= s.x ? 1 : -1;
      } else {
        s.pose = 'swing';
      }

      s.facing = tx >= s.x ? 1 : -1;
      s.anchorId = anchorId;
      s.anchorX = tx;
      s.anchorY = ty;
      s.anchorScrollY = this.smoothScrollY;
      s.swingLength = Math.max(minLen, Math.min(maxLen, dist * 0.72));
      s.swingAngle = Math.atan2(s.x - tx, Math.max(24, s.y - ty));
      const dir = tx >= s.x ? -1 : 1;
      s.swingAngVel = dir * (1.85 + intensity * 1.45);
      s.lastWebAt = now;
      s.nextAutoSwingAt = now + (isMobile ? 3600 : 2800) + Math.random() * 1400;
    }

    render3dScene(elapsed) {
      const ctx = this.sceneCtx;
      if (!ctx) return;

      ctx.clearRect(0, 0, this.width, this.height);
      const isMobile = this.width <= MOTION_CONSTANTS.mobileBreakpointPx;
      const scrollNorm = this.smoothScrollY / Math.max(1, this.height);
      const docHeight = Math.max(this.height * 2, document.documentElement.scrollHeight);
      const maxScroll = Math.max(1, docHeight - this.height);
      const scrollProgress = this.smoothScrollY / maxScroll;

      ctx.save();
      for (const node of this.depthNodes) {
        const px = node.x * this.width - this.smoothPointerX * 48 * node.z;
        const wrappedY = ((node.y * this.height * 1.4 - this.smoothScrollY * node.z * 0.45) % (this.height + 120) + (this.height + 120)) % (this.height + 120) - 60;
        const py = wrappedY - this.smoothPointerY * 32 * node.z;
        const isCoral = node.z > 0.62;
        ctx.fillStyle = isCoral
          ? `rgba(255, 75, 50, ${(0.28 * (isMobile ? 0.55 : 1)).toFixed(3)})`
          : `rgba(23, 25, 28, ${(0.18 * (isMobile ? 0.55 : 1)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, node.r * (isMobile ? 0.8 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      this.anchors.clear();

      for (const cfg of SCENE_OBJECT_CONFIGS) {
        const size = cfg.size * (isMobile ? cfg.mobileScale : 1);
        const cxBase = (isMobile ? cfg.mobileAnchorX : cfg.anchorX) * this.width;
        const cx = cxBase + this.smoothPointerX * -58 * cfg.depth + Math.sin(elapsed * 0.55 + cfg.phase) * (isMobile ? 4 : 10);

        const pageBand = cfg.baseY * this.height;
        const rawY = pageBand - this.smoothScrollY * (0.68 + cfg.depth * 0.55);
        const cycleHeight = this.height * 3.85;
        const wrappedOffset = ((rawY + this.height * 0.65) % cycleHeight + cycleHeight) % cycleHeight - this.height * 0.65;
        const cy = wrappedOffset + this.smoothPointerY * -42 * cfg.depth + Math.cos(elapsed * 0.45 + cfg.phase) * (isMobile ? 3 : 8);

        if (cy < -size * 2 || cy > this.height + size * 2) continue;

        const rx = cfg.initialRotX + elapsed * cfg.rotSpeedX + scrollNorm * 0.55 * cfg.depth + this.smoothPointerY * 0.7;
        const ry = cfg.initialRotY + elapsed * cfg.rotSpeedY + scrollProgress * Math.PI * 1.4 + this.smoothPointerX * 0.85;
        const rz = elapsed * cfg.rotSpeedZ + scrollNorm * 0.14;
        const alpha = isMobile ? cfg.mobileOpacity : cfg.opacity;

        this.anchors.set(cfg.id, {
          id: cfg.id,
          x: cx,
          y: cy,
          side: cx < this.width * 0.5 ? 'left' : 'right',
          radius: size
        });

        ctx.save();
        ctx.globalAlpha = alpha;

        if (cfg.kind === 'gyro') {
          this.drawGyroRings(ctx, cx, cy, size, rx, ry, rz, cfg.accentColor);
        } else {
          const geometry = this.geometries[cfg.kind];
          this.drawPolyhedron(ctx, geometry, cx, cy, size, rx, ry, rz, cfg.accentColor, cfg.kind === 'tesseract');
        }

        ctx.restore();
      }
    }

    drawPolyhedron(ctx, geometry, cx, cy, size, rx, ry, rz, accent, wireframeOnly) {
      const rotated = geometry.vertices.map((v) => rotateVec3(v, rx, ry, rz));
      const projected = rotated.map((v) => projectVec3(v, cx, cy, size));

      if (accent === 'coral') {
        const glow = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 1.35);
        glow.addColorStop(0, 'rgba(255, 75, 50, 0.16)');
        glow.addColorStop(0.55, 'rgba(255, 75, 50, 0.05)');
        glow.addColorStop(1, 'rgba(255, 75, 50, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 1.35, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!wireframeOnly) {
        const lightDir = { x: -0.52, y: -0.64, z: 0.56 };
        const rimDir = { x: 0.85, y: 0.12, z: 0.42 };

        const sortedFaces = geometry.faces
          .map((face) => {
            const avgZ =
              face.reduce((acc, idx) => acc + (rotated[idx] ? rotated[idx].z : 0), 0) / face.length;
            return { face, avgZ };
          })
          .sort((a, b) => a.avgZ - b.avgZ);

        for (const item of sortedFaces) {
          const i0 = item.face[0];
          const i1 = item.face[1];
          const i2 = item.face[2];
          if (i0 === undefined || i1 === undefined || i2 === undefined) continue;
          const v0 = rotated[i0];
          const v1 = rotated[i1];
          const v2 = rotated[i2];
          if (!v0 || !v1 || !v2) continue;

          const n = faceNormal(v0, v1, v2);
          const diffuse = Math.max(0, n.x * lightDir.x + n.y * lightDir.y + n.z * lightDir.z);
          const rim = Math.max(0, n.x * rimDir.x + n.y * rimDir.y + n.z * rimDir.z);

          ctx.beginPath();
          for (let k = 0; k < item.face.length; k += 1) {
            const idx = item.face[k];
            const p = idx !== undefined ? projected[idx] : undefined;
            if (!p) continue;
            if (k === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();

          if (accent === 'coral') {
            const r = Math.round(28 + diffuse * 82 + rim * 145);
            const g = Math.round(31 + diffuse * 78 + rim * 44);
            const b = Math.round(36 + diffuse * 82 + rim * 24);
            const faceAlpha = item.avgZ >= 0 ? 0.24 + rim * 0.2 : 0.1 + rim * 0.08;
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${faceAlpha.toFixed(3)})`;
          } else if (accent === 'charcoal') {
            const shade = Math.round(24 + diffuse * 90 + rim * 38);
            const faceAlpha = item.avgZ >= 0 ? 0.2 : 0.08;
            ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 9}, ${faceAlpha.toFixed(3)})`;
          } else {
            const r = Math.round(92 + diffuse * 110 + rim * 42);
            const g = Math.round(104 + diffuse * 110 + rim * 20);
            const b = Math.round(118 + diffuse * 110 + rim * 14);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${item.avgZ >= 0 ? 0.26 : 0.11})`;
          }
          ctx.fill();
        }
      }

      for (const [a, b] of geometry.edges) {
        const pa = projected[a];
        const pb = projected[b];
        if (!pa || !pb) continue;
        const depthAvg = (pa.z + pb.z) * 0.5;
        const depthFactor = Math.max(0.22, Math.min(1, (depthAvg + 1.2) / 2.2));
        const isInner = wireframeOnly && a >= 8 && b >= 8;

        ctx.lineWidth = isInner ? 1.35 : 0.95 + depthFactor * 0.85;
        if (isInner || (accent === 'coral' && depthAvg > 0.32)) {
          ctx.strokeStyle = `rgba(255, 75, 50, ${(0.28 + depthFactor * 0.56).toFixed(3)})`;
        } else if (accent === 'steel') {
          ctx.strokeStyle = `rgba(248, 250, 252, ${(0.2 + depthFactor * 0.45).toFixed(3)})`;
        } else {
          ctx.strokeStyle = `rgba(23, 25, 28, ${(0.18 + depthFactor * 0.42).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }

      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        if (!p || p.z < 0.2) continue;
        const dotR = (wireframeOnly && i >= 8 ? 2.6 : 1.9) * p.scale;
        ctx.fillStyle = accent === 'coral' || (wireframeOnly && i >= 8)
          ? 'rgba(255, 75, 50, 0.78)'
          : 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawGyroRings(ctx, cx, cy, size, rx, ry, rz, accent) {
      const rings = [
        { r: 1.0, ax: rx, ay: ry, az: rz, coral: accent === 'coral', width: 1.5 },
        { r: 0.78, ax: rx * 0.8 + 1.15, ay: -ry * 1.1, az: rz * 0.7, coral: false, width: 1.2 },
        { r: 0.56, ax: -rx * 1.25, ay: ry * 0.9 + 0.8, az: -rz, coral: true, width: 1.4 }
      ];

      const segments = 44;
      for (const ring of rings) {
        ctx.beginPath();
        for (let i = 0; i <= segments; i += 1) {
          const theta = (i / segments) * Math.PI * 2;
          const v = {
            x: Math.cos(theta) * ring.r,
            y: Math.sin(theta) * ring.r,
            z: 0
          };
          const rv = rotateVec3(v, ring.ax, ring.ay, ring.az);
          const pv = projectVec3(rv, cx, cy, size);
          if (i === 0) ctx.moveTo(pv.x, pv.y);
          else ctx.lineTo(pv.x, pv.y);
        }
        ctx.lineWidth = ring.width;
        ctx.strokeStyle = ring.coral
          ? 'rgba(255, 75, 50, 0.58)'
          : 'rgba(23, 25, 28, 0.34)';
        ctx.stroke();

        const orbV = rotateVec3(
          { x: Math.cos(ry * 2.2) * ring.r, y: Math.sin(ry * 2.2) * ring.r, z: 0 },
          ring.ax,
          ring.ay,
          ring.az
        );
        const op = projectVec3(orbV, cx, cy, size);
        ctx.fillStyle = ring.coral ? '#FF4B32' : '#17191C';
        ctx.beginPath();
        ctx.arc(op.x, op.y, 2.8 * op.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255, 75, 50, 0.82)';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    renderWebShooter(now, dt) {
      const ctx = this.webCtx;
      if (!ctx) return;

      ctx.clearRect(0, 0, this.width, this.height);

      for (let i = this.strands.length - 1; i >= 0; i -= 1) {
        const s = this.strands[i];
        if (!s || now - s.createdAt > s.lifetime) {
          this.strands.splice(i, 1);
        }
      }

      const isMobile = this.width <= MOTION_CONSTANTS.mobileBreakpointPx;

      for (const strand of this.strands) {
        const age = now - strand.createdAt;
        const shootT = Math.min(1, age / strand.shootDuration);
        const easedShoot = 1 - Math.pow(1 - shootT, 3);

        const fadeOutStart = strand.lifetime - 1200;
        const alpha = age > fadeOutStart
          ? Math.max(0, 1 - (age - fadeOutStart) / 1200)
          : 1;
        const globalAlpha = alpha * (isMobile ? 0.68 : 0.92);

        if (strand.targetAnchorId) {
          const live = this.anchors.get(strand.targetAnchorId);
          if (live) {
            strand.targetX = live.x;
            strand.targetY = live.y;
          }
        }

        const originX = strand.originX;
        const originY = strand.originY + (strand.targetScrollY - this.smoothScrollY) * 0.22;
        const tx = strand.targetX;
        const ty = strand.targetAnchorId
          ? strand.targetY
          : strand.targetY + (strand.targetScrollY - this.smoothScrollY) * 0.72;

        const scrollExcite = this.scrollVelocity * 0.42 * strand.bendSign;
        const springK = 140;
        const damping = 7.8;
        const acc = -springK * strand.recoilAmp - damping * strand.recoilVel + scrollExcite * 4.5;
        strand.recoilVel += acc * dt;
        strand.recoilAmp += strand.recoilVel * dt;

        const curX = originX + (tx - originX) * easedShoot;
        const curY = originY + (ty - originY) * easedShoot;
        const dx = curX - originX;
        const dy = curY - originY;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const sagOffset = strand.recoilAmp * (shootT < 1 ? 0.35 : 1) + Math.sin(age * 0.008 + strand.seed) * 2.5;
        const ctrlX = (originX + curX) * 0.5 + nx * sagOffset;
        const ctrlY = (originY + curY) * 0.5 + ny * sagOffset;

        ctx.save();
        ctx.globalAlpha = globalAlpha;

        if (strand.bridgeFrom && shootT >= 1) {
          const bx = strand.bridgeFrom.x;
          const by = strand.bridgeFrom.y + (strand.bridgeFrom.scrollY - this.smoothScrollY) * 0.72;
          const bridgeDist = Math.hypot(tx - bx, ty - by);
          if (bridgeDist > 40 && bridgeDist < this.height * 1.15) {
            const bmx = (tx + bx) * 0.5 + Math.sin(strand.seed) * 14;
            const bmy = (ty + by) * 0.5 + 16;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
            ctx.lineWidth = 0.85;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(bmx, bmy, tx, ty);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        ctx.strokeStyle = 'rgba(23, 25, 28, 0.42)';
        ctx.lineWidth = isMobile ? 2.0 : 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.quadraticCurveTo(ctrlX + nx * 1.2, ctrlY + ny * 1.2, curX, curY);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
        ctx.lineWidth = isMobile ? 1.2 : 1.55;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, curX, curY);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        const twistSteps = 22;
        for (let k = 0; k <= twistSteps; k += 1) {
          const u = k / twistSteps;
          const inv = 1 - u;
          const px = inv * inv * originX + 2 * inv * u * ctrlX + u * u * curX;
          const py = inv * inv * originY + 2 * inv * u * ctrlY + u * u * curY;
          const wave = Math.sin(u * Math.PI * 5 + strand.seed) * 3.8 * Math.sin(u * Math.PI);
          const wx = px + nx * wave;
          const wy = py + ny * wave;
          if (k === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        if (shootT < 1) {
          const tipGlow = ctx.createRadialGradient(curX, curY, 1, curX, curY, 13);
          tipGlow.addColorStop(0, '#FF4B32');
          tipGlow.addColorStop(0.45, 'rgba(255, 75, 50, 0.55)');
          tipGlow.addColorStop(1, 'rgba(255, 75, 50, 0)');
          ctx.fillStyle = tipGlow;
          ctx.beginPath();
          ctx.arc(curX, curY, 13, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(curX, curY, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const splatAge = age - strand.shootDuration;
          const bloomT = Math.min(1, splatAge / 240);
          const easedBloom = 1 - Math.pow(1 - bloomT, 3);
          const R = strand.splatterRadius * easedBloom;

          const ringPulse = 1 + Math.min(1.6, splatAge / 420);
          if (splatAge < 550) {
            ctx.strokeStyle = `rgba(255, 75, 50, ${(0.85 * (1 - splatAge / 550)).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(tx, ty, 6 + R * 0.65 * ringPulse, 0, Math.PI * 2);
            ctx.stroke();
          }

          const spokes = 8;
          ctx.lineWidth = 0.85;
          for (let sIdx = 0; sIdx < spokes; sIdx += 1) {
            const ang = (sIdx / spokes) * Math.PI * 2 + strand.seed * 0.4;
            const sx = tx + Math.cos(ang) * R;
            const sy = ty + Math.sin(ang) * R;
            ctx.strokeStyle = 'rgba(23, 25, 28, 0.3)';
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(sx, sy);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(sx, sy);
            ctx.stroke();
          }

          const rings = [0.42, 0.76];
          for (const rf of rings) {
            const rr = R * rf;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.66)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            for (let sIdx = 0; sIdx <= spokes; sIdx += 1) {
              const ang = (sIdx / spokes) * Math.PI * 2 + strand.seed * 0.4;
              const nextAng = ((sIdx + 1) / spokes) * Math.PI * 2 + strand.seed * 0.4;
              const ax = tx + Math.cos(ang) * rr;
              const ay = ty + Math.sin(ang) * rr;
              const midAng = (ang + nextAng) * 0.5;
              const mx = tx + Math.cos(midAng) * (rr * 0.8);
              const my = ty + Math.sin(midAng) * (rr * 0.8);
              const bx = tx + Math.cos(nextAng) * rr;
              const by = ty + Math.sin(nextAng) * rr;
              if (sIdx === 0) ctx.moveTo(ax, ay);
              ctx.quadraticCurveTo(mx, my, bx, by);
            }
            ctx.stroke();
          }

          ctx.fillStyle = '#FF4B32';
          ctx.beginPath();
          ctx.arc(tx, ty, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(tx, ty, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      this.updateAndDrawSpidey(ctx, now, dt);
    }

    updateAndDrawSpidey(ctx, now, dt) {
      const s = this.spidey;
      const isMobile = this.width <= MOTION_CONSTANTS.mobileBreakpointPx;
      const scale = isMobile ? 0.74 : 1.04;

      if (now >= s.nextAutoSwingAt) {
        const dir = Math.random() > 0.42 ? 1 : -1;
        this.fireWeb(dir, 0.55);
      }

      let ax = s.anchorX;
      let ay = s.anchorY + (s.anchorScrollY - this.smoothScrollY) * 0.6;
      if (s.anchorId) {
        const live = this.anchors.get(s.anchorId);
        if (live) {
          ax = live.x;
          ay = live.y;
          s.anchorX = live.x;
          s.anchorY = live.y;
          s.anchorScrollY = this.smoothScrollY;
        }
      }

      ay = Math.max(40, Math.min(this.height * 0.62, ay));
      ax = Math.max(26, Math.min(this.width - 26, ax));

      const gravity = 7.4;
      const scrollBreeze = -this.scrollVelocity * 0.018;
      const angAcc = -(gravity / Math.max(70, s.swingLength)) * Math.sin(s.swingAngle) * 58 + scrollBreeze;
      s.swingAngVel += angAcc * dt;
      s.swingAngVel *= Math.pow(0.58, dt);
      s.swingAngle += s.swingAngVel * dt;

      if (s.swingAngle > 1.28) {
        s.swingAngle = 1.28;
        s.swingAngVel *= -0.55;
      } else if (s.swingAngle < -1.28) {
        s.swingAngle = -1.28;
        s.swingAngVel *= -0.55;
      }

      const targetX = ax + Math.sin(s.swingAngle) * s.swingLength;
      const targetY = Math.min(
        this.height - 54,
        Math.max(82, ay + Math.cos(s.swingAngle) * s.swingLength)
      );

      const prevX = s.x;
      const prevY = s.y;
      const chase = Math.min(1, dt * (s.pose === 'flip' ? 4.4 : 6.2));
      s.x += (targetX - s.x) * chase;
      s.y += (targetY - s.y) * chase;
      s.vx = (s.x - prevX) / Math.max(0.001, dt);
      s.vy = (s.y - prevY) / Math.max(0.001, dt);

      if (Math.abs(s.vx) > 22) {
        s.facing = s.vx >= 0 ? 1 : -1;
      }

      if (s.pose === 'flip') {
        s.flipTimer += dt;
        const p = Math.min(1, s.flipTimer / s.flipDuration);
        s.angle = p * Math.PI * 2 * s.flipSpinDir;
        if (p >= 1) {
          s.pose = 'swing';
          s.angle = 0;
        }
      } else {
        const leanTarget = Math.max(-0.52, Math.min(0.52, s.swingAngle * 0.55 + s.vx * 0.0011));
        s.angle += (leanTarget - s.angle) * Math.min(1, dt * 8);
      }

      const speed = Math.hypot(s.vx, s.vy);
      if (speed > 35) {
        s.trail.push({ x: s.x, y: s.y, alpha: Math.min(0.62, speed / 540) });
        if (s.trail.length > 14) {
          s.trail.shift();
        }
      }
      for (let i = s.trail.length - 1; i >= 0; i -= 1) {
        const pt = s.trail[i];
        if (!pt) continue;
        const nextAlpha = pt.alpha - dt * 1.9;
        if (nextAlpha <= 0) {
          s.trail.splice(i, 1);
        } else {
          s.trail[i] = { x: pt.x, y: pt.y, alpha: nextAlpha };
        }
      }

      ctx.save();
      ctx.globalAlpha = isMobile ? 0.88 : 0.98;

      if (s.trail.length > 2) {
        for (let i = 1; i < s.trail.length; i += 1) {
          const p0 = s.trail[i - 1];
          const p1 = s.trail[i];
          if (!p0 || !p1) continue;
          ctx.strokeStyle = `rgba(255, 75, 50, ${(p1.alpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = (i / s.trail.length) * 2.6 * scale;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      const toAx = ax - s.x;
      const toAy = ay - s.y;
      const toALen = Math.hypot(toAx, toAy) || 1;
      const handX = s.x + (toAx / toALen) * 14 * scale;
      const handY = s.y + (toAy / toALen) * 14 * scale;

      if (s.pose !== 'flip' || s.flipTimer > s.flipDuration * 0.45) {
        ctx.strokeStyle = 'rgba(23, 25, 28, 0.44)';
        ctx.lineWidth = isMobile ? 1.8 : 2.2;
        ctx.beginPath();
        ctx.moveTo(handX, handY);
        ctx.lineTo(ax, ay);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = isMobile ? 1.05 : 1.3;
        ctx.beginPath();
        ctx.moveTo(handX, handY);
        ctx.lineTo(ax, ay);
        ctx.stroke();

        ctx.fillStyle = '#FF4B32';
        ctx.beginPath();
        ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ax, ay, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.scale(s.facing * scale, scale);

      const isFlip = s.pose === 'flip';

      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      aura.addColorStop(0, 'rgba(255, 75, 50, 0.22)');
      aura.addColorStop(1, 'rgba(255, 75, 50, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      if (isFlip) {
        ctx.moveTo(-2, 4);
        ctx.lineTo(-9, 9);
        ctx.lineTo(-3, 14);
      } else {
        ctx.moveTo(-2, 5);
        ctx.lineTo(-10, 12);
        ctx.lineTo(-16, 8);
      }
      ctx.stroke();

      ctx.strokeStyle = '#FF4B32';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      if (isFlip) {
        ctx.moveTo(-9, 9);
        ctx.lineTo(-3, 14);
      } else {
        ctx.moveTo(-10, 12);
        ctx.lineTo(-16, 8);
      }
      ctx.stroke();

      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 5.6;
      ctx.beginPath();
      if (isFlip) {
        ctx.moveTo(2, 4);
        ctx.lineTo(10, 6);
        ctx.lineTo(5, 13);
      } else {
        ctx.moveTo(2, 5);
        ctx.lineTo(11, 4);
        ctx.lineTo(7, 13);
      }
      ctx.stroke();

      ctx.strokeStyle = '#FF4B32';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      if (isFlip) {
        ctx.moveTo(10, 6);
        ctx.lineTo(5, 13);
      } else {
        ctx.moveTo(11, 4);
        ctx.lineTo(7, 13);
      }
      ctx.stroke();

      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      if (isFlip) {
        ctx.moveTo(-3, -4);
        ctx.lineTo(-10, -2);
        ctx.lineTo(-8, 6);
      } else {
        ctx.moveTo(-3, -4);
        ctx.lineTo(-12, -1);
        ctx.lineTo(-14, 6);
      }
      ctx.stroke();
      ctx.strokeStyle = '#FF4B32';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      if (isFlip) {
        ctx.moveTo(-10, -2);
        ctx.lineTo(-8, 6);
      } else {
        ctx.moveTo(-12, -1);
        ctx.lineTo(-14, 6);
      }
      ctx.stroke();

      ctx.fillStyle = '#17191C';
      ctx.beginPath();
      ctx.moveTo(-5.5, -5.5);
      ctx.lineTo(5.8, -6);
      ctx.lineTo(4.2, 6.2);
      ctx.lineTo(-4.2, 6.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FF4B32';
      ctx.beginPath();
      ctx.moveTo(-3.2, -5.2);
      ctx.lineTo(4.2, -5.4);
      ctx.lineTo(2.4, 2.2);
      ctx.lineTo(-2.4, 2.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#17191C';
      ctx.beginPath();
      ctx.ellipse(0.6, -1.6, 1.35, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-1.4, -2.6);
      ctx.lineTo(2.6, -0.8);
      ctx.moveTo(-1.4, -0.8);
      ctx.lineTo(2.6, -2.6);
      ctx.stroke();

      const localAx = (ax - s.x) * s.facing;
      const localAy = ay - s.y;
      const cosR = Math.cos(-s.angle);
      const sinR = Math.sin(-s.angle);
      const aimX = localAx * cosR - localAy * sinR;
      const aimY = localAx * sinR + localAy * cosR;
      const aimAng = isFlip ? -0.85 : Math.atan2(aimY, aimX);
      const wx = 3 + Math.cos(aimAng) * 12;
      const wy = -4.5 + Math.sin(aimAng) * 12;

      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(3, -4.5);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.strokeStyle = '#FF4B32';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(3 + Math.cos(aimAng) * 4.5, -4.5 + Math.sin(aimAng) * 4.5);
      ctx.lineTo(wx, wy);
      ctx.stroke();

      ctx.fillStyle = '#FF4B32';
      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(2.4, -11.5, 6.2, 6.8, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(23, 25, 28, 0.34)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(2.4, -18);
      ctx.lineTo(2.8, -5.2);
      ctx.moveTo(-3.6, -11.4);
      ctx.lineTo(8.5, -11.6);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#17191C';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0.2, -13.2);
      ctx.quadraticCurveTo(2.6, -14.8, 4.3, -11.6);
      ctx.quadraticCurveTo(1.8, -10.8, 0.2, -13.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8.0, -13.4);
      ctx.quadraticCurveTo(6.4, -14.6, 5.2, -11.5);
      ctx.quadraticCurveTo(7.1, -10.8, 8.0, -13.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }
  }

  // =========================================================================
  // Application Bootstrap
  // =========================================================================

  class PortfolioApp {
    constructor(env) {
      this.controllers = [
        new LiquidNavbarController(env),
        new SpatialWebSceneController(env),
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
