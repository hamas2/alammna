(function () {
      // 1. Scroll Reveal Animations
      const reveals = document.querySelectorAll('.reveal');
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, idx) => {
          if (entry.isIntersecting) {
            entry.target.style.transitionDelay = (idx % 4) * 70 + 'ms';
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      reveals.forEach(el => observer.observe(el));

      // 2. Frameless Slider + Touch Swipe + Fullscreen Lightbox
      const imgs = [document.getElementById('screen0'), document.getElementById('screen1')];
      const dots = document.querySelectorAll('.slider-dot');
      const sliderCard = document.getElementById('sliderCard');
      const slidePrev = document.getElementById('slidePrev');
      const slideNext = document.getElementById('slideNext');
      const lightbox = document.getElementById('lightbox');
      const lbImg = document.getElementById('lbImg');
      const lbClose = document.getElementById('lbClose');
      let currentSlide = 0;

      function showSlide(index) {
        currentSlide = (index + imgs.length) % imgs.length;
        imgs.forEach((img, i) => img.classList.toggle('active', i === currentSlide));
        dots.forEach((dot, i) => dot.classList.toggle('active', i === currentSlide));
      }

      dots.forEach(dot => {
        dot.addEventListener('click', () => showSlide(Number(dot.dataset.slide)));
      });

      slidePrev.addEventListener('click', (e) => {
        e.stopPropagation();
        showSlide(currentSlide - 1);
      });

      slideNext.addEventListener('click', (e) => {
        e.stopPropagation();
        showSlide(currentSlide + 1);
      });

      let touchStartX = 0;
      sliderCard.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });

      sliderCard.addEventListener('touchend', (e) => {
        const diff = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(diff) > 40) {
          showSlide(diff > 0 ? currentSlide - 1 : currentSlide + 1);
        }
      }, { passive: true });

      function openLightbox() {
        const activeImg = imgs[currentSlide];
        lbImg.src = activeImg.src;
        lbImg.alt = activeImg.alt;
        lightbox.classList.add('open');
        lightbox.setAttribute('aria-hidden', 'false');
      }

      function closeLightbox() {
        lightbox.classList.remove('open');
        lightbox.setAttribute('aria-hidden', 'true');
      }

      sliderCard.addEventListener('click', openLightbox);
      document.getElementById('slideExpand').addEventListener('click', (e) => {
        e.stopPropagation();
        openLightbox();
      });

      lbClose.addEventListener('click', closeLightbox);
      lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && lightbox.classList.contains('open')) closeLightbox();
      });

      setInterval(() => {
        if (!lightbox.classList.contains('open')) showSlide(currentSlide + 1);
      }, 4500);

      // 4. Bilingual AR / EN Switcher
      const i18n = {
        ar: {
          brandName: 'عالمنا بلس',
          navAbout: 'عن التطبيق',
          navFeatures: 'المميزات',
          navBlog: 'مدونة عالمنا',
          navCompany: 'شركتنا',
          navPartners: 'شركاء النجاح',
          navInstalls: 'تحميل',
          heroBadge: 'الإصدار الجديد v3.5.7 — تحميل مباشر',
          heroTitle: 'تطبيق <span class="accent">عالمنا بلس</span><br />لتجربة مشاهدة متكاملة',
          heroDesc: 'مشغّل وسائط وقوائم ذكي يجمع بين السلاسة والأناقة، مصمم خصيصاً ليعمل بكفاءة عالية على هواتف أندرويد وشاشات Android TV مع دعم كامل للريموت والتحميل والمفضلة.',
          playSmall: 'تحميل مباشر — v3.5.7',
          playStrong: 'تحميل التطبيق الآن',
          playDownloading: 'جاري بدء التحميل...',
          tgBtn: 'قناة التليكرام الرسمية',
          actCodeLabel: 'كود تفعيل التطبيق',
          actCodeHint: 'أدخل هذا الكود داخل التطبيق لتفعيله والدخول مباشرة',
          tvCodeLabel: 'كود DOWLOUNDER الشاشات',
          tvCodeHint: 'افتح تطبيق Downloader على التلفاز وأدخل الكود للتحميل المباشر',
          tvCodeCopy: 'نسخ الكود',
          tvCodeCopied: 'تم النسخ ✓',
          stat1: 'دعم اللمس والريموت',
          stat2: 'تشغيل سلس ومستقر',
          stat3: 'أحدث إصدار رسمي',
          tabPlaylists: 'قوائم التشغيل',
          tabLive: 'واجهة البث المباشر',
          featTag: 'إمكانيات متقدمة',
          featTitle: 'تجربة مشاهدة مصممة بإتقان على كل شاشة',
          featSub: 'أداء فائق الاستقرار، واجهة داكنة مريحة للعين، وتحكم ذكي يمنحك وصولاً فورياً لمحتواك المفضل.',
          f1t: 'الهواتف وشاشات Android TV',
          f1d: 'تصميم متجاوب يدعم اللمس وأجهزة التلفاز الذكية مع تحكم سلس وكامل عبر الريموت كنترول.',
          f2t: 'إدارة ذكية للقوائم والباقات',
          f2d: 'رتّب قوائمك وأعد تسميتها بحرية مع حفظ المفضلة ومتابعة سجل المشاهدة من حيث توقفت.',
          f3t: 'محرك تشغيل فائق الدقة',
          f3d: 'مدعوم بتقنيات Media3 لبث مستقر وتشغيل سريع لمختلف الصيغ بأعلى جودة ممكنة.',
          f4t: 'التحميل والمشاهدة أوفلاين',
          f4d: 'حمّل الأفلام والحلقات في الخلفية وشاهدها في أي وقت عبر قسم التحميلات بدون إنترنت.',
          blogTitle: 'مدونة عالمنا',
          blogDesc: 'شروحات التطبيق، أخبار التحديثات، وأدلة التشغيل الرسمية على موقع المدونة.',
          blogBtn: 'زيارة المدونة',
          compTag: 'المطوّر الرسمي',
          compTitle: 'شركتنا',
          compDesc: 'نبتكر حلولاً برمجية وتطبيقات وسائط عصرية تجمع بين الأداء الفائق والتصميم الأنيق على مختلف الأجهزة.',
          partTag: 'منصات وتقنيات موثوقة',
          partTitle: 'شركاء النجاح',
          partSub: 'اضغط على أي شريك للتواصل والانضمام إلى قناتنا الرسمية على تليكرام.',
          footerCopy: '© 2026 عالمنا بلس (Alammna Plus) — جميع الحقوق محفوظة',
          footerDownload: 'تحميل التطبيق',
          footerTg: 'تيليكرام'
        },
        en: {
          brandName: 'Alammna Plus',
          navAbout: 'About',
          navFeatures: 'Features',
          navBlog: 'Alammna Blog',
          navCompany: 'Our Company',
          navPartners: 'Partners',
          navInstalls: 'Installs',
          heroBadge: 'New Release v3.5.7 — Direct Download',
          heroTitle: '<span class="accent">Alammna Plus</span><br />Smart Media Experience',
          heroDesc: 'A sleek, high-performance media and playlist player built for Android phones and Android TVs, featuring remote control navigation, offline downloads, and favorites.',
          playSmall: 'Direct Download — v3.5.7',
          playStrong: 'Download App Now',
          playDownloading: 'Starting download...',
          tgBtn: 'Official Telegram',
          actCodeLabel: 'App Activation Code',
          actCodeHint: 'Enter this code inside the app to activate & start watching',
          tvCodeLabel: 'TV Downloader Code',
          tvCodeHint: 'Open Downloader app on Android TV & enter code for direct download',
          tvCodeCopy: 'Copy Code',
          tvCodeCopied: 'Copied ✓',
          stat1: 'Touch & TV Remote',
          stat2: 'Ultra Smooth Playback',
          stat3: 'Latest Official Release',
          tabPlaylists: 'Playlists Screen',
          tabLive: 'Live TV Player',
          featTag: 'Core Capabilities',
          featTitle: 'Crafted for Speed & Clarity on Every Screen',
          featSub: 'Rock-solid playback, an eye-friendly dark interface, and smart controls with zero clutter.',
          f1t: 'Phones & Android TV',
          f1d: 'Responsive layout built for smartphones and Smart TVs with complete D-pad remote control.',
          f2t: 'Smart Playlist Control',
          f2d: 'Reorder and rename playlists freely while keeping favorites and watch history in sync.',
          f3t: 'Next-Gen Media3 Engine',
          f3d: 'Fast, ultra-stable streaming and playback across all video formats in crisp HD/4K.',
          f4t: 'Offline Downloads',
          f4d: 'Download movies and episodes in the background and watch anytime from Downloads.',
          blogTitle: 'Alammna Blog',
          blogDesc: 'App tutorials, release updates, and official setup guides on our blog.',
          blogBtn: 'Visit Blog',
          compTag: 'Official Developer',
          compTitle: 'Our Company',
          compDesc: 'Crafting modern software and high-performance media applications built for speed and elegance across every screen.',
          partTag: 'Trusted Platforms & Tech',
          partTitle: 'Success Partners',
          partSub: 'Tap any partner badge to join our official Telegram channel.',
          footerCopy: '© 2026 Alammna Plus — All Rights Reserved',
          footerDownload: 'Download App',
          footerTg: 'Telegram'
        }
      };

      let currentLang = localStorage.getItem('alammna_lang') || 'ar';
      const langToggle = document.getElementById('langToggle');
      const langLabel = document.getElementById('langLabel');

      function applyLang(lang) {
        currentLang = lang;
        localStorage.setItem('alammna_lang', lang);
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        langLabel.textContent = lang === 'ar' ? 'EN' : 'عربي';

        const dict = i18n[lang];
        document.querySelectorAll('[data-i18n]').forEach(el => {
          const key = el.dataset.i18n;
          if (dict[key]) el.textContent = dict[key];
        });
        document.querySelectorAll('[data-i18n-html]').forEach(el => {
          const key = el.dataset.i18nHtml;
          if (dict[key]) el.innerHTML = dict[key];
        });
      }

      langToggle.addEventListener('click', () => {
        applyLang(currentLang === 'ar' ? 'en' : 'ar');
      });

      if (currentLang === 'en') applyLang('en');

      // 5. Direct Download Button Feedback (keeps native same-origin attachment download)
      const directDownloadBtn = document.getElementById('directDownloadBtn');
      if (directDownloadBtn) {
        const strongEl = directDownloadBtn.querySelector('strong');
        let resetTimer = null;
        directDownloadBtn.addEventListener('click', () => {
          if (!strongEl) return;
          const dict = i18n[currentLang];
          directDownloadBtn.classList.add('is-downloading');
          strongEl.textContent = dict.playDownloading;
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            directDownloadBtn.classList.remove('is-downloading');
            strongEl.textContent = i18n[currentLang].playStrong;
          }, 3000);
        });
      }

      // 6. Copy Code Buttons (Activation Code 2027 & TV Downloader Code 6770003)
      document.querySelectorAll('.tv-code-copy').forEach((btn) => {
        const copyLabel = btn.querySelector('span');
        let copyTimer = null;
        btn.addEventListener('click', async () => {
          const code = btn.dataset.code || '';
          if (!code) return;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(code);
            } else {
              const ta = document.createElement('textarea');
              ta.value = code;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
            }
          } catch (_) {}
          btn.classList.add('copied');
          if (copyLabel) copyLabel.textContent = i18n[currentLang].tvCodeCopied;
          clearTimeout(copyTimer);
          copyTimer = setTimeout(() => {
            btn.classList.remove('copied');
            if (copyLabel) copyLabel.textContent = i18n[currentLang].tvCodeCopy;
          }, 2200);
        });
      });

      // 7. Live Real-Time Firebase Installs Counter in Header
      const liveCounter = document.getElementById('liveInstallCounter');
      const liveNumEl = document.getElementById('liveInstallNum');
      if (liveCounter && liveNumEl) {
        const fmt = new Intl.NumberFormat('en-US');
        let displayedCount = null;
        let animFrame = null;
        let bumpTimer = null;

        function animateCount(from, to, duration) {
          if (animFrame) cancelAnimationFrame(animFrame);
          const start = performance.now();
          const diff = to - from;
          function step(now) {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            const val = Math.round(from + diff * eased);
            liveNumEl.textContent = fmt.format(val);
            if (t < 1) {
              animFrame = requestAnimationFrame(step);
            } else {
              displayedCount = to;
              liveNumEl.textContent = fmt.format(to);
            }
          }
          animFrame = requestAnimationFrame(step);
        }

        function showDelta(delta) {
          const badge = document.createElement('span');
          badge.className = 'live-counter-delta';
          badge.textContent = '+' + fmt.format(delta);
          liveCounter.appendChild(badge);
          liveCounter.classList.add('is-bump');
          clearTimeout(bumpTimer);
          bumpTimer = setTimeout(() => liveCounter.classList.remove('is-bump'), 900);
          setTimeout(() => badge.remove(), 1550);
        }

        async function refreshInstallCount() {
          if (document.visibilityState === 'hidden') return;
          try {
            const res = await fetch('/stats?t=' + Date.now(), { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            if (!data || !data.ok || typeof data.total !== 'number') return;
            const nextTotal = Math.floor(data.total);
            liveCounter.classList.remove('is-loading');

            if (displayedCount === null) {
              const startFrom = Math.max(0, nextTotal - Math.min(28, nextTotal));
              displayedCount = nextTotal;
              animateCount(startFrom, nextTotal, 750);
            } else if (nextTotal > displayedCount) {
              const delta = nextTotal - displayedCount;
              const prev = displayedCount;
              displayedCount = nextTotal;
              animateCount(prev, nextTotal, Math.min(1400, 450 + delta * 140));
              showDelta(delta);
            } else if (nextTotal < displayedCount) {
              displayedCount = nextTotal;
              liveNumEl.textContent = fmt.format(nextTotal);
            }
          } catch (_) {}
        }

        refreshInstallCount();
        setInterval(refreshInstallCount, 5000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') refreshInstallCount();
        });
      }
    })();
