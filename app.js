// Interactions for the guide site. Everything here is an enhancement: pages work without it.
// Desktop-only effects check how the person points (mouse vs touch), not the screen width.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // Copy buttons: clipboard, with a select-and-copy fallback; a tiny buzz on phones that support it.
  document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.cmd); }
    catch {
      const r = document.createRange(); r.selectNodeContents(b.parentElement.querySelector("code"));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      if (!document.execCommand("copy")) { b.textContent = "Select and copy"; return; }
    }
    b.textContent = "Copied"; b.classList.add("ok");
    if (!mouse && navigator.vibrate) navigator.vibrate(12);
    clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = "Copy"; b.classList.remove("ok"); }, 1600);
  }));

  // Guide actions: share (the phone's share sheet when it has one), copy all commands.
  const flash = (b, text) => {
    const was = b.dataset.label || (b.dataset.label = b.textContent);
    b.textContent = text; b.classList.add("ok");
    clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = was; b.classList.remove("ok"); }, 1600);
  };
  const copyText = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };
  document.querySelectorAll(".share").forEach((b) => {
    if (!(navigator.share && !mouse)) b.textContent = b.dataset.label = "Copy link";
    b.addEventListener("click", async () => {
      const url = location.href.split("#")[0];
      if (navigator.share && !mouse) {
        try { await navigator.share({ title: b.dataset.title, url }); } catch { /* closed the sheet */ }
        return;
      }
      flash(b, (await copyText(url)) ? "Link copied" : "Copy the address bar");
    });
  });
  document.querySelectorAll(".copy-all").forEach((b) => b.addEventListener("click", async () => {
    if (await copyText(b.dataset.cmd)) { flash(b, "Copied"); if (!mouse && navigator.vibrate) navigator.vibrate(12); }
    else flash(b, "Copy each step below");
  }));

  // "Today" and "Yesterday" instead of a date for fresh guides.
  document.querySelectorAll(".g-date[data-posted]").forEach((el) => {
    const t = new Date(el.dataset.posted);
    if (isNaN(t)) return;
    const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diff = Math.round((day(new Date()) - day(t)) / 864e5);
    if (diff === 0) el.textContent = "Today"; else if (diff === 1) el.textContent = "Yesterday";
  });

  // Portal: one entrance on load (CSS), a pause toggle, and on desktop a slight pull toward the mouse.
  const ring = document.querySelector(".ring");
  if (ring) {
    if (reduce) { ring.disabled = true; ring.setAttribute("aria-label", "Portal (animation off: reduced motion)"); }
    else if (store.get("portal-paused")) setPaused(true);
    ring.addEventListener("click", () => setPaused(ring.getAttribute("aria-pressed") !== "true"));
  }
  function setPaused(on) {
    ring.setAttribute("aria-pressed", String(on));
    document.documentElement.classList.toggle("still", on);
    store.set("portal-paused", on);
  }
  const hero = document.querySelector(".hero");
  if (hero && mouse && !reduce) {
    let raf = 0, x = 0, y = 0;
    hero.addEventListener("pointermove", (ev) => {
      const r = hero.getBoundingClientRect();
      x = ((ev.clientX - r.left) / r.width) * 2 - 1;
      y = ((ev.clientY - r.top) / r.height) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(() => {
        hero.style.setProperty("--mx", x.toFixed(3)); hero.style.setProperty("--my", y.toFixed(3)); raf = 0;
      });
    });
    hero.addEventListener("pointerleave", () => { hero.style.setProperty("--mx", 0); hero.style.setProperty("--my", 0); });
  }

  // Guide steps: tick them off; progress is kept on this device for this guide.
  const steps = [...document.querySelectorAll(".steps > li")];
  if (steps.length) {
    const key = "done:" + location.pathname;
    const saved = store.get(key);
    const done = new Set((Array.isArray(saved) ? saved : []).filter((i) => Number.isInteger(i) && i >= 0 && i < steps.length));
    const progress = document.querySelector(".progress");
    const hint = document.querySelector(".hint");
    if (hint) { hint.textContent = (mouse ? "Click" : "Tap") + " a number when that step is done."; hint.hidden = false; }
    const rail = mouse ? buildRail() : null;
    const render = () => {
      steps.forEach((li, i) => {
        const on = done.has(i);
        li.classList.toggle("is-done", on);
        li.querySelector(".num").setAttribute("aria-pressed", String(on));
        rail?.links[i].classList.toggle("is-done", on);
      });
      if (progress) {
        progress.hidden = false;
        progress.querySelector(".progress-text").textContent =
          done.size === steps.length ? "All steps done. Nice." : `${done.size} of ${steps.length} steps done`;
        progress.querySelector(".progress-bar span").style.transform = `scaleX(${done.size / steps.length})`;
        progress.classList.toggle("all", done.size === steps.length);
      }
      store.set(key, [...done]);
    };
    steps.forEach((li, i) => li.querySelector(".num").addEventListener("click", () => {
      done.has(i) ? done.delete(i) : done.add(i);
      render();
    }));
    render();

    // Desktop: a sticky list of the steps beside the sheet that follows your place on the page.
    function buildRail() {
      const nav = document.createElement("nav");
      nav.className = "rail"; nav.setAttribute("aria-label", "Steps");
      const inner = document.createElement("div");
      inner.className = "rail-inner"; nav.appendChild(inner);
      const links = steps.map((li, i) => {
        const a = document.createElement("a");
        a.href = "#" + li.id;
        const words = li.querySelector("p").textContent.split(/\s+/);
        a.innerHTML = `<b>${i + 1}</b><span></span>`;
        a.querySelector("span").textContent = words.slice(0, 6).join(" ") + (words.length > 6 ? "…" : "");
        inner.appendChild(a);
        return a;
      });
      document.querySelector(".sheet").appendChild(nav);
      const seen = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting) links.forEach((a, i) => a.classList.toggle("here", steps[i] === en.target));
      }), { rootMargin: "-40% 0px -55% 0px" });
      steps.forEach((li) => seen.observe(li));
      return { links };
    }
  }

  // Home: filter the guide list once it is long enough to need it.
  const list = document.querySelector(".guides");
  if (list && list.children.length >= 15) {
    const label = document.createElement("label");
    label.className = "find";
    label.innerHTML = '<span class="sr">Find a guide</span><input type="search" placeholder="Find a guide (try docker)" autocomplete="off">';
    list.before(label);
    const empty = document.createElement("p");
    empty.className = "note"; empty.hidden = true;
    list.after(empty);
    label.querySelector("input").addEventListener("input", (ev) => {
      const q = ev.target.value.trim().toLowerCase();
      let shown = 0;
      [...list.children].forEach((li) => {
        const hit = !q || li.textContent.toLowerCase().includes(q);
        li.hidden = !hit; shown += hit;
      });
      empty.hidden = shown > 0;
      empty.textContent = `No guide matches "${ev.target.value.trim()}" yet. Comment the topic on a reel and we may make it.`;
    });
  }
})();
