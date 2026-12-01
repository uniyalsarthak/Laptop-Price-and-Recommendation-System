/* ============================================================
   Lapwise — client-side interaction
   ============================================================ */

const $ = (id) => document.getElementById(id);

const form = $("configForm");
const company = $("company");
const cpu = $("cpu");
const os = $("os");
const inches = $("inches");
const resolution = $("resolution");
const predictBtn = $("predictBtn");
const resetBtn = $("resetBtn");
const priceEl = $("price");
const priceNote = $("priceNote");
const resultPanel = $("resultPanel");
const summaryChips = $("summaryChips");
const ppiHint = $("ppiHint");
const recSection = $("recSection");
const recSubtitle = $("recSubtitle");
const recCount = $("recCount");
const recommendationsEl = $("recommendations");
const toast = $("toast");
const toastText = $("toastText");

const IDS = ["company", "inches", "resolution", "ram", "ssd", "hdd", "weight", "touchscreen", "ips", "cpu", "gpu", "os"];

const numberFormatter = new Intl.NumberFormat("en-IN");

/* ------------------------------------------------------------
   Company → CPU / OS compatibility
   ------------------------------------------------------------ */

const companyOptions = {
    Apple: {
        cpu: ["Intel Core i5", "Intel Core i7"],
        os: ["Mac"]
    },
    Dell: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7", "AMD", "Intel Celeron", "Intel Pentium", "Other Intel"],
        os: ["Windows", "Linux", "Other"]
    },
    HP: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7", "AMD"],
        os: ["Windows", "Linux", "Other"]
    },
    Lenovo: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7", "AMD"],
        os: ["Windows", "Linux", "Other"]
    },
    Asus: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7", "AMD"],
        os: ["Windows", "Linux", "Other"]
    },
    Acer: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7", "AMD", "Intel Celeron"],
        os: ["Windows", "Linux", "Other"]
    },
    MSI: {
        cpu: ["Intel Core i5", "Intel Core i7"],
        os: ["Windows"]
    },
    Toshiba: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7"],
        os: ["Windows"]
    },
    Samsung: {
        cpu: ["Intel Core i3", "Intel Core i5", "Intel Core i7"],
        os: ["Windows"]
    },
    Huawei: {
        cpu: ["Intel Core i5", "Intel Core i7"],
        os: ["Windows"]
    },
    LG: {
        cpu: ["Intel Core i5", "Intel Core i7"],
        os: ["Windows"]
    }
};

function updateOptions() {
    const config = companyOptions[company.value] || companyOptions.Dell;
    const previousCpu = cpu.value;
    const previousOs = os.value;

    cpu.innerHTML = config.cpu.map((value) => `<option>${value}</option>`).join("");
    os.innerHTML = config.os.map((value) => `<option>${value}</option>`).join("");

    if (config.cpu.includes(previousCpu)) cpu.value = previousCpu;
    if (config.os.includes(previousOs)) os.value = previousOs;
}

/* ------------------------------------------------------------
   Quick presets
   ------------------------------------------------------------ */

const PRESETS = {
    student: {
        company: "Dell",
        inches: "15.6",
        resolution: "1920x1080",
        ram: "8",
        ssd: "256",
        hdd: "0",
        weight: "1.80",
        touchscreen: "0",
        ips: "1",
        cpu: "Intel Core i5",
        gpu: "Intel",
        os: "Windows"
    },
    gaming: {
        company: "MSI",
        inches: "15.6",
        resolution: "1920x1080",
        ram: "16",
        ssd: "512",
        hdd: "0",
        weight: "2.20",
        touchscreen: "0",
        ips: "1",
        cpu: "Intel Core i7",
        gpu: "Nvidia",
        os: "Windows"
    },
    ultrabook: {
        company: "Apple",
        inches: "13.3",
        resolution: "2560x1600",
        ram: "8",
        ssd: "256",
        hdd: "0",
        weight: "1.37",
        touchscreen: "0",
        ips: "1",
        cpu: "Intel Core i5",
        gpu: "Intel",
        os: "Mac"
    },
    creator: {
        company: "Dell",
        inches: "15.6",
        resolution: "3840x2160",
        ram: "32",
        ssd: "1024",
        hdd: "0",
        weight: "2.20",
        touchscreen: "0",
        ips: "1",
        cpu: "Intel Core i7",
        gpu: "Nvidia",
        os: "Windows"
    }
};

function clearPresetActive() {
    document.querySelectorAll("[data-preset]").forEach((button) => button.classList.remove("is-active"));
}

function applyPreset(name) {
    const preset = PRESETS[name];
    if (!preset) return;

    company.value = preset.company;
    updateOptions();

    IDS.forEach((id) => {
        const el = $(id);
        if (!el || id === "company") return;
        const value = preset[id];
        if (value !== undefined) el.value = value;
    });

    clearPresetActive();
    const button = document.querySelector(`[data-preset="${name}"]`);
    if (button) button.classList.add("is-active");

    syncFormState({ clearPreset: false });
}

/* ------------------------------------------------------------
   Live configuration summary
   ------------------------------------------------------------ */

function getConfig() {
    const config = {};
    IDS.forEach((id) => {
        config[id] = $(id).value;
    });
    return config;
}

function storageLabel(config) {
    const parts = [];
    if (Number(config.ssd) > 0) parts.push(`${config.ssd} GB SSD`);
    if (Number(config.hdd) > 0) parts.push(`${config.hdd} GB HDD`);
    return parts.length ? parts.join(" + ") : "No storage";
}

function renderSummary() {
    const config = getConfig();

    const chips = [
        { label: config.company, accent: true },
        { label: `${config.inches}″ display` },
        { label: config.cpu },
        { label: `${config.ram} GB RAM` },
        { label: storageLabel(config) },
        { label: `${config.gpu} graphics` },
        { label: config.os }
    ];

    if (String(config.touchscreen) === "1") chips.push({ label: "Touchscreen" });
    if (String(config.ips) === "1") chips.push({ label: "IPS panel" });

    summaryChips.innerHTML = chips
        .map((chip) => `<span class="summary-chip${chip.accent ? " is-accent" : ""}">${chip.label}</span>`)
        .join("");
}

function updatePpi() {
    const [x, y] = resolution.value.split("x").map(Number);
    const size = parseFloat(inches.value);

    if (!x || !y || !size) {
        ppiHint.textContent = "— PPI";
        return;
    }

    const ppi = Math.round(Math.sqrt((x * x) + (y * y)) / size);
    ppiHint.textContent = `≈ ${ppi} PPI`;
}

/* ------------------------------------------------------------
   Stale-estimate tracking
   ------------------------------------------------------------ */

let lastConfig = null;
let lastNote = "";
let isBusy = false;

function updateStaleState() {
    if (!lastConfig || isBusy) return;

    const changed = JSON.stringify(getConfig()) !== lastConfig;
    resultPanel.classList.toggle("is-stale", changed);

    if (changed) {
        priceNote.textContent = "Specs changed — run the prediction again to refresh this estimate.";
    } else if (lastNote) {
        priceNote.textContent = lastNote;
    }
}

function syncFormState({ clearPreset = true } = {}) {
    updatePpi();
    renderSummary();

    if (clearPreset) clearPresetActive();
    updateStaleState();
}

/* ------------------------------------------------------------
   Price presentation
   ------------------------------------------------------------ */

function formatPrice(value) {
    return numberFormatter.format(Math.round(value));
}

function showPrice(value) {
    priceEl.textContent = formatPrice(value);
    priceEl.classList.remove("is-empty");
}

/* ------------------------------------------------------------
   Recommendation cards
   ------------------------------------------------------------ */

const BRAND_COLORS = {
    Apple: ["#eef0f2", "#394049"],
    Dell: ["#e8f1fc", "#0d6abf"],
    HP: ["#e9f0ff", "#2357c4"],
    Lenovo: ["#fdecea", "#c0392b"],
    Asus: ["#eef0f6", "#4a5b8c"],
    Acer: ["#e9f7ef", "#137a4b"],
    MSI: ["#fdeaea", "#c12b2b"],
    Toshiba: ["#fff2e6", "#c05a12"],
    Samsung: ["#e9f0fd", "#1b57b8"],
    Huawei: ["#fdecec", "#b3202a"],
    LG: ["#fbe9f0", "#a41c5a"],
    Razer: ["#e9f8ef", "#0f7a4f"],
    Microsoft: ["#e8f2fd", "#1f6fb2"],
    Google: ["#e9f1fb", "#2563b8"],
    Xiaomi: ["#fff0e6", "#c25a12"],
    Chuwi: ["#eef0f3", "#4a5560"],
    Fujitsu: ["#fdeceb", "#b02f2f"],
    Mediacom: ["#f1ecfd", "#6b3fc4"],
    Vero: ["#eef1ee", "#3d4b44"]
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
}[character]));

function renderRecommendations(items) {
    if (!items.length) {
        recommendationsEl.innerHTML = `
            <div class="rec-empty">
                No close matches were found for this configuration. Try adjusting the RAM or storage.
            </div>`;
        recCount.textContent = "0 matches";
        recSection.hidden = false;
        return;
    }

    recommendationsEl.innerHTML = items.map((item) => {
        const companyName = escapeHtml(item.company);
        const [avatarBg, avatarFg] = BRAND_COLORS[item.company] || ["#edf7f1", "#0b5c3b"];
        const similarity = Math.max(0, Math.min(100, Number(item.similarity) || 0));
        const rounded = Math.round(similarity);

        const chips = [
            { label: escapeHtml(item.cpu), highlight: true },
            { label: `${item.ram} GB RAM` },
            { label: `${item.ssd} GB SSD` }
        ];

        if (Number(item.hdd) > 0) chips.push({ label: `${item.hdd} GB HDD` });
        if (item.gpu) chips.push({ label: escapeHtml(item.gpu) });
        if (item.os) chips.push({ label: escapeHtml(item.os) });
        if (item.weight) chips.push({ label: `${Number(item.weight).toFixed(2)} kg` });
        if (item.touchscreen) chips.push({ label: "Touch" });
        if (item.ips) chips.push({ label: "IPS" });

        return `
            <article class="rec-card">
                <div class="rec-top">
                    <span class="brand-avatar" style="--avatar-bg: ${avatarBg}; --avatar-fg: ${avatarFg};">
                        ${escapeHtml(item.company.charAt(0))}
                    </span>
                    <div class="rec-id">
                        <h3>${companyName}</h3>
                        <span>${escapeHtml(item.type || "Laptop")}</span>
                    </div>
                    <span class="match-badge" title="${similarity.toFixed(1)}% similarity">
                        ${rounded}% match
                    </span>
                </div>

                <div class="rec-price">
                    ₹ ${formatPrice(item.price)}
                    <small>est.</small>
                </div>

                <div class="spec-chips">
                    ${chips.map((chip) => `
                        <span class="spec-chip${chip.highlight ? " is-highlight" : ""}">${chip.label}</span>
                    `).join("")}
                </div>
            </article>
        `;
    }).join("");

    recCount.textContent = `${items.length} match${items.length === 1 ? "" : "es"}`;
    recSection.hidden = false;
}

/* ------------------------------------------------------------
   Toast
   ------------------------------------------------------------ */

let toastTimer = null;

function showToast(message) {
    toastText.textContent = message;
    toast.hidden = false;

    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        toast.hidden = true;
    }, 4500);
}

/* ------------------------------------------------------------
   Prediction request
   ------------------------------------------------------------ */

function setLoading(loading) {
    isBusy = loading;
    predictBtn.classList.toggle("is-loading", loading);
    predictBtn.disabled = loading;
    predictBtn.setAttribute("aria-busy", String(loading));
}

async function handleSubmit(event) {
    event.preventDefault();

    if (isBusy) return;

    const config = getConfig();
    setLoading(true);
    resultPanel.classList.remove("is-stale");
    priceNote.textContent = "Crunching 1,303 listings…";

    try {
        const response = await fetch("/predict", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(config)
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || "The prediction service could not process this configuration.");
        }

        if (typeof data.predicted_price !== "number") {
            throw new Error("The prediction service returned an unexpected response.");
        }

        showPrice(data.predicted_price);

        const matchCount = Array.isArray(data.recommendations) ? data.recommendations.length : 0;
        lastNote = `Based on 1,303 historical listings · ${matchCount} close match${matchCount === 1 ? "" : "es"} found.`;
        priceNote.textContent = lastNote;
        lastConfig = JSON.stringify(config);

        renderRecommendations(Array.isArray(data.recommendations) ? data.recommendations : []);

        recSubtitle.textContent =
            `Closest matches to your ${config.company} ${config.inches}″ build, ranked by similarity.`;

        if (window.matchMedia("(max-width: 980px)").matches) {
            window.setTimeout(() => {
                resultPanel.scrollIntoView({ behavior: "auto", block: "center" });
            }, 100);
        }
    } catch (error) {
        resultPanel.classList.remove("is-stale");
        priceNote.textContent = lastNote || "Set your specs and run a prediction to see the estimated market value.";
        showToast(error.message || "Something went wrong. Please try again.");
    } finally {
        setLoading(false);
    }
}

/* ------------------------------------------------------------
   Reset
   ------------------------------------------------------------ */

function resetApp() {
    form.reset();
    updateOptions();

    clearPresetActive();
    lastConfig = null;
    lastNote = "";

    resultPanel.classList.remove("is-stale");
    priceEl.textContent = "--";
    priceEl.classList.add("is-empty");
    priceNote.textContent = "Set your specs and run a prediction to see the estimated market value.";

    recSection.hidden = true;
    recommendationsEl.innerHTML = "";

    syncFormState({ clearPreset: false });
}

/* ------------------------------------------------------------
   Wiring
   ------------------------------------------------------------ */

form.addEventListener("submit", handleSubmit);
predictBtn.addEventListener("click", handleSubmit);

form.addEventListener("change", (event) => {
    if (event.target === company) updateOptions();
    syncFormState();
});

document.querySelectorAll("[data-preset]").forEach((button) => {
    button.addEventListener("click", () => applyPreset(button.dataset.preset));
});

resetBtn.addEventListener("click", resetApp);

updateOptions();
priceEl.classList.add("is-empty");
syncFormState({ clearPreset: false });
