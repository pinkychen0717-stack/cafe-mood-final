let cafes = [];

let favorites = JSON.parse(
    localStorage.getItem("cafeFavorites") || "[]"
).map(Number);

let cafeReviews = {};

let currentArea = "all";
let currentKeyword = "";
let currentMood = "";
let onlyUnlimitedTime = false;
let onlyHasOutlet = false;
let currentModalCafeId = null;

function hasValidInfo(value) {
    return typeof value === "string" && value.trim() !== "" && value.trim() !== "未標示";
}

function cleanDisplayText(text) {
    if (typeof text !== "string") return "";
    let cleaned = text.replace(/(\.\.\.|…)+$/g, "").trim();
    if (cleaned && !/[。！？!）)」』]$/.test(cleaned)) {
        const lastPunct = Math.max(
            cleaned.lastIndexOf("，"),
            cleaned.lastIndexOf("。"),
            cleaned.lastIndexOf("！"),
            cleaned.lastIndexOf("？"),
            cleaned.lastIndexOf("、")
        );
        if (lastPunct >= 15) {
            cleaned = cleaned.slice(0, lastPunct);
        }
    }
    if (cleaned && !/[。！？!]$/.test(cleaned)) {
        cleaned += "。";
    }
    return cleaned;
}

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getCafeTags(cafe) {
    const tags = [];
    if (hasValidInfo(cafe.area)) {
        tags.push(cafe.area.trim());
    }
    if (hasValidInfo(cafe.time_limit)) {
        tags.push(cafe.time_limit.trim());
    }
    if (hasValidInfo(cafe.outlet)) {
        tags.push(cafe.outlet.trim());
    }
    return tags;
}

function getCafeImages(cafe) {
    if (Array.isArray(cafe.images) && cafe.images.length > 0) {
        return [...new Set(cafe.images.filter(Boolean))];
    }
    return cafe.image ? [cafe.image] : [];
}

function updateFavoriteCountBadge() {
    const badge = document.getElementById("navFavCount");
    if (badge) {
        badge.textContent = `(${favorites.length})`;
    }
}

function updateFilterControlsUI() {
    const resetBtn = document.getElementById("resetFiltersBtn");
    const hasActiveFilter =
        currentArea !== "all" ||
        currentKeyword !== "" ||
        currentMood !== "" ||
        onlyUnlimitedTime ||
        onlyHasOutlet;

    if (resetBtn) {
        resetBtn.classList.toggle("show", hasActiveFilter);
    }
}

function renderCafes() {
    const cafeList = document.getElementById("cafeList");
    const resultCountEl = document.getElementById("resultCount");
    if (!cafeList) return;

    const filteredCafes = cafes.filter(cafe => {
        const matchArea =
            currentArea === "all" || cafe.area === currentArea;

        const matchKeyword =
            (cafe.name && cafe.name.includes(currentKeyword)) ||
            (cafe.area && cafe.area.includes(currentKeyword));

        const matchMood =
            currentMood === "" ||
            (Array.isArray(cafe.moods) && cafe.moods.includes(currentMood));

        const matchUnlimited =
            !onlyUnlimitedTime || cafe.time_limit === "不限時";

        const matchOutlet =
            !onlyHasOutlet || cafe.outlet === "有插座";

        return matchArea && matchKeyword && matchMood && matchUnlimited && matchOutlet;
    });

    updateFilterControlsUI();

    if (resultCountEl) {
        const activeNotes = [];
        if (currentArea !== "all") activeNotes.push(currentArea);
        if (currentMood) activeNotes.push(`心情：${currentMood}`);
        if (onlyUnlimitedTime) activeNotes.push("只看不限時");
        if (onlyHasOutlet) activeNotes.push("有插座");
        if (currentKeyword) activeNotes.push(`關鍵字「${currentKeyword}」`);

        const filterSuffix = activeNotes.length > 0
            ? `（篩選條件：${activeNotes.join("、")}）`
            : "";
        resultCountEl.textContent = `找到 ${filteredCafes.length} 間符合條件的咖啡廳${filterSuffix}`;
    }

    if (filteredCafes.length === 0) {
        cafeList.innerHTML = "<p>找不到符合條件的咖啡廳，試著放寬篩選或按「重設篩選」。</p>";
        return;
    }

    cafeList.innerHTML = filteredCafes.map(cafe => {
        const tagsText = getCafeTags(cafe).join("・");

        return `
            <article class="cafe-card" data-id="${cafe.id}">
                <img src="${cafe.image || ""}" alt="${cafe.name || ""}">

                <div class="cafe-info">
                    <p class="cafe-area">${tagsText}</p>

                    <h3>${cafe.name || ""}</h3>

                    <p>${cleanDisplayText(cafe.description || "")}</p>

                    <div class="cafe-actions">
                        <button
                            class="favorite-btn"
                            data-id="${cafe.id}">
                            ${favorites.includes(cafe.id) ? "♥ 已收藏" : "♡ 收藏"}
                        </button>

                        <button
                            class="detail-btn"
                            data-id="${cafe.id}">
                            查看詳情 →
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join("");
}

const filterButtons = document.querySelectorAll(".filter-btn");

filterButtons.forEach(button => {
    button.addEventListener("click", () => {
        filterButtons.forEach(btn => btn.classList.remove("active"));
        button.classList.add("active");

        currentArea = button.dataset.area;
        renderCafes();
    });
});

const toggleUnlimitedBtn = document.getElementById("toggleUnlimitedTime");
if (toggleUnlimitedBtn) {
    toggleUnlimitedBtn.addEventListener("click", () => {
        onlyUnlimitedTime = !onlyUnlimitedTime;
        toggleUnlimitedBtn.classList.toggle("active", onlyUnlimitedTime);
        toggleUnlimitedBtn.setAttribute("aria-pressed", String(onlyUnlimitedTime));
        renderCafes();
    });
}

const toggleOutletBtn = document.getElementById("toggleHasOutlet");
if (toggleOutletBtn) {
    toggleOutletBtn.addEventListener("click", () => {
        onlyHasOutlet = !onlyHasOutlet;
        toggleOutletBtn.classList.toggle("active", onlyHasOutlet);
        toggleOutletBtn.setAttribute("aria-pressed", String(onlyHasOutlet));
        renderCafes();
    });
}

const resetFiltersBtn = document.getElementById("resetFiltersBtn");
if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
        currentArea = "all";
        currentKeyword = "";
        currentMood = "";
        onlyUnlimitedTime = false;
        onlyHasOutlet = false;

        if (searchInput) searchInput.value = "";
        if (clearSearchButton) clearSearchButton.classList.remove("show");

        filterButtons.forEach(btn => {
            btn.classList.toggle("active", btn.dataset.area === "all");
        });

        if (toggleUnlimitedBtn) {
            toggleUnlimitedBtn.classList.remove("active");
            toggleUnlimitedBtn.setAttribute("aria-pressed", "false");
        }
        if (toggleOutletBtn) {
            toggleOutletBtn.classList.remove("active");
            toggleOutletBtn.setAttribute("aria-pressed", "false");
        }

        renderCafes();
    });
}

const searchButton = document.getElementById("searchButton");
const searchInput = document.getElementById("searchInput");
const clearSearchButton = document.getElementById("clearSearchButton");

function syncSearchClearButton() {
    if (!clearSearchButton || !searchInput) return;
    clearSearchButton.classList.toggle("show", searchInput.value.trim().length > 0);
}

if (searchButton && searchInput) {
    searchInput.addEventListener("input", () => {
        syncSearchClearButton();
        if (searchInput.value.trim() === "" && currentKeyword !== "") {
            currentKeyword = "";
            renderCafes();
        }
    });

    searchButton.addEventListener("click", () => {
        currentKeyword = searchInput.value.trim();
        syncSearchClearButton();
        renderCafes();
    });

    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            currentKeyword = searchInput.value.trim();
            syncSearchClearButton();
            renderCafes();
        }
    });
}

if (clearSearchButton && searchInput) {
    clearSearchButton.addEventListener("click", () => {
        searchInput.value = "";
        currentKeyword = "";
        syncSearchClearButton();
        searchInput.focus();
        renderCafes();
    });
}

function toggleFavorite(cafeId) {
    if (favorites.includes(cafeId)) {
        favorites = favorites.filter(id => id !== cafeId);
    } else {
        favorites.push(cafeId);
    }

    localStorage.setItem(
        "cafeFavorites",
        JSON.stringify(favorites)
    );

    updateFavoriteCountBadge();
    renderCafes();
    renderFavorites();
    updateModalFavorite(cafeId);
}

const cafeListEl = document.getElementById("cafeList");
if (cafeListEl) {
    cafeListEl.addEventListener("click", event => {
        const favoriteButton = event.target.closest(".favorite-btn");
        const detailButton = event.target.closest(".detail-btn");
        const card = event.target.closest(".cafe-card");

        if (favoriteButton) {
            toggleFavorite(Number(favoriteButton.dataset.id));
            return;
        }

        if (detailButton) {
            openCafeModal(Number(detailButton.dataset.id));
            return;
        }

        if (card) {
            openCafeModal(Number(card.dataset.id));
        }
    });
}

function renderFavorites() {
    const favoriteList = document.getElementById("favoriteList");
    if (!favoriteList) return;

    const favoriteCafes = cafes.filter(cafe =>
        favorites.includes(cafe.id)
    );

    if (favoriteCafes.length === 0) {
        favoriteList.innerHTML = `
            <div class="fav-empty">
                <p>目前還沒有收藏的咖啡廳，去探索區挑幾間喜歡的店吧 ☕</p>
            </div>
        `;
        return;
    }

    favoriteList.innerHTML = favoriteCafes.map(cafe => {
        const badges = getCafeTags(cafe)
            .map(tag => `<span class="fav-badge">${tag}</span>`)
            .join("");

        return `
            <div class="fav-row" data-id="${cafe.id}">
                <img
                    src="${cafe.image || ""}"
                    alt="${cafe.name || ""}"
                    class="fav-thumb"
                >

                <div class="fav-main">
                    <div class="fav-title-line">
                        <h4 class="fav-name">${cafe.name || ""}</h4>
                        <div class="fav-badges">${badges}</div>
                    </div>
                </div>

                <div class="fav-actions">
                    <button
                        type="button"
                        class="fav-detail-btn"
                        data-id="${cafe.id}"
                    >
                        完整資訊
                    </button>
                    <button
                        type="button"
                        class="fav-remove-btn"
                        data-id="${cafe.id}"
                    >
                        移除
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

const favoriteListEl = document.getElementById("favoriteList");
if (favoriteListEl) {
    favoriteListEl.addEventListener("click", event => {
        const removeButton = event.target.closest(".fav-remove-btn");
        const detailButton = event.target.closest(".fav-detail-btn");
        const row = event.target.closest(".fav-row");

        if (removeButton) {
            event.stopPropagation();
            toggleFavorite(Number(removeButton.dataset.id));
            return;
        }

        if (detailButton) {
            event.stopPropagation();
            openCafeModal(Number(detailButton.dataset.id));
            return;
        }

        if (row) {
            openCafeModal(Number(row.dataset.id));
        }
    });
}

const cafeModal = document.getElementById("cafeModal");
const closeModalButton = document.getElementById("closeModal");

function setModalOptionalRow(spanId, value) {
    const spanEl = document.getElementById(spanId);
    if (!spanEl) return;

    const rowEl = spanEl.closest("p") || spanEl;
    if (hasValidInfo(value)) {
        spanEl.textContent = value.trim();
        rowEl.style.display = "";
    } else {
        spanEl.textContent = "";
        rowEl.style.display = "none";
    }
}

function renderModalGallery(cafe) {
    const modalImage = document.getElementById("modalImage");
    const galleryStrip = document.getElementById("modalGallery");
    const imgs = getCafeImages(cafe);

    if (modalImage) {
        modalImage.src = imgs[0] || "";
        modalImage.alt = cafe.name || "";
    }

    if (!galleryStrip) return;

    if (imgs.length <= 1) {
        galleryStrip.innerHTML = "";
        galleryStrip.style.display = "none";
        return;
    }

    galleryStrip.style.display = "flex";
    galleryStrip.innerHTML = imgs.map((url, idx) => `
        <button
            type="button"
            class="modal-thumb-btn ${idx === 0 ? "active" : ""}"
            data-src="${url}"
            aria-label="查看第 ${idx + 1} 張照片"
        >
            <img src="${url}" alt="${cafe.name || ""} 照片 ${idx + 1}">
        </button>
    `).join("");
}

function renderModalHighlights(cafe) {
    const container = document.getElementById("modalHighlightsSection");
    const listEl = document.getElementById("modalHighlightsList");
    if (!container || !listEl) return;

    const rawHighlights = Array.isArray(cafe.highlights)
        ? cafe.highlights.filter(hasValidInfo).map(t => t.trim())
        : [];
    const highlights = [...new Set(rawHighlights)];

    if (highlights.length === 0) {
        container.style.display = "none";
        listEl.innerHTML = "";
        return;
    }

    container.style.display = "";
    listEl.innerHTML = highlights
        .map(tag => `<span class="modal-chip">${tag}</span>`)
        .join("");
}

function renderModalMenuHighlights(cafe) {
    const container = document.getElementById("modalMenuSection");
    const listEl = document.getElementById("modalMenuList");
    if (!container || !listEl) return;

    const highlightSet = new Set(
        Array.isArray(cafe.highlights) ? cafe.highlights.map(t => t.trim()) : []
    );

    const seenNames = new Set();
    const menuItems = [];

    if (Array.isArray(cafe.menu_highlights)) {
        for (const m of cafe.menu_highlights) {
            if (!m || !hasValidInfo(m.item)) continue;
            const itemName = m.item.trim();
            if (seenNames.has(itemName)) continue;

            const rawNote = hasValidInfo(m.note) ? m.note.trim() : "";
            const cleanNote = (rawNote === "文章提及特色" || rawNote === "內文推薦" || rawNote === itemName)
                ? ""
                : rawNote;

            if (highlightSet.has(itemName) && !cleanNote) continue;

            seenNames.add(itemName);
            menuItems.push({ item: itemName, note: cleanNote });
        }
    }

    if (menuItems.length === 0) {
        container.style.display = "none";
        listEl.innerHTML = "";
        return;
    }

    container.style.display = "";
    listEl.innerHTML = menuItems.map(m => `
        <li class="modal-menu-item">
            <span class="modal-menu-name">${m.item}</span>
        </li>
    `).join("");
}

async function renderModalReviews(cafeId) {
    const listEl = document.getElementById("modalReviewList");
    const countEl = document.getElementById("modalReviewCount");
    if (!listEl) return;

    listEl.innerHTML = `
        <li class="review-empty">留言載入中...</li>
    `;

    try {
        const response = await fetch(`/api/reviews/${cafeId}`);
        if (!response.ok) {
            throw new Error(`HTTP 狀態碼：${response.status}`);
        }

        const reviews = await response.json();

        if (currentModalCafeId !== cafeId) return;

        cafeReviews[String(cafeId)] = reviews;

        if (countEl) {
            countEl.textContent = `(${reviews.length})`;
        }

        if (reviews.length === 0) {
            listEl.innerHTML = `
                <li class="review-empty">
                    還沒有人留下心得，來搶頭香分享這間店的咖啡與座位氛圍吧 ☕
                </li>
            `;
            return;
        }

        listEl.innerHTML = reviews.map(r => `
            <li class="review-item" data-review-id="${r.id}">
                <div class="review-header">
                    <span class="review-author">${escapeHtml(r.author)}</span>
                    <div class="review-meta">
                        <span class="review-time">${escapeHtml(r.createdAt)}</span>
                        <button
                            type="button"
                            class="review-delete-btn"
                            data-review-id="${r.id}"
                        >
                            刪除
                        </button>
                    </div>
                </div>
                <p class="review-text">${escapeHtml(r.text)}</p>
            </li>
        `).join("");
    } catch (error) {
        console.error("載入留言失敗：", error);
        if (currentModalCafeId === cafeId) {
            listEl.innerHTML = `
                <li class="review-empty">留言載入失敗，請稍後再試。</li>
            `;
        }
    }
}

const modalReviewForm = document.getElementById("modalReviewForm");
if (modalReviewForm) {
    modalReviewForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (currentModalCafeId === null) return;

        const cafeId = currentModalCafeId;
        const authorInput = document.getElementById("reviewAuthorInput");
        const textInput = document.getElementById("reviewTextInput");
        if (!textInput) return;

        const text = textInput.value.trim();
        if (!text) return;

        const author = (authorInput && authorInput.value.trim()) || "咖啡控";

        try {
            const response = await fetch(`/api/reviews/${cafeId}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ author, text })
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || "新增留言失敗");
            }

            textInput.value = "";
            await renderModalReviews(cafeId);
        } catch (error) {
            console.error("新增留言失敗：", error);
            alert(error.message || "留言送出失敗，請稍後再試。");
        }
    });
}

const modalReviewListEl = document.getElementById("modalReviewList");
if (modalReviewListEl) {
    modalReviewListEl.addEventListener("click", async event => {
        const delBtn = event.target.closest(".review-delete-btn");
        if (!delBtn || currentModalCafeId === null) return;

        const cafeId = currentModalCafeId;
        const reviewId = Number(delBtn.dataset.reviewId);

        if (!confirm("確定要刪除這則留言嗎？")) return;

        delBtn.disabled = true;

        try {
            const response = await fetch(`/api/reviews/${cafeId}/${reviewId}`, {
                method: "DELETE"
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || "刪除留言失敗");
            }

            await renderModalReviews(cafeId);
        } catch (error) {
            console.error("刪除留言失敗：", error);
            alert(error.message || "刪除留言失敗，請稍後再試。");
            delBtn.disabled = false;
        }
    });
}

const copyAddressBtn = document.getElementById("copyAddressBtn");
if (copyAddressBtn) {
    copyAddressBtn.addEventListener("click", async () => {
        const addressText = document.getElementById("modalAddress")?.textContent.trim() || "";
        if (!addressText) return;

        try {
            await navigator.clipboard.writeText(addressText);
            copyAddressBtn.textContent = "已複製 ✓";
        } catch {
            copyAddressBtn.textContent = addressText;
        }

        setTimeout(() => {
            copyAddressBtn.textContent = "複製地址";
        }, 1600);
    });
}

const modalGalleryEl = document.getElementById("modalGallery");
if (modalGalleryEl) {
    modalGalleryEl.addEventListener("click", event => {
        const btn = event.target.closest(".modal-thumb-btn");
        if (!btn) return;

        const nextSrc = btn.dataset.src;
        const modalImage = document.getElementById("modalImage");
        if (modalImage && nextSrc) {
            modalImage.src = nextSrc;
        }

        modalGalleryEl.querySelectorAll(".modal-thumb-btn").forEach(b => {
            b.classList.toggle("active", b === btn);
        });
    });
}

function openCafeModal(cafeId) {
    const cafe = cafes.find(item => item.id === cafeId);
    if (!cafe || !cafeModal) return;

    currentModalCafeId = cafeId;

    renderModalGallery(cafe);

    document.getElementById("modalArea").textContent = cafe.area || "";
    document.getElementById("modalName").textContent = cafe.name || "";
    document.getElementById("modalDescription").textContent =
        cleanDisplayText(cafe.full_description || cafe.description || "");
    document.getElementById("modalAddress").textContent = cafe.address || "";
    document.getElementById("modalHours").textContent = cafe.hours || "";
    document.getElementById("modalMood").textContent = Array.isArray(cafe.moods)
        ? cafe.moods.join("、")
        : "";

    if (copyAddressBtn) {
        copyAddressBtn.textContent = "複製地址";
    }

    setModalOptionalRow("modalTimeLimit", cafe.time_limit);
    setModalOptionalRow("modalOutlet", cafe.outlet);
    renderModalHighlights(cafe);
    renderModalMenuHighlights(cafe);
    renderModalReviews(cafeId);

    updateModalFavorite(cafeId);

    cafeModal.classList.add("show");
    document.body.style.overflow = "hidden";
}

function closeCafeModal() {
    if (!cafeModal) return;
    cafeModal.classList.remove("show");
    document.body.style.overflow = "";
    currentModalCafeId = null;
}

function updateModalFavorite(cafeId) {
    const button = document.getElementById("modalFavorite");
    if (!button) return;

    if (favorites.includes(cafeId)) {
        button.textContent = "♥ 已收藏";
    } else {
        button.textContent = "♡ 收藏咖啡廳";
    }
}

if (closeModalButton) {
    closeModalButton.addEventListener("click", closeCafeModal);
}

if (cafeModal) {
    cafeModal.addEventListener("click", event => {
        if (event.target === cafeModal) {
            closeCafeModal();
        }
    });
}

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && cafeModal && cafeModal.classList.contains("show")) {
        closeCafeModal();
    }
});

const modalFavoriteBtn = document.getElementById("modalFavorite");
if (modalFavoriteBtn) {
    modalFavoriteBtn.addEventListener("click", () => {
        if (currentModalCafeId !== null) {
            toggleFavorite(currentModalCafeId);
        }
    });
}

const moodCards = document.querySelectorAll(".mood-card");

moodCards.forEach(card => {
    card.addEventListener("click", () => {
        const heading = card.querySelector("h3");
        currentMood = heading ? heading.textContent.trim() : "";
        currentArea = "all";
        currentKeyword = "";

        if (searchInput) {
            searchInput.value = "";
        }
        syncSearchClearButton();

        filterButtons.forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.area === "all"
            );
        });

        renderCafes();

        const exploreSection = document.getElementById("explore");
        if (exploreSection) {
            exploreSection.scrollIntoView({
                behavior: "smooth"
            });
        }
    });
});

const backToTopBtn = document.getElementById("backToTopBtn");
if (backToTopBtn) {
    window.addEventListener("scroll", () => {
        backToTopBtn.classList.toggle("show", window.scrollY > 400);
    });

    backToTopBtn.addEventListener("click", () => {
        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    });
}

async function initCafes() {
    const cafeList = document.getElementById("cafeList");
    updateFavoriteCountBadge();
    try {
        const response = await fetch("./data/cafes.json");
        if (!response.ok) {
            throw new Error(`HTTP 狀態碼：${response.status}`);
        }
        cafes = await response.json();
        renderCafes();
        renderFavorites();
    } catch (error) {
        console.error("載入 cafes.json 失敗：", error);
        if (cafeList) {
            cafeList.innerHTML =
                "<p>無法載入咖啡廳資料，請確認已透過本機伺服器開啟網頁。</p>";
        }
    }
}

initCafes();

/* =========================================
   AI COFFEE MOOD｜咖啡人格測驗
========================================= */

(() => {
    const startBtn = document.getElementById("startQuizBtn");
    const quizEl = document.getElementById("coffeeQuiz");
    const resultEl = document.getElementById("coffeeResult");
    const introEl = document.querySelector(".ai-mood-intro");

    if (!startBtn || !quizEl || !resultEl) return;

    // 四種咖啡人格
    const personalities = {
        latte: {
            name: "溫柔拿鐵 Latte",
            emoji: "🥛",
            description: "溫柔、細膩，喜歡舒服自在的生活步調。"
        },
        espresso: {
            name: "濃縮美式 Espresso",
            emoji: "☕",
            description: "獨立、有想法，喜歡直接而有效率的生活。"
        },
        pour: {
            name: "手沖咖啡 Pour Over",
            emoji: "🫖",
            description: "細心、有自己的節奏，享受生活中的小細節。"
        },
        mocha: {
            name: "甜蜜摩卡 Mocha",
            emoji: "🍫",
            description: "活潑、感性，喜歡新鮮有趣又充滿溫度的體驗。"
        }
    };

    // 六道情境題
    const questions = [
        {
            question: "1. 終於迎來一個沒有行程的假日，你會？",
            options: [
                { text: "待在家裡，享受自己的小世界", type: "pour" },
                { text: "找朋友出去走走、聊聊天", type: "mocha" },
                { text: "找個舒服的地方放空", type: "latte" },
                { text: "安排想做的事，好好利用時間", type: "espresso" }
            ]
        },
        {
            question: "2. 當你遇到壓力時，通常會？",
            options: [
                { text: "找信任的人聊聊", type: "latte" },
                { text: "自己消化，想辦法解決", type: "espresso" },
                { text: "安靜待著，整理自己的思緒", type: "pour" },
                { text: "做點開心的事轉換心情", type: "mocha" }
            ]
        },
        {
            question: "3. 你最喜歡哪一種咖啡廳氛圍？",
            options: [
                { text: "溫暖舒適，有柔和燈光", type: "latte" },
                { text: "簡約俐落，有自己的風格", type: "espresso" },
                { text: "安靜有質感，適合獨處", type: "pour" },
                { text: "可愛有趣，適合拍照分享", type: "mocha" }
            ]
        },
        {
            question: "4. 如果有一個下午可以自由安排，你想？",
            options: [
                { text: "和喜歡的人一起度過", type: "latte" },
                { text: "完成一直想做的事情", type: "espresso" },
                { text: "一個人看書、聽音樂", type: "pour" },
                { text: "探索沒去過的地方", type: "mocha" }
            ]
        },
        {
            question: "5. 朋友通常怎麼形容你？",
            options: [
                { text: "溫柔、好相處", type: "latte" },
                { text: "有主見、很有個性", type: "espresso" },
                { text: "慢熟、細心、想很多", type: "pour" },
                { text: "活潑、有趣、充滿好奇心", type: "mocha" }
            ]
        },
        {
            question: "6. 你希望今天的自己擁有什麼樣的時光？",
            options: [
                { text: "被療癒、好好放鬆", type: "latte" },
                { text: "充滿行動力，完成目標", type: "espresso" },
                { text: "安靜自在，享受獨處", type: "pour" },
                { text: "有趣又充滿驚喜", type: "mocha" }
            ]
        }
    ];

    let currentQuestion = 0;
    let answers = [];

    // 開始測驗
    startBtn.addEventListener("click", () => {
        currentQuestion = 0;
        answers = [];

        resultEl.hidden = true;
        quizEl.hidden = false;

        if (introEl) introEl.hidden = true;

        renderQuestion();

        quizEl.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    });

    // 顯示題目
    function renderQuestion() {
        const question = questions[currentQuestion];
        const progress = ((currentQuestion + 1) / questions.length) * 100;

        quizEl.innerHTML = `
            <div class="quiz-progress">
                <div class="quiz-progress-bar" style="width:${progress}%"></div>
            </div>

            <p class="quiz-question-number">
                QUESTION ${currentQuestion + 1} / ${questions.length}
            </p>

            <h3 class="quiz-question">${question.question}</h3>

            <div class="quiz-options">
                ${question.options.map((option, index) => `
                    <button
                        type="button"
                        class="quiz-option ${answers[currentQuestion] === index ? "selected" : ""}"
                        data-index="${index}"
                    >
                        ${option.text}
                    </button>
                `).join("")}
            </div>

            <div class="quiz-navigation">
                <button
                    type="button"
                    id="prevQuestionBtn"
                    ${currentQuestion === 0 ? "disabled" : ""}
                >
                    上一題
                </button>

                <button
                    type="button"
                    id="nextQuestionBtn"
                    ${answers[currentQuestion] === undefined ? "disabled" : ""}
                >
                    ${currentQuestion === questions.length - 1 ? "查看我的人格" : "下一題"}
                </button>
            </div>
        `;

        quizEl.querySelectorAll(".quiz-option").forEach(button => {
            button.addEventListener("click", () => {
                answers[currentQuestion] = Number(button.dataset.index);
                renderQuestion();
            });
        });

        document.getElementById("prevQuestionBtn").addEventListener("click", () => {
            if (currentQuestion > 0) {
                currentQuestion--;
                renderQuestion();
            }
        });

        document.getElementById("nextQuestionBtn").addEventListener("click", () => {
            if (answers[currentQuestion] === undefined) return;

            if (currentQuestion < questions.length - 1) {
                currentQuestion++;
                renderQuestion();
            } else {
                generateResult();
            }
        });
    }

    // 計算咖啡人格
    function calculatePersonality() {
        const scores = {
            latte: 0,
            espresso: 0,
            pour: 0,
            mocha: 0
        };

        answers.forEach((answerIndex, questionIndex) => {
            const type = questions[questionIndex].options[answerIndex].type;
            scores[type]++;
        });

        const highestScore = Math.max(...Object.values(scores));

        // 同分時以作答順序決定，確保每次結果穩定
        const winner = answers
            .map((answerIndex, questionIndex) => ({
                type: questions[questionIndex].options[answerIndex].type,
                score: scores[questions[questionIndex].options[answerIndex].type]
            }))
            .find(item => item.score === highestScore).type;

        return personalities[winner];
    }

    // 呼叫 Gemini 產生分析
    async function generateResult() {
        const personality = calculatePersonality();

        quizEl.hidden = true;
        resultEl.hidden = false;

        resultEl.innerHTML = `
            <div class="ai-loading">
                正在分析你的咖啡人格，為你準備專屬午後...
            </div>
        `;

        resultEl.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        const answerSummary = answers.map((answerIndex, index) => {
            return `${questions[index].question}\n${questions[index].options[answerIndex].text}`;
        }).join("\n\n");

        const message = `
使用者完成了 Cafe Mood 的六題咖啡人格測驗。

測驗計算出的主要人格是：${personality.name}
人格特質：${personality.description}

使用者的作答：
${answerSummary}

請根據以上資料，完成以下內容：
1. 用有趣、自然的繁體中文介紹這個咖啡人格。
2. 分析使用者的個性與生活偏好。
3. 從提供的台北咖啡廳資料中，推薦最多三間適合的咖啡廳，說明推薦原因。
4. 安排一個適合這個人格的午後咖啡行程。

請勿推薦資料以外的咖啡廳，也不要編造地址、營業時間或店家特色。
請使用清楚的小標題，語氣溫暖、有趣，不要太制式。
        `;

        try {
            const response = await fetch("/api/ai-recommend", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ message })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "AI 分析失敗，請稍後再試。");
            }

            resultEl.innerHTML = `
                <p class="ai-mood-label">YOUR COFFEE PERSONALITY</p>
                <h2>${personality.emoji} ${personality.name}</h2>
                <p>${personality.description}</p>

                <div class="coffee-result-card">
                    <div class="ai-result-text"></div>
                </div>

                <div class="coffee-result-actions">
                    <button type="button" id="retryQuizBtn">
                        再測驗一次
                    </button>
                </div>
            `;

            // 使用 textContent 顯示 AI 回覆，避免直接插入未驗證的 HTML
            const aiText = resultEl.querySelector(".ai-result-text");
            aiText.textContent = data.reply || "目前沒有取得分析結果，請稍後再試。";

            aiText.style.whiteSpace = "pre-wrap";
            aiText.style.lineHeight = "2";

            document.getElementById("retryQuizBtn").addEventListener("click", () => {
                resultEl.hidden = true;
                quizEl.hidden = true;
                if (introEl) introEl.hidden = false;

                startBtn.scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
            });

        } catch (error) {
            console.error("AI 咖啡人格分析失敗：", error);

            resultEl.innerHTML = `
                <h2>分析暫時出了點問題 ☕</h2>
                <p>${error.message}</p>
                <div class="coffee-result-actions">
                    <button type="button" id="retryQuizBtn">重新分析</button>
                </div>
            `;

            document.getElementById("retryQuizBtn").addEventListener("click", generateResult);
        }
    }
})();