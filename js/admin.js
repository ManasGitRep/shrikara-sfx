/* Shrikara SFX · review approvals (/admin)
   Only Google accounts listed in config.reviews.adminEmails (and in
   firestore.rules) can see pending reviews and approve, hide or delete them. */
const CFG = (window.SHRIKARA && window.SHRIKARA.reviews) || {};
const FIREBASE_VERSION = "10.12.2";
const $ = (s) => document.querySelector(s);
const msg = $("[data-admin-msg]"), list = $("[data-admin-list]"), tabs = $("[data-admin-tabs]"), signin = $("[data-admin-signin]"), who = $("[data-admin-user]");
let filter = "pending", all = [];

if (!(CFG.firebase && CFG.firebase.apiKey && CFG.firebase.projectId)) {
  msg.textContent = "Reviews aren't set up yet. Add the Firebase settings in js/config.js (see the README).";
} else start();

async function start() {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
  const [appMod, authMod, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
  const app = appMod.initializeApp(CFG.firebase), auth = authMod.getAuth(app), db = fs.getFirestore(app);
  const admins = (CFG.adminEmails || []).map((e) => String(e).toLowerCase());

  $("[data-admin-google]").addEventListener("click", async () => {
    const p = new authMod.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await authMod.signInWithPopup(auth, p); } catch (e) { msg.textContent = "Sign-in didn't work. Please try again."; }
  });
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-filter]"); if (!b) return;
    filter = b.dataset.filter;
    tabs.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    render();
  });

  authMod.onAuthStateChanged(auth, async (u) => {
    who.textContent = "";
    if (!u) { signin.hidden = false; tabs.hidden = true; list.textContent = ""; msg.textContent = "Sign in with an admin Google account to approve reviews."; return; }
    const out = document.createElement("button"); out.className = "link-small"; out.type = "button"; out.textContent = `${u.email} · Sign out`;
    out.addEventListener("click", () => authMod.signOut(auth)); who.appendChild(out);
    if (!admins.includes((u.email || "").toLowerCase())) { signin.hidden = true; tabs.hidden = true; list.textContent = ""; msg.textContent = "This account isn't an admin. Sign out and use the admin Google account."; return; }
    signin.hidden = true; tabs.hidden = false;
    await load();
  });

  async function load() {
    msg.textContent = "Loading reviews…";
    try {
      const snap = await fs.getDocs(fs.collection(db, "reviews"));
      all = snap.docs.map((d) => ({ id: d.id, ...d.data(), date: d.data().createdAt && d.data().createdAt.toDate ? d.data().createdAt.toDate() : null }))
        .sort((a, b) => (b.date || 0) - (a.date || 0));
      render();
    } catch (e) { msg.textContent = "Couldn't load reviews. Check that this email is listed in firestore.rules."; }
  }

  function render() {
    list.textContent = "";
    const items = all.filter((r) => (r.status || "pending") === filter);
    const counts = { pending: 0, approved: 0, hidden: 0 }; all.forEach((r) => (counts[r.status || "pending"] = (counts[r.status || "pending"] || 0) + 1));
    tabs.querySelectorAll("button").forEach((b) => (b.textContent = `${b.dataset.filter[0].toUpperCase() + b.dataset.filter.slice(1)} (${counts[b.dataset.filter] || 0})`));
    msg.textContent = items.length ? "" : `No ${filter} reviews.`;
    items.forEach((r) => {
      const el = document.createElement("article"); el.className = "admin-item";
      const h = document.createElement("header");
      const b = document.createElement("b"); b.textContent = r.name;
      const st = document.createElement("span"); st.className = "stars"; st.textContent = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
      const meta = document.createElement("span"); meta.className = "meta"; meta.textContent = [r.event, r.date ? r.date.toLocaleString("en-IN") : ""].filter(Boolean).join(" · ");
      const tag = document.createElement("span"); tag.className = "tag " + (r.status || "pending"); tag.textContent = r.status || "pending";
      h.append(b, st, meta, tag);
      const p = document.createElement("p"); p.className = "text"; p.textContent = r.text;
      const act = document.createElement("div"); act.className = "actions";
      const mk = (label, cls, fn) => { const x = document.createElement("button"); x.type = "button"; x.className = "btn btn-sm " + cls; x.textContent = label; x.addEventListener("click", fn); act.appendChild(x); };
      const setStatus = async (s) => {
        try { await fs.updateDoc(fs.doc(db, "reviews", r.id), s === "approved" ? { status: s, approvedAt: fs.serverTimestamp() } : { status: s }); r.status = s; render(); }
        catch (e) { msg.textContent = "That change didn't save. Please try again."; }
      };
      if (r.status !== "approved") mk("Approve", "btn-gold", () => setStatus("approved"));
      if (r.status !== "hidden") mk(r.status === "approved" ? "Hide from website" : "Reject", "btn-outline", () => setStatus("hidden"));
      if (r.status === "hidden") mk("Delete permanently", "btn-danger", async () => {
        if (!el.dataset.confirm) { el.dataset.confirm = "1"; act.lastChild.textContent = "Click again to delete"; return; }
        try { await fs.deleteDoc(fs.doc(db, "reviews", r.id)); all = all.filter((x) => x !== r); render(); } catch (e) { msg.textContent = "Couldn't delete. Please try again."; }
      });
      el.append(h, p, act); list.appendChild(el);
    });
  }
}
