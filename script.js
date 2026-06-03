const uploadInput = document.getElementById("soundUpload");
const soundboard = document.getElementById("soundboard");

const musicUpload = document.getElementById("musicUpload");
const musicPlayer = document.getElementById("musicPlayer");
const musicLoop = document.getElementById("musicLoop");
const musicName = document.getElementById("musicName");

const uploadZone = document.getElementById("uploadZone");
const uploadBtn = document.getElementById("uploadBtn");
let db;

/* STATE */
let currentAudio = null;
let currentButton = null;
let musicWasPlayingBeforeSound = false;

/* ==========================
   DB
========================== */

const dbRequest = indexedDB.open("MySoundboardDB", 3);

dbRequest.onupgradeneeded = (event) => {
    db = event.target.result;

    if (!db.objectStoreNames.contains("sounds")) {
        db.createObjectStore("sounds", { keyPath: "id", autoIncrement: true });
    }

    if (!db.objectStoreNames.contains("music")) {
        db.createObjectStore("music", { keyPath: "id" });
    }
};

dbRequest.onsuccess = (event) => {
    db = event.target.result;
    loadSounds();
    loadMusic();
};

dbRequest.onerror = () => console.error("IndexedDB error");

/* ==========================
   MUSIC SAVE + LOAD
========================== */

musicUpload.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const buffer = await file.arrayBuffer();

    const tx = db.transaction(["music"], "readwrite");
    tx.objectStore("music").put({
        id: 1,
        name: file.name,
        data: buffer,
        type: file.type
    });

    musicName.textContent = file.name;

    const blob = new Blob([buffer], { type: file.type });
    musicPlayer.src = URL.createObjectURL(blob);

    musicPlayer.play().catch(() => {});
});

musicLoop.addEventListener("change", () => {
    musicPlayer.loop = musicLoop.checked;
});

musicPlayer.addEventListener("play", () => {
    if (currentAudio) {
        stopCurrentSound();
    }
});


function loadMusic() {
    const tx = db.transaction(["music"], "readonly");
    const store = tx.objectStore("music");

    const req = store.get(1);

    req.onsuccess = () => {
        const data = req.result;
        if (!data) return;

        const blob = new Blob([data.data], { type: data.type });

        musicPlayer.src = URL.createObjectURL(blob);
        musicName.textContent = data.name;
        musicPlayer.load();
    };
}

/* ==========================
   SOUND UPLOAD
========================== */

uploadInput.addEventListener("change", (e) => {
    for (const file of e.target.files) {
        saveSound(file);
    }
    uploadInput.value = "";
});

function saveSound(file) {
    const tx = db.transaction(["sounds"], "readonly");
    const store = tx.objectStore("sounds");

    const req = store.getAll();

    req.onsuccess = () => {
        const exists = req.result.some(sound =>
            sound.name === file.name &&
            sound.file.size === file.size
        );

        if (exists) {
            showToast(`"${file.name}" already exists`);
            return;
        }

        const writeTx = db.transaction(["sounds"], "readwrite");

        writeTx.objectStore("sounds").add({
            name: file.name,
            file
        }).onsuccess = (e) => {
            createSoundCard(file, e.target.result);
            updateEmptyState();
        };
    };
}

function loadSounds() {
    const tx = db.transaction(["sounds"], "readonly");
    const store = tx.objectStore("sounds");

    const req = store.getAll();

    req.onsuccess = () => {
        soundboard.innerHTML = "";

        req.result.forEach(s => createSoundCard(s.file, s.id));

        updateEmptyState();
    };
}

/* ==========================
   HELPERS
========================== */

function setPlay(btn) {
    btn.textContent = "▶ Play";
    btn.classList.remove("pause-state");
}

function setPause(btn) {
    btn.textContent = "⏸ Pause";
    btn.classList.add("pause-state");
}

function stopCurrentSound() {
    if (!currentAudio) return;

    currentAudio.pause();
    currentAudio.currentTime = 0;

    if (currentButton) setPlay(currentButton);

    if (musicWasPlayingBeforeSound) {
        musicPlayer.play().catch(() => {});
        musicWasPlayingBeforeSound = false;
    }

    currentAudio = null;
    currentButton = null;
}

function showToast(message) {
    const toast = document.getElementById("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toast.hideTimer);

    toast.hideTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2000);
}

function showConfirm(message, onConfirm) {
    const modal = document.getElementById("confirmModal");

    document.getElementById("confirmText").textContent = message;

    modal.classList.add("show");

    document.getElementById("confirmCancel").onclick = () => {
        modal.classList.remove("show");
    };

    document.getElementById("confirmDelete").onclick = () => {
        modal.classList.remove("show");
        onConfirm();
    };
}

/* ==========================
   SOUND CARD
========================== */

function createSoundCard(file, id) {
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);

    const card = document.createElement("div");
    card.className = "sound-card";

    const title = document.createElement("div");
    title.className = "sound-name";
    title.textContent = file.name;

    const duration = document.createElement("div");
    duration.className = "sound-duration";

    audio.addEventListener("loadedmetadata", () => {
        const mins = Math.floor(audio.duration / 60);
        const secs = Math.floor(audio.duration % 60);

        duration.textContent =
            `${mins}:${secs.toString().padStart(2, "0")}`;
    });

    const row = document.createElement("div");
    row.className = "button-row";

    const playBtn = document.createElement("button");
    playBtn.className = "play-btn";
    playBtn.textContent = "▶ Play";

    playBtn.onclick = () => {
        if (audio.paused) {
            if (currentAudio && currentAudio !== audio) {
                stopCurrentSound();
            }

            if (!musicPlayer.paused) {
                musicWasPlayingBeforeSound = true;
                musicPlayer.pause();
            } else {
                musicWasPlayingBeforeSound = false;
            }

            audio.currentTime = 0;
            audio.play();

            currentAudio = audio;
            currentButton = playBtn;

            setPause(playBtn);
        } else {
            audio.pause();
            setPlay(playBtn);

            if (musicWasPlayingBeforeSound) {
                musicPlayer.play().catch(() => {});
                musicWasPlayingBeforeSound = false;
            }

            currentAudio = null;
            currentButton = null;
        }
    };

    audio.addEventListener("ended", () => {
        setPlay(playBtn);

        if (currentAudio === audio) {
            currentAudio = null;
            currentButton = null;
        }

        if (musicWasPlayingBeforeSound) {
            musicPlayer.play().catch(() => {});
            musicWasPlayingBeforeSound = false;
        }
    });

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "🗑 Delete";

    del.onclick = () => {
        showConfirm(`Delete "${file.name}"?`, () => {
            if (currentAudio === audio) stopCurrentSound();

            const tx = db.transaction(["sounds"], "readwrite");
            tx.objectStore("sounds").delete(id);

            audio.pause();
            URL.revokeObjectURL(url);

            card.remove();

            updateEmptyState();

            showToast("Sound deleted");
        });
    };

    row.appendChild(playBtn);
    row.appendChild(del);

    card.appendChild(title);
    card.appendChild(duration);
    card.appendChild(row);

    soundboard.appendChild(card);
}

function updateEmptyState() {
    const emptyState = document.getElementById("emptyState");

    if (!emptyState) return;

    const cards = soundboard.querySelectorAll(".sound-card");

    emptyState.style.display = cards.length ? "none" : "flex";
}

/* ==========================
   DRAG & DROP UPLOAD
========================== */

document.addEventListener("dragover", (e) => {
    e.preventDefault();

    if (uploadZone) {
        uploadZone.classList.add("drag-over");
    }
});

document.addEventListener("dragleave", (e) => {
    if (
        uploadZone &&
        e.clientX === 0 &&
        e.clientY === 0
    ) {
        uploadZone.classList.remove("drag-over");
    }
});

document.addEventListener("drop", (e) => {
    e.preventDefault();

    if (uploadZone) {
        uploadZone.classList.remove("drag-over");
    }

    for (const file of e.dataTransfer.files) {
        if (file.type.startsWith("audio/")) {
            saveSound(file);
        }
    }
});

uploadBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    uploadInput.click();
});
