/* ==========================================================================
   Dashboard — logique principale
   1. Charge config.json
   2. Construit immédiatement des squelettes (skeleton screens) dans l'ordre
      exact du JSON, sans attendre le réseau
   3. Pour chaque appli, lance en parallèle la cascade de découverte :
        manifest.json  ->  index.html (title + <link icon>)  ->  fallback
      et remplace le squelette EN PLACE quand le résultat arrive, ce qui
      garantit l'ordre d'affichage même si les réponses reviennent dans le
      désordre.
   ========================================================================== */

const CONFIG_URL = "config.json";
const FETCH_TIMEOUT_MS = 8000;

// Palette de couleurs de catégories : dérivée par hash du nom, donc "zéro
// configuration manuelle" comme le reste du dashboard.
const CATEGORY_ACCENTS = [
  "var(--accent-0)",
  "var(--accent-1)",
  "var(--accent-2)",
  "var(--accent-3)",
  "var(--accent-4)",
  "var(--accent-5)",
];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 31) + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function accentForCategory(name) {
  return CATEGORY_ACCENTS[hashString(name || "") % CATEGORY_ACCENTS.length];
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

function titleCaseFromSlug(slug) {
  return slug
    .replace(/[-_]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function fallbackNameFromUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || u.hostname;
    return titleCaseFromSlug(last);
  } catch {
    return url;
  }
}

function fetchWithTimeout(url, ms = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(id));
}

/** Choisit dans manifest.icons celle la plus proche de 192px, résolue en URL absolue. */
function pickManifestIcon(icons, manifestUrl) {
  if (!Array.isArray(icons) || icons.length === 0) return null;
  const withSize = icons.map((icon) => {
    const sizeStr = (icon.sizes || "").split(" ")[0] || "";
    const w = parseInt(sizeStr.split("x")[0], 10);
    return { icon, w: Number.isFinite(w) ? w : 0 };
  });
  withSize.sort((a, b) => Math.abs(a.w - 192) - Math.abs(b.w - 192));
  const best = withSize[0] && withSize[0].icon;
  if (!best || !best.src) return null;
  try {
    return new URL(best.src, manifestUrl).href;
  } catch {
    return null;
  }
}

/**
 * Cascade de découverte pour une URL d'application :
 *   1. manifest.json (short_name/name + icône)
 *   2. index.html (title + <link rel="icon">)
 *   3. fallback (nom déduit du dossier, icône générique textuelle)
 */
async function discoverApp(rawUrl) {
  const base = rawUrl.endsWith("/") ? rawUrl : rawUrl + "/";

  try {
    const manifestUrl = new URL("manifest.json", base).href;
    const res = await fetchWithTimeout(manifestUrl);
    if (res.ok) {
      const manifest = await res.json();
      const name = manifest.short_name || manifest.name;
      const iconUrl = pickManifestIcon(manifest.icons, manifestUrl);
      if (name || iconUrl) {
        return { name: name || fallbackNameFromUrl(base), iconUrl };
      }
    }
  } catch {
    /* on tente la source suivante */
  }

  try {
    const res = await fetchWithTimeout(base);
    if (res.ok) {
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const title = doc.querySelector("title")?.textContent?.trim();
      const iconLink =
        doc.querySelector('link[rel~="icon"]') || doc.querySelector('link[rel="apple-touch-icon"]');
      let iconUrl = null;
      const href = iconLink?.getAttribute("href");
      if (href) {
        try {
          iconUrl = new URL(href, base).href;
        } catch {
          /* href invalide, on ignore */
        }
      }
      if (title || iconUrl) {
        return { name: title || fallbackNameFromUrl(base), iconUrl };
      }
    }
  } catch {
    /* on tombe sur le fallback */
  }

  return { name: fallbackNameFromUrl(base), iconUrl: null };
}

function makeFallbackIcon(name) {
  const span = document.createElement("span");
  span.className = "app-icon-fallback";
  span.textContent = (name || "?").trim().charAt(0).toUpperCase();
  return span;
}

/** Construit la structure complète (catégories + cartes squelettes) sans réseau. */
function buildSkeletonMarkup(categories) {
  const main = document.getElementById("content");
  main.innerHTML = "";

  categories.forEach((cat, ci) => {
    const section = document.createElement("section");
    section.className = "category";
    section.style.setProperty("--cat-accent", accentForCategory(cat.category));

    const h2 = document.createElement("h2");
    h2.className = "category-title";
    h2.innerHTML = `<span class="category-dot"></span>${escapeHTML(cat.category)}`;
    section.appendChild(h2);

    const grid = document.createElement("div");
    grid.className = "app-grid";

    (cat.apps || []).forEach((app, ai) => {
      const card = document.createElement("a");
      card.className = "app-card is-loading";
      card.id = `app-${ci}-${ai}`;
      card.href = app.url;
      card.rel = "noopener";
      card.dataset.name = fallbackNameFromUrl(app.url).toLowerCase();

      const iconWrap = document.createElement("span");
      iconWrap.className = "app-icon-wrap skeleton";

      const nameEl = document.createElement("span");
      nameEl.className = "app-name skeleton-text";

      card.appendChild(iconWrap);
      card.appendChild(nameEl);
      grid.appendChild(card);
    });

    section.appendChild(grid);
    main.appendChild(section);
  });
}

/** Remplace le contenu d'une carte squelette par le résultat découvert. */
function renderCard(cardEl, displayName, iconUrl) {
  cardEl.classList.remove("is-loading");
  cardEl.classList.add("is-loaded");
  cardEl.dataset.name = (displayName || "").toLowerCase();
  cardEl.setAttribute("aria-label", displayName);

  const iconWrap = cardEl.querySelector(".app-icon-wrap");
  iconWrap.classList.remove("skeleton");
  iconWrap.innerHTML = "";

  if (iconUrl) {
    const img = document.createElement("img");
    img.className = "app-icon";
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onerror = () => {
      iconWrap.innerHTML = "";
      iconWrap.appendChild(makeFallbackIcon(displayName));
    };
    img.src = iconUrl;
    iconWrap.appendChild(img);
  } else {
    iconWrap.appendChild(makeFallbackIcon(displayName));
  }

  const nameEl = cardEl.querySelector(".app-name");
  nameEl.classList.remove("skeleton-text");
  nameEl.textContent = displayName;
}

function updateCount(done, total) {
  const el = document.getElementById("app-count");
  if (!el) return;
  el.textContent =
    done < total ? `${done} / ${total} applications` : `${total} application${total > 1 ? "s" : ""}`;
}

function showEmptyState(message) {
  const main = document.getElementById("content");
  main.innerHTML = `<div class="empty-state"><p>${escapeHTML(message)}</p></div>`;
}

function setupSearch() {
  const input = document.getElementById("search-input");
  if (!input) return;
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    document.querySelectorAll(".app-card").forEach((card) => {
      const visible = !q || (card.dataset.name || "").includes(q);
      card.style.display = visible ? "" : "none";
    });
    document.querySelectorAll(".category").forEach((section) => {
      const anyVisible = Array.from(section.querySelectorAll(".app-card")).some(
        (c) => c.style.display !== "none"
      );
      section.style.display = anyVisible ? "" : "none";
    });
  });
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        /* installation offline non bloquante */
      });
    });
  }
}

async function init() {
  registerServiceWorker();

  let categories;
  try {
    const res = await fetch(CONFIG_URL, { cache: "no-store" });
    categories = await res.json();
  } catch {
    showEmptyState("Impossible de charger la configuration (config.json).");
    return;
  }

  if (!Array.isArray(categories) || categories.length === 0) {
    showEmptyState("Aucune application configurée pour le moment.");
    return;
  }

  buildSkeletonMarkup(categories);
  setupSearch();

  const totalApps = categories.reduce((sum, c) => sum + ((c.apps && c.apps.length) || 0), 0);
  let discoveredCount = 0;
  updateCount(discoveredCount, totalApps);

  categories.forEach((cat, ci) => {
    (cat.apps || []).forEach((app, ai) => {
      discoverApp(app.url)
        .then((result) => ({
          name: app.custom_name || result.name,
          iconUrl: result.iconUrl,
        }))
        .catch(() => ({
          name: app.custom_name || fallbackNameFromUrl(app.url),
          iconUrl: null,
        }))
        .then(({ name, iconUrl }) => {
          const cardEl = document.getElementById(`app-${ci}-${ai}`);
          if (cardEl) renderCard(cardEl, name, iconUrl);
          discoveredCount++;
          updateCount(discoveredCount, totalApps);
        });
    });
  });
}

document.addEventListener("DOMContentLoaded", init);
