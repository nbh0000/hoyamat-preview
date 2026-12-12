/* 호야매트 화면 동작 */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* 헤더: 첫 화면을 벗어나면 크림색 바탕 */
  const hdr = $('#hdr');
  const sentinel = document.createElement('div');
  sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none';
  document.body.prepend(sentinel);
  new IntersectionObserver(([e]) => hdr.classList.toggle('is-solid', !e.isIntersecting)).observe(sentinel);

  /* 드로어 */
  const drawer = $('#drawer');
  const menuBtn = $('.hdr__menu');
  const setDrawer = (open) => {
    drawer.classList.toggle('is-open', open);
    drawer.inert = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) $('.drawer__close', drawer).focus(); else menuBtn.focus({ preventScroll: true });
  };
  menuBtn.addEventListener('click', () => setDrawer(true));
  drawer.addEventListener('click', (e) => { if (e.target.closest('[data-close], a')) setDrawer(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false); });
  matchMedia('(min-width: 900px)').addEventListener('change', (e) => { if (e.matches && drawer.classList.contains('is-open')) setDrawer(false); });

  /* 스크롤 등장 (한 번만) */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal, .reveal-img').forEach((el) => {
    if (el.dataset.d) el.style.transitionDelay = el.dataset.d * 90 + 'ms';
    io.observe(el);
  });

  /* 인증서 레일: 화살표와 진행 막대 */
  $$('[data-rail]').forEach((rail) => {
    const sec = rail.closest('section');
    const bar = $('.rail-bar span', sec);
    const prev = $('[data-rail-prev]', sec);
    const next = $('[data-rail-next]', sec);
    const step = () => (rail.firstElementChild?.getBoundingClientRect().width || 240) + 24;
    const sync = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const shown = rail.clientWidth / rail.scrollWidth;
      const p = max > 0 ? shown + (1 - shown) * (rail.scrollLeft / max) : 1;
      bar?.style.setProperty('--p', p.toFixed(3));
      if (prev) prev.disabled = rail.scrollLeft < 4;
      if (next) next.disabled = rail.scrollLeft > max - 4;
    };
    prev?.addEventListener('click', () => rail.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
    next?.addEventListener('click', () => rail.scrollBy({ left: step() * 2, behavior: 'smooth' }));
    rail.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();
  });

  /* 제품 색상 고르기 */
  const pvImg = $('#pvImg');
  const pvName = $('#pvName');
  $$('.swatch').forEach((btn) => btn.addEventListener('click', () => {
    if (btn.classList.contains('is-on')) return;
    $$('.swatch').forEach((b) => { b.classList.toggle('is-on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
    pvImg.classList.add('is-swap');
    const pre = new Image();
    pre.onload = pre.onerror = () => {
      pvImg.src = btn.dataset.img; pvImg.alt = btn.dataset.name; pvName.textContent = btn.dataset.name;
      pvImg.classList.remove('is-swap');
    };
    pre.src = btn.dataset.img;
  }));

  /* 문의 폼: 종류 탭 */
  const form = $('#inquiry');
  const labels = { estimate: '견적 문의 보내기', sample: '샘플 신청 보내기', branch: '지사 모집 문의 보내기' };
  const setType = (type) => {
    if (!labels[type]) return;
    form.elements.type.value = type;
    $$('.tabs button', form).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.type === type)));
    $$('[data-for]', form).forEach((f) => {
      const on = f.dataset.for.split(' ').includes(type);
      f.hidden = !on;
      $$('input, select, textarea', f).forEach((el) => { el.disabled = !on; });
    });
    const region = $('label[for="fRegion"]', form);
    region.textContent = region.dataset['label' + type[0].toUpperCase() + type.slice(1)] || region.textContent;
    $('[data-submit-label]', form).textContent = labels[type];
  };
  $$('.tabs button', form).forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
  /* 메뉴의 샘플 신청·지사 모집은 같은 폼을 해당 탭으로 연다 */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-form-type]');
    if (a) setType(a.dataset.formType);
  });
  setType('estimate');

  /* 문의 보내기 */
  const status = $('.form__status', form);
  const showErrors = (errs = {}) => {
    $$('[data-err]', form).forEach((p) => { p.textContent = errs[p.dataset.err] || ''; });
    $$('.input', form).forEach((el) => el.toggleAttribute('aria-invalid', false));
    Object.keys(errs).forEach((k) => form.elements[k]?.setAttribute?.('aria-invalid', 'true'));
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button[type="submit"]', form);
    showErrors();
    status.className = 'form__status'; status.textContent = '';
    btn.disabled = true;
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (data.ok) {
        const type = form.elements.type.value;
        form.reset(); setType(type);
        status.textContent = data.message;
      } else {
        showErrors(data.errors);
        status.classList.add('is-error'); status.textContent = data.message;
        const first = Object.keys(data.errors || {})[0];
        if (first) form.elements[first]?.focus?.();
      }
    } catch {
      status.classList.add('is-error');
      status.textContent = '전송하지 못했습니다. 연결 상태를 확인한 뒤 다시 보내 주세요.';
    }
    btn.disabled = false;
  });

  /* 예상 견적: 면적(평) → 필요한 매트 장수 */
  /* 모바일에서 긴 브랜드 이야기를 접었다 편다 */
  const more = $('#storyMore'), body = $('#storyBody');
  if (more && body) {
    body.classList.add('is-clamped');
    more.addEventListener('click', () => {
      const open = body.classList.toggle('is-clamped') === false;
      more.setAttribute('aria-expanded', String(open));
      $('span', more).textContent = open ? '접기' : '이야기 이어 읽기';
    });
  }

  const calc = $('#calc');
  if (calc) {
    const area = $('#calcArea'), range = $('#calcRange'), qty = $('#calcQty'), m2El = $('#calcAreaM2'), price = $('#calcPrice');
    const mat = (parseFloat(calc.dataset.mat) || 1.2) ** 2;
    const loss = (parseFloat(calc.dataset.loss) || 0) / 100;
    const prices = JSON.parse(calc.dataset.prices || '[]');
    const install = +calc.dataset.install || 0;
    const won = (n) => n.toLocaleString('ko-KR') + '원';
    const picked = () => $('input[name="calcThick"]:checked', calc);
    const run = () => {
      const py = Math.min(Math.max(parseFloat(area.value) || 0, 0), 200);
      const m2 = py * 3.3058;
      const n = py > 0 ? Math.ceil(m2 * (1 + loss) / mat) : 0;
      qty.textContent = n;
      m2El.textContent = py > 0 ? `약 ${m2.toFixed(1)}㎡` : '';
      const unit = prices[+(picked()?.value || 0)] || 0;
      const total = n * unit + Math.round(py * install);
      price.hidden = !(unit > 0 && n > 0);
      if (!price.hidden) price.textContent = `예상 금액 약 ${won(total)}`;
      return { py, n };
    };
    area.addEventListener('input', () => { range.value = area.value; run(); });
    range.addEventListener('input', () => { area.value = range.value; run(); });
    /* 평수 바로 고르기 */
    const quick = $$('[data-area]', calc);
    const mark = () => quick.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.area === +area.value)));
    quick.forEach((b) => b.addEventListener('click', () => { area.value = range.value = b.dataset.area; run(); mark(); }));
    area.addEventListener('input', mark); range.addEventListener('input', mark); mark();
    calc.addEventListener('change', run);
    calc.addEventListener('submit', (e) => e.preventDefault());
    $('#calcSend').addEventListener('click', () => {
      const { py, n } = run();
      setType('estimate');
      form.elements.area.value = `${py}평 (예상 ${n}장)`;
      const t = picked()?.dataset.label;
      if (t && form.elements.thickness) form.elements.thickness.value = t;
      $('#contact').scrollIntoView();
      form.elements.name.focus({ preventScroll: true });
    });
    run();
  }

  /* 하단 고정 바: 문의 구간과 겹치거나 입력 중이면 숨김 */
  const dock = $('#dock');
  if (dock) {
    let covered = false, typing = false;
    const apply = () => { const hide = covered || typing; dock.classList.toggle('is-hidden', hide); dock.inert = hide; };
    new IntersectionObserver(([e]) => { covered = e.isIntersecting; apply(); }, { rootMargin: '0px 0px -80px 0px' }).observe($('.closing'));
    document.addEventListener('focusin', (e) => { typing = !!e.target.closest('input, textarea, select'); apply(); });
    document.addEventListener('focusout', () => { typing = false; apply(); });
  }
})();
