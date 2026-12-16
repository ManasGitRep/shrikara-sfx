/* =========================================================
   Shrikara SFX · reviews
   - Only approved reviews are shown (approve them on /admin).
   - Writing a review needs a Google account (genuine people,
     one review per account). New reviews wait as "pending".
   - Firebase loads only when the visitor nears the section.
   - The section stays hidden until Firebase is set up in
     js/config.js, so nothing half-built ever shows.
   ========================================================= */
const CFG = (window.SHRIKARA && window.SHRIKARA.reviews) || {};
const FIREBASE_VERSION = "10.12.2";

const $ = (s, el = document) => el.querySelector(s);
const block = $("[data-reviews-block]");
const configured = !!(CFG.firebase && CFG.firebase.apiKey && CFG.firebase.projectId);
const mock = window.__reviewsBackend;           // local preview only; never set on the live site

if (block && (configured || mock)) init();

function init() {
  block.hidden = false;
  const link = $("[data-reviews-link]");
  if (link) link.hidden = false;

  let backend = null;
  const ready = () => backend || (backend = mock ? Promise.resolve(mock) : firebaseBackend(CFG));

  // load reviews when the section comes near
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); ready().then(loadReviews).catch(showLoadError); }
  }, { rootMargin: "800px 0px" });
  io.observe(block);

  setupDialog(ready);
}

/* ---------------- display ---------------- */
const monthYear = (d) => (d instanceof Date && !isNaN(d) ? d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : "");

function starsMarkup(el, rating) {
  el.textContent = "";
  for (let i = 1; i <= 5; i++) {
    const s = document.createElement("span");
    s.textContent = "★";
    if (i > Math.round(rating)) s.className = "off";
    el.appendChild(s);
  }
}

function card(r, clone) {
  const li = document.createElement("li");
  li.className = "review-card";
  if (clone) li.setAttribute("aria-hidden", "true");

  const stars = document.createElement("div");
  stars.className = "review-stars";
  stars.setAttribute("role", "img");
  stars.setAttribute("aria-label", `${r.rating} out of 5 stars`);
  starsMarkup(stars, r.rating);

  const q = document.createElement("blockquote");
  const p = document.createElement("p");
  p.textContent = r.text;                       // text only, never HTML
  q.appendChild(p);

  const f = document.createElement("footer");
  const av = document.createElement("span");
  av.className = "review-avatar"; av.setAttribute("aria-hidden", "true");
  av.textContent = (r.name || "?").trim().charAt(0).toUpperCase();
  const who = document.createElement("span");
  who.className = "review-who";
  const b = document.createElement("b"); b.textContent = r.name;
  const sm = document.createElement("small");
  sm.textContent = [r.event, monthYear(r.createdAt)].filter(Boolean).join(" · ");
  who.append(b, sm);
  const v = document.createElement("span");
  v.className = "review-verified"; v.textContent = "Verified"; v.title = "Written from a verified Google account";
  f.append(av, who, v);

  li.append(stars, q, f);
  return li;
}

function loadReviews(be) {
  return be.list().then((list) => {
    list = list.filter((r) => r && r.text && r.rating).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const marquee = $("[data-reviews-marquee]"), track = $("[data-reviews-track]"), empty = $("[data-reviews-empty]");
    track.textContent = "";
    if (!list.length) { empty.hidden = false; marquee.hidden = true; return; }

    empty.hidden = true; marquee.hidden = false;
    list.forEach((r) => track.appendChild(card(r, false)));

    // summary
    const avg = list.reduce((s, r) => s + Number(r.rating), 0) / list.length;
    $("[data-reviews-avg]").textContent = avg.toFixed(1);
    $("[data-reviews-count]").textContent = list.length === 1 ? "1 review" : `${list.length} reviews`;
    starsMarkup($("[data-summary-stars]"), avg);
    $("[data-reviews-summary]").hidden = false;

    // endless loop once there are enough cards to fill the width
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (list.length >= 3 && !reduce) {
      list.forEach((r) => track.appendChild(card(r, true)));
      marquee.classList.add("is-looping");
      const perCard = innerWidth < 600 ? 5.5 : 7;           // seconds each card takes to pass
      marquee.style.setProperty("--rv-dur", `${Math.max(24, list.length * perCard)}s`);
      // phones: touch pauses, release resumes shortly after
      let t;
      marquee.addEventListener("touchstart", () => { clearTimeout(t); marquee.classList.add("is-paused"); }, { passive: true });
      marquee.addEventListener("touchend", () => { t = setTimeout(() => marquee.classList.remove("is-paused"), 1800); }, { passive: true });
    }
  });
}

function showLoadError(err) {
  console.warn("Reviews could not load", err);
  const empty = $("[data-reviews-empty]");
  empty.textContent = "Reviews could not be loaded right now. Please refresh to try again.";
  empty.hidden = false;
}

/* ---------------- write a review ---------------- */
function setupDialog(ready) {
  const dlg = $("[data-review-dialog]");
  const open = $("[data-review-open]");
  if (!dlg || !open) return;
  const steps = { signin: $('[data-review-step="signin"]', dlg), form: $('[data-review-step="form"]', dlg), done: $('[data-review-step="done"]', dlg) };
  const show = (k) => Object.keys(steps).forEach((n) => (steps[n].hidden = n !== k));
  const form = steps.form, status = $("[data-review-status]", dlg), signinStatus = $("[data-review-signin-status]", dlg);
  const text = $("#r-text", dlg), count = $("[data-review-count]", dlg);
  let user = null, unsub = null;

  text.addEventListener("input", () => (count.textContent = `${text.value.length} / 600`));

  async function refresh(be) {
    if (!user) { show("signin"); return; }
    $("[data-review-account]", dlg).textContent = user.email || user.name;
    const mine = await be.mine(user.uid).catch(() => null);
    if (mine) {
      $("[data-review-done-text]", dlg).textContent = mine.status === "approved"
        ? "You have already reviewed Shrikara SFX. Thank you, your review is live on the website."
        : "You have already sent a review. It will appear on the website once it is approved.";
      show("done"); return;
    }
    if (!$("#r-name", dlg).value) $("#r-name", dlg).value = user.name || "";
    show("form");
  }

  open.addEventListener("click", async () => {
    show("signin"); signinStatus.textContent = "";
    dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    try {
      const be = await ready();
      if (!unsub) unsub = be.onUser((u) => { user = u; refresh(be); });
      else refresh(be);
    } catch (e) { signinStatus.textContent = "Reviews are unavailable right now. Please try again later."; }
  });
  dlg.querySelectorAll("[data-review-close]").forEach((b) => b.addEventListener("click", () => dlg.close()));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  $("[data-review-google]", dlg).addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.setAttribute("aria-busy", "true"); signinStatus.textContent = "Opening Google sign-in…";
    try { const be = await ready(); await be.signIn(); signinStatus.textContent = ""; }
    catch (err) {
      signinStatus.textContent = err && err.code === "auth/popup-closed-by-user"
        ? "Sign-in was closed before it finished. Please try again."
        : "Google sign-in didn't work. Please try again.";
    }
    btn.removeAttribute("aria-busy");
  });
  $("[data-review-signout]", dlg).addEventListener("click", async () => { const be = await ready(); await be.signOut(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#r-name", dlg).value.trim(), body = text.value.trim();
    const ratingEl = form.querySelector('input[name="rating"]:checked');
    const errs = [];
    const set = (id, msg) => { const el = $(id, dlg); el.textContent = msg || ""; el.hidden = !msg; if (msg) errs.push(msg); };
    set("#re-name", name.length >= 2 ? "" : "Enter your name.");
    set("#re-rating", ratingEl ? "" : "Choose a rating from 1 to 5 stars.");
    set("#re-text", body.length >= 20 ? "" : "Write at least 20 characters about your experience.");
    const sum = $("[data-review-errors]", dlg);
    if (errs.length) { sum.textContent = errs.length === 1 ? "Please fix 1 field." : `Please fix ${errs.length} fields.`; sum.hidden = false; return; }
    sum.hidden = true;

    const btn = $("[data-review-submit]", dlg);
    btn.setAttribute("aria-busy", "true"); status.textContent = "Sending…";
    try {
      const be = await ready();
      await be.submit(user.uid, { name, rating: Number(ratingEl.value), text: body, event: $("#r-event", dlg).value });
      status.textContent = "";
      $("[data-review-done-text]", dlg).textContent = "Thank you! Your review has been sent and will appear on the website once it is approved.";
      show("done");
    } catch (err) {
      status.textContent = err && err.code === "permission-denied"
        ? "This account has already sent a review."
        : "Your review couldn't be sent. Please try again.";
    }
    btn.removeAttribute("aria-busy");
  });
}

/* ---------------- Firebase ---------------- */
async function firebaseBackend(cfg) {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")
  ]);
  const app = appMod.initializeApp(cfg.firebase);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);
  authMod.getRedirectResult(auth).catch(() => {});
  const toDate = (v) => (v && v.toDate ? v.toDate() : null);

  return {
    async list() {
      const q = fsMod.query(fsMod.collection(db, "reviews"), fsMod.where("status", "==", "approved"));
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => { const x = d.data(); return { name: x.name, rating: x.rating, text: x.text, event: x.event, createdAt: toDate(x.createdAt) }; });
    },
    onUser(cb) { return authMod.onAuthStateChanged(auth, (u) => cb(u && { uid: u.uid, name: u.displayName || "", email: u.email || "" })); },
    async signIn() {
      const p = new authMod.GoogleAuthProvider();
      p.setCustomParameters({ prompt: "select_account" });
      try { await authMod.signInWithPopup(auth, p); }
      catch (e) {
        if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") await authMod.signInWithRedirect(auth, p);
        else throw e;
      }
    },
    signOut() { return authMod.signOut(auth); },
    async mine(uid) { const d = await fsMod.getDoc(fsMod.doc(db, "reviews", uid)); return d.exists() ? d.data() : null; },
    async submit(uid, data) {
      await fsMod.setDoc(fsMod.doc(db, "reviews", uid), {
        uid, name: data.name, rating: data.rating, text: data.text, event: data.event || "",
        status: "pending", createdAt: fsMod.serverTimestamp()
      });
    }
  };
}
