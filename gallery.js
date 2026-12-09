(() => {
  const photos = window.galleryPhotos || [];
  const byId = (id) => document.getElementById(id);
  const stage = byId('stage');
  const track = byId('track');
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
  const wrap = (position) => (position + photos.length) % photos.length;
  const transformAt = (offset) => 'translateX(calc(-100% + ' + offset + 'px))';
  let index = 0;
  let drag;
  let motion;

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

  const frames = Array.from({ length: 3 }, () => {
    const image = new Image();
    image.className = 'photo';
    image.draggable = false;
    image.alt = '';
    image.addEventListener('load', () => {
      if (image === frames[1]) message.hidden = true;
    });
    image.addEventListener('error', () => {
      image.style.visibility = 'hidden';
      if (image === frames[1]) showError();
    });
    return image;
  });
  track.append(...frames);

  function showError() {
    message.textContent = 'Этот кадр не загрузился. Перейдите к следующему фото.';
    message.hidden = false;
  }

  function render(position) {
    thumbnails[index].removeAttribute('aria-current');
    index = wrap(position);
    message.hidden = true;
    for (const slot of [1, 0, 2]) {
      const photo = frames[slot];
      const item = photos[wrap(index + slot - 1)];
      const active = slot === 1;
      photo.setAttribute('aria-hidden', String(!active));
      photo.alt = active ? item.caption || 'Кадр ' + (index + 1) : '';
      photo.id = active ? 'photo' : '';
      photo.fetchPriority = active ? 'high' : 'low';
      const url = source(item);
      if (photo.getAttribute('src') !== url) {
        photo.style.removeProperty('visibility');
        photo.src = url;
      }
      if (active && photo.style.visibility === 'hidden') showError();
    }

    byId('current').textContent = index + 1;
    const active = thumbnails[index];
    active.setAttribute('aria-current', 'true');
    const stripBox = strip.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    if (activeBox.left < stripBox.left || activeBox.right > stripBox.right) {
      strip.scrollLeft += activeBox.left - stripBox.left - (stripBox.width - activeBox.width) / 2;
    }
  }

  function settle() {
    if (!motion) return;
    const { direction, animation } = motion;
    motion = null;
    if (direction > 0) {
      frames.push(frames.shift());
      track.append(frames[2]);
    } else if (direction < 0) {
      frames.unshift(frames.pop());
      track.prepend(frames[0]);
    }
    track.style.removeProperty('--drag-x');
    animation?.cancel();
    if (direction) render(index + direction);
  }

  function slide(direction, offset = 0) {
    settle();
    clearDrag();
    const target = direction * -stage.clientWidth;
    if (reducedMotion.matches || Math.abs(target - offset) < 1) {
      motion = { direction };
      settle();
      return;
    }
    const duration = Math.min(290, 130 + Math.abs(target - offset) * 0.23);
    const animation = track.animate(
      [{ transform: transformAt(offset) }, { transform: transformAt(target) }],
      { duration, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'forwards' }
    );
    motion = { direction, animation };
    animation.onfinish = () => {
      if (motion?.animation === animation) settle();
    };
  }

  function show(position) {
    settle();
    clearDrag();
    track.style.removeProperty('--drag-x');
    render(position);
  }

  function step(direction) {
    if (photos.length > 1) slide(direction, drag?.offset);
  }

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

  function clearDrag() {
    drag = null;
    stage.classList.remove('dragging');
  }

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) {
      if (drag) slide(0, drag.offset);
      return;
    }
    if (event.button !== 0 || photos.length < 2) return;
    settle();
    drag = { x: event.clientX, y: event.clientY, time: event.timeStamp, id: event.pointerId, offset: 0, horizontal: false };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.horizontal) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 0.65) return;
      drag.horizontal = true;
      stage.classList.add('dragging');
    }
    const width = stage.clientWidth;
    drag.offset = Math.max(-width, Math.min(width, dx));
    track.style.setProperty('--drag-x', drag.offset + 'px');
  });

  for (const type of ['pointercancel', 'lostpointercapture']) {
    stage.addEventListener(type, (event) => {
      if (drag?.id === event.pointerId) slide(0, drag.offset);
    });
  }

  stage.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    const offset = drag.offset;
    const distance = Math.abs(offset);
    const threshold = Math.min(84, stage.clientWidth * 0.18);
    const quickFlick = distance >= 22 && distance / Math.max(1, event.timeStamp - drag.time) >= 0.45;
    const direction = distance >= threshold || quickFlick ? -Math.sign(offset) : 0;
    slide(direction, offset);
  });

  show(index);
})();
