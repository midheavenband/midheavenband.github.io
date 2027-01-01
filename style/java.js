/* Midheaven — page interactions. Each feature initializes only on pages
   containing its markup, so the same script also works on archived pages. */
document.addEventListener("DOMContentLoaded", () => {
  "use strict";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");

  /* NAVIGATION --------------------------------------------------------- */
  const dropdowns = [...document.querySelectorAll(".nav-dropdown")].map(element => ({
    element,
    toggle: element.querySelector(".nav-basket"),
    menu: element.querySelector(".nav-dropdown-menu"),
    mode: null,
    closeTimer: null
  })).filter(item => item.toggle && item.menu);

  function closeDropdown(item) {
    clearTimeout(item.closeTimer);
    item.mode = null;
    item.element.classList.remove("is-open");
    item.toggle.setAttribute("aria-expanded", "false");
  }

  function openDropdown(item, mode) {
    dropdowns.forEach(other => { if (other !== item) closeDropdown(other); });
    clearTimeout(item.closeTimer);
    item.mode = mode;
    item.element.classList.add("is-open");
    item.toggle.setAttribute("aria-expanded", "true");
  }

  dropdowns.forEach(item => {
    const { element, toggle, menu } = item;
    toggle.addEventListener("click", event => {
      event.stopPropagation();
      // A mouse click pins a menu that was already opened by hover.
      if (item.mode === "hover") openDropdown(item, "pinned");
      else if (item.mode) closeDropdown(item);
      else openDropdown(item, "pinned");
    });
    element.addEventListener("pointerenter", event => {
      clearTimeout(item.closeTimer);
      if (canHover.matches && event.pointerType === "mouse" && !item.mode) {
        openDropdown(item, "hover");
      }
    });
    element.addEventListener("pointerleave", () => {
      if (item.mode === "hover" && !element.contains(document.activeElement)) {
        // Let the pointer cross the small gap below the floating header.
        item.closeTimer = setTimeout(() => {
          if (item.mode === "hover" && !element.contains(document.activeElement)) closeDropdown(item);
        }, 180);
      }
    });
    element.addEventListener("focusout", event => {
      if (!element.contains(event.relatedTarget)) closeDropdown(item);
    });
    element.addEventListener("keydown", event => {
      if (event.key === "Escape" && item.mode) {
        event.preventDefault();
        closeDropdown(item);
        toggle.focus();
      } else if (event.key === "ArrowDown" && document.activeElement === toggle) {
        event.preventDefault();
        openDropdown(item, "pinned");
        menu.querySelector("a")?.focus();
      }
    });
    menu.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => closeDropdown(item));
    });
  });
  document.addEventListener("click", event => {
    dropdowns.forEach(item => {
      if (!item.element.contains(event.target)) closeDropdown(item);
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") dropdowns.forEach(closeDropdown);
  });

  /* BLOG CARD ALIGNMENT ------------------------------------------------ */
  // Flex cards already share their height. Match the author rows too, based
  // on the tallest byline at the current width, with no text truncation.
  if (typeof ResizeObserver === "function") {
    document.querySelectorAll(".blog-grid").forEach(grid => {
      const bylines = [...grid.querySelectorAll(".blog-author .author-info, .blog-author .author-avatar")];
      if (!bylines.length) return;
      let previousHeight = 0;
      const syncAuthorHeight = () => {
        const height = Math.ceil(Math.max(...bylines.map(byline => byline.getBoundingClientRect().height)));
        if (height > 0 && height !== previousHeight) {
          grid.style.setProperty("--blog-author-content-height", height + "px");
          previousHeight = height;
        }
      };
      const observer = new ResizeObserver(syncAuthorHeight);
      bylines.forEach(byline => observer.observe(byline));
      syncAuthorHeight();
    });
  }

  /* BOOKING ACCORDIONS ------------------------------------------------- */
  document.querySelectorAll(".booking-accordion").forEach(accordion => {
    const items = [...accordion.querySelectorAll(".booking-accordion-item")];
    items.forEach(item => {
      // Use native details/summary keyboard and click behavior. CSS provides
      // optional animation on browsers with details-content support.
      item.addEventListener("toggle", () => {
        if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
      });
    });
  });

  /* LOADING SCREEN ----------------------------------------------------- */
  const loadingScreen = document.getElementById("loading-screen");
  const typing = document.getElementById("loading-typing");
  if (loadingScreen && typing) {
    let shown = false;
    try {
      shown = sessionStorage.getItem("loadingShown") === "true";
      sessionStorage.setItem("loadingShown", "true");
    } catch {
      // Private browsing or a locally opened file may disable storage.
    }
    if (shown || reducedMotion.matches || location.hash) {
      loadingScreen.remove();
    } else {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const message = "Written for one, meant for everyone.";
      let index = 0;
      function finish() {
        loadingScreen.classList.add("is-hidden");
        document.body.style.overflow = previousOverflow;
        setTimeout(() => loadingScreen.remove(), 750);
      }
      function type() {
        if (reducedMotion.matches) { finish(); return; }
        index++;
        typing.textContent = message.slice(0, index);
        if (index < message.length) setTimeout(type, 65);
        else setTimeout(finish, 1000);
      }
      setTimeout(type, 350);
    }
  }

  /* CLICK-TO-LOAD VIDEO PLAYERS ----------------------------------------- */
  document.querySelectorAll(".video-uploads .blog-image[data-video-id]").forEach(container => {
    const id = container.dataset.videoId;
    const title = container.dataset.videoTitle || "YouTube video";
    if (!id || !/^[\w-]{11}$/.test(id)) return;
    const image = document.createElement("img");
    image.className = "video-thumbnail";
    image.alt = `Preview image for ${title}`;
    image.setAttribute("aria-hidden", "true");
    image.loading = "lazy";
    image.decoding = "async";
    image.width = 1280;
    image.height = 720;
    image.draggable = false;
    image.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    let fallbackUsed = false;
    image.addEventListener("error", () => {
      if (!fallbackUsed) {
        fallbackUsed = true;
        image.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      } else {
        image.remove(); // Play remains available even without a thumbnail.
      }
    });
    const button = document.createElement("button");
    button.className = "video-play-button";
    button.type = "button";
    button.setAttribute("aria-label", `Play ${title}`);
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>';
    container.append(image, button);
    button.addEventListener("click", () => {
      const iframe = document.createElement("iframe");
      iframe.className = "video-embed";
      iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      container.replaceChildren(iframe);
      iframe.focus();
    });
  });

  /* MODALS -------------------------------------------------------------
     One implementation for listening panels and terms dialogs. Manage
     focus, background interaction and scroll without page-specific errors. */
  function initModal(trigger, overlay, dialog, closeButtons, openClass) {
    if (!trigger || !overlay || !dialog || !closeButtons.length) return;
    let previousFocus = null;
    let previousOverflow = "";
    let inertElements = [];
    let opened = false;
    const focusableSelector = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

    function focusable() {
      return [...dialog.querySelectorAll(focusableSelector)].filter(element =>
        element.getClientRects().length && getComputedStyle(element).visibility !== "hidden"
      );
    }
    function lockBackground() {
      // An overlay can be nested inside a hero. Inert only its siblings
      // and the siblings of its ancestors, never the dialog itself.
      let child = overlay;
      while (child.parentElement) {
        const parent = child.parentElement;
        [...parent.children].forEach(sibling => {
          if (sibling !== child && !sibling.inert) {
            sibling.inert = true;
            inertElements.push(sibling);
          }
        });
        if (parent === document.body) break;
        child = parent;
      }
    }
    function open() {
      if (opened) return;
      opened = true;
      dropdowns.forEach(closeDropdown);
      previousFocus = document.activeElement && document.activeElement !== document.body ? document.activeElement : trigger;
      previousOverflow = document.body.style.overflow;
      overlay.classList.add(openClass);
      overlay.setAttribute("aria-hidden", "false");
      trigger.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
      closeButtons[0].focus();
      lockBackground();
    }
    function close() {
      if (!opened) return;
      opened = false;
      overlay.classList.remove(openClass);
      trigger.setAttribute("aria-expanded", "false");
      document.body.style.overflow = previousOverflow;
      inertElements.forEach(element => { element.inert = false; });
      inertElements = [];
      if (previousFocus?.isConnected) previousFocus.focus();
      overlay.setAttribute("aria-hidden", "true");
    }
    trigger.addEventListener("click", open);
    closeButtons.forEach(button => button.addEventListener("click", close));
    overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
    document.addEventListener("keydown", event => {
      if (!opened) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Tab") {
        const elements = focusable();
        if (!elements.length) { event.preventDefault(); dialog.focus(); return; }
        const first = elements[0], last = elements[elements.length - 1];
        const focus = document.activeElement;
        if (event.shiftKey && (focus === first || !dialog.contains(focus))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (focus === last || !dialog.contains(focus))) {
          event.preventDefault(); first.focus();
        }
      }
    });
  }
  initModal(
    document.getElementById("open-streaming"),
    document.getElementById("streaming-overlay"),
    document.getElementById("streaming-panel"),
    [document.getElementById("close-streaming")].filter(Boolean),
    "is-open"
  );
  initModal(
    document.getElementById("terms-trigger"),
    document.getElementById("terms-overlay"),
    document.querySelector(".terms-modal"),
    [document.getElementById("terms-close"), document.getElementById("terms-done")].filter(Boolean),
    "active"
  );

  /* PHOTO GALLERY ------------------------------------------------------ */
  const featured = document.getElementById("gallery-featured-image");
  const thumbnails = document.getElementById("gallery-thumbnails");
  if (featured && thumbnails) {
    const photos = [
      { src: "images/cover/Little_Thomas_Official_Cover.webp", alt: "Little Thomas single artwork by Midheaven, with blue lettering and a small circular black-and-white photograph" },
      ...["English", "Turkish", "Hindi", "Korean", "Japanese", "Slovak", "Chinese", "Pashto", "Swahili", "Burmese", "Persian", "Hebrew", "Ukrainian", "Arabic", "Spanish", "French", "German", "Czech", "Vietnamese"].map((language, i) => ({
        src: `images/gallery/gallery-${String(i + 1).padStart(2, "0")}.webp`,
        alt: `Little Thomas typography artwork: Written for one, meant for everyone — ${language} edition`
      }))
    ];
    let currentIndex = 0;
    let targetIndex = 0;
    let requestId = 0;
    const buttons = [];
    function tilt(image, amount) {
      image.addEventListener("pointermove", event => {
        if (reducedMotion.matches || !canHover.matches || event.pointerType !== "mouse") return;
        const rect = image.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
        const y = (rect.height / 2 - (event.clientY - rect.top)) / (rect.height / 2);
        image.style.transform = `perspective(1200px) rotateX(${y * amount}deg) rotateY(${x * amount}deg) scale(1.015)`;
      });
      image.addEventListener("pointerleave", () => { image.style.transform = ""; });
    }
    tilt(featured, 4);
    function activate(index, scroll = true) {
      buttons.forEach((button, i) => {
        button.classList.toggle("is-active", i === index);
        if (i === index) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      });
      if (scroll) {
        const button = buttons[index];
        // Scroll the thumbnail strip, not the entire document.
        const stripRect = thumbnails.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const delta = buttonRect.left < stripRect.left ? buttonRect.left - stripRect.left - 4 :
          buttonRect.right > stripRect.right ? buttonRect.right - stripRect.right + 4 : 0;
        if (delta) thumbnails.scrollBy({ left: delta, behavior: reducedMotion.matches ? "auto" : "smooth" });
      }
    }
    function showImage(index) {
      index = (index + photos.length) % photos.length;
      featured.style.opacity = "1";
      targetIndex = index;
      const id = ++requestId;
      if (index === currentIndex) {
        featured.style.opacity = "1";
        activate(index);
        return;
      }
      const photo = photos[index];
      const preloader = new Image();
      preloader.alt = photo.alt;
      preloader.onload = () => {
        if (id !== requestId) return;
        function swap() {
          if (id !== requestId) return;
          featured.src = photo.src;
          featured.alt = photo.alt;
          featured.style.transform = "";
          featured.style.opacity = "1";
          currentIndex = index;
          activate(index);
        }
        if (reducedMotion.matches) swap();
        else {
          featured.style.opacity = "0";
          setTimeout(swap, 180);
        }
      };
      preloader.onerror = () => {
        if (id === requestId) {
          targetIndex = currentIndex;
          featured.style.opacity = "1";
          activate(currentIndex);
        }
      };
      preloader.src = photo.src;
    }
    photos.forEach((photo, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gallery-thumb";
      button.setAttribute("aria-label", `Show gallery image ${index + 1}: ${photo.alt}`);
      const image = document.createElement("img");
      image.src = photo.src;
      image.alt = photo.alt;
      image.setAttribute("aria-hidden", "true");
      image.loading = index === 0 ? "eager" : "lazy";
      image.decoding = "async";
      image.draggable = false;
      button.append(image);
      thumbnails.append(button);
      buttons.push(button);
      tilt(image, 2.5);
      button.addEventListener("click", () => showImage(index));
      button.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        const next = (index + (event.key === "ArrowRight" ? 1 : -1) + photos.length) % photos.length;
        buttons[next].focus({ preventScroll: true });
        showImage(next);
      });
    });
    let touchStart = null;
    featured.addEventListener("touchstart", event => {
      if (event.touches.length === 1) {
        touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      } else touchStart = null;
    }, { passive: true });
    featured.addEventListener("touchcancel", () => { touchStart = null; });
    featured.addEventListener("touchend", event => {
      if (!touchStart) return;
      const dx = event.changedTouches[0].clientX - touchStart.x;
      const dy = event.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) {
        showImage(targetIndex + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
    activate(0, false);
  }
});
