(() => {
  const photos = window.galleryPhotos || [];
  const byId = (id) => document.getElementById(id);
  const photo = byId('photo');
  const stage = byId('stage');
  const message = byId('message');
  const strip = byId('strip');
  const grid = byId('grid');
  const dialog = byId('dialog');
  const openGrid = byId('open-grid');
  const prev = byId('prev');
  const next = byId('next');
  const mobile = matchMedia('(max-width: 700px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const source = (item) => './images/' + item.id + (mobile.matches ? '-mobile' : '') + '.webp';
  let index = 0;
  let drag;
  let entrance;
  let slideDirection = 0;

  if (!photos.length) {
    message.textContent = 'Фотографии пока недоступны.';
    message.hidden = false;
    return;
  }

  const createThumb = (item, position, inGrid = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'thumb';
    button.setAttribute('aria-label', 'Кадр ' + (position + 1) + (item.caption ? '. ' + item.caption : ''));
    const img = document.createElement('img');
    img.src = './images/' + item.id + '-thumb.webp';
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    button.append(img);
    button.addEventListener('click', () => {
      if (inGrid) dialog.close();
      show(position);
    });
    return button;
  };

  const thumbnails = photos.map((item, position) => createThumb(item, position));
  strip.append(...thumbnails);
  byId('total').textContent = photos.length;
  byId('count').textContent = photos.length;
  openGrid.disabled = false;
  prev.disabled = next.disabled = photos.length === 1;

  function show(position, direction = 0) {
    endDrag();
    entrance?.cancel();
    slideDirection = direction;
    thumbnails[index].removeAttribute('aria-current');
    index = (position + photos.length) % photos.length;
    const item = photos[index];
    photo.alt = item.caption || 'Кадр ' + (index + 1);
    if (photo.getAttribute('src') !== source(item)) photo.src = source(item);
    photo.hidden = false;
    message.hidden = true;
    byId('current').textContent = index + 1;
    const active = thumbnails[index];
    active.setAttribute('aria-current', 'true');
    const stripBox = strip.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    if (activeBox.left < stripBox.left || activeBox.right > stripBox.right) {
      strip.scrollLeft += activeBox.left - stripBox.left - (stripBox.width - activeBox.width) / 2;
    }
  }

  function step(direction) {
    if (photos.length > 1) show(index + direction, direction);
  }

  photo.addEventListener('load', () => {
    if (slideDirection && !drag && !reducedMotion.matches) {
      entrance = photo.animate(
        [{ transform: 'translateX(' + slideDirection * 34 + 'px)', opacity: 0.55 },
          { transform: 'none', opacity: 1 }],
        { duration: 210, easing: 'ease-out' }
      );
    }
    slideDirection = 0;
    if (photos.length < 2) return;
    const upcoming = new Image();
    upcoming.src = source(photos[(index + 1) % photos.length]);
    if (photos.length > 2) {
      const previous = new Image();
      previous.src = source(photos[(index + photos.length - 1) % photos.length]);
    }
  });
  photo.addEventListener('error', () => {
    photo.hidden = true;
    message.textContent = 'Этот кадр не загрузился. Перейдите к следующему фото.';
    message.hidden = false;
  });
  mobile.addEventListener('change', () => show(index));
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  openGrid.addEventListener('click', () => {
    if (!grid.children.length) {
      grid.append(...photos.map((item, position) => createThumb(item, position, true)));
    }
    Array.from(grid.children).forEach((thumb, position) => {
      if (position === index) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    });
    dialog.showModal();
  });

  document.addEventListener('keydown', (event) => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  function endDrag() {
    if (!drag) return;
    drag = null;
    stage.classList.remove('dragging');
    stage.style.removeProperty('--drag-x');
  }

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || photos.length < 2) return;
    entrance?.cancel();
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId, axis: null };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.axis && Math.hypot(dx, dy) >= 8) {
      drag.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'horizontal' : 'vertical';
      if (drag.axis === 'horizontal') stage.classList.add('dragging');
    }
    if (drag.axis === 'horizontal') stage.style.setProperty('--drag-x', dx * 0.8 + 'px');
  });

  for (const type of ['pointercancel', 'lostpointercapture']) {
    stage.addEventListener(type, (event) => {
      if (drag?.id === event.pointerId) endDrag();
    });
  }

  stage.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const threshold = Math.min(80, stage.clientWidth * 0.11);
    const changed = drag.axis === 'horizontal' && Math.abs(dx) >= threshold;
    if (changed) step(dx > 0 ? -1 : 1);
    else endDrag();
  });

  show(index);
})();
