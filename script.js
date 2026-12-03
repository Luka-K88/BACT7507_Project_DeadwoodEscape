
"use strict";

const $ = (id) => document.getElementById(id);

const REQUIRED_KILLS = 25;
const MAX_HEALTH = 6;

const realms = {
    1: {
        id: 1,
        name: "Emerald Forest",
        image: "forest_map_1.png",
        path: "map1/index.html"
    },

    2: {
        id: 2,
        name: "Mystic Dungeon",
        image: "world_map_1.png",
        path: "map2/index.html"
    }
};

const defaultSettings = {
    volume: 60,
    brightness: 100,
    soundEnabled: true,
    effectsEnabled: true
};

const defaultRecords = {
    bestScore: 0,
    totalBattles: 0,
    victories: 0,
    defeats: 0,
    totalKills: 0,
    longestSurvival: 0,
    lastRealm: null,

    realmBestScores: {
        1: 0,
        2: 0
    }
};

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);

        return value
            ? JSON.parse(value)
            : fallback;

    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(
            key,
            JSON.stringify(value)
        );

    } catch {
        console.warn("Storage unavailable");
    }
}

let settings = {
    ...defaultSettings,
    ...readStorage("deadwood_settings", {})
};

let records = {
    ...defaultRecords,
    ...readStorage("deadwood_records", {})
};

records.realmBestScores = {
    ...defaultRecords.realmBestScores,
    ...records.realmBestScores
};

let selectedMap = null;
let currentMap = null;
let currentScreen = "intro";

let gameRunning = false;
let gameFinished = false;
let gamePaused = false;

let battleStartedAt = 0;
let battleEndedAt = 0;

let currentKills = 0;
let currentHealth = MAX_HEALTH;

let introTimer = null;
let storyTimer = null;
let loadingTimer = null;
let notificationTimer = null;
let focusTimer = null;

let audioContext = null;
let launchToken = 0;

const story = `Long ago, beyond the forgotten mountains, two ancient realms stood protected by powerful guardians.

But darkness awakened beneath the land, corrupting the forests and filling the underground chambers with dangerous creatures.

You are the last warrior brave enough to enter these forgotten worlds.

Explore mysterious lands, uncover hidden secrets, survive the darkness and defeat 25 enemies.

Your destiny awaits.

Will you escape Deadwood... or become part of its legend?`;

document.addEventListener(
    "DOMContentLoaded",
    initializeApp
);

function initializeApp() {
    applySettings();
    initializeSettings();
    initializeButtons();
    updateContinueButton();
    startIntro();
}

function initializeButtons() {
    document.addEventListener("click", (event) => {
        const button = event.target.closest("button");

        if (button && !button.disabled) {
            playSound("click");
        }
    });
}

function openScreen(screenId) {
    const target = $(screenId);

    if (!target) {
        return;
    }

    clearInterval(introTimer);
    clearInterval(storyTimer);

    document.querySelectorAll(".screen").forEach((screen) => {
        screen.classList.remove("active");
    });

    target.classList.add("active");
    target.scrollTop = 0;

    currentScreen = screenId;

    if (screenId === "story") {
        startStory();
    }

    if (screenId === "menu") {
        updateContinueButton();
        changeEnvironment(1);
    }

    if (screenId === "maps") {
        updateMapSelection();

        if (selectedMap) {
            changeEnvironment(selectedMap);
        }
    }

    if (screenId === "settings") {
        refreshSettings();
    }
}

function startIntro() {
    clearInterval(introTimer);

    let progress = 0;

    $("introBar").style.width = "0%";

    introTimer = setInterval(() => {
        progress += 1.5;

        $("introBar").style.width =
            Math.min(progress, 100) + "%";

        if (progress >= 100) {
            clearInterval(introTimer);

            if (currentScreen === "intro") {
                openScreen("story");
            }
        }

    }, 45);
}

function startStory() {
    clearInterval(storyTimer);

    const storyElement = $("storyText");

    storyElement.textContent = "";

    if (!settings.effectsEnabled) {
        storyElement.textContent = story;
        return;
    }

    let index = 0;

    storyTimer = setInterval(() => {
        index += 3;

        storyElement.textContent =
            story.slice(0, index);

        if (index >= story.length) {
            clearInterval(storyTimer);
        }

    }, 22);
}

function createParticles() {
    const container = $("particles");

    container.innerHTML = "";

    if (!settings.effectsEnabled) {
        return;
    }

    for (let i = 0; i < 45; i++) {
        const particle =
            document.createElement("div");

        particle.className = "particle";

        const size =
            Math.random() * 4 + 1;

        particle.style.width =
            size + "px";

        particle.style.height =
            size + "px";

        particle.style.left =
            Math.random() * 100 + "%";

        particle.style.animationDuration =
            Math.random() * 12 + 8 + "s";

        particle.style.animationDelay =
            -Math.random() * 20 + "s";

        container.appendChild(particle);
    }
}

function changeEnvironment(mapId) {
    const realm = realms[mapId];

    if (!realm) {
        return;
    }

    $("environment").style.backgroundImage =
        `url("${realm.image}")`;

    applyBrightness();
}

function selectMap(mapId) {
    mapId = Number(mapId);

    if (!realms[mapId]) {
        return;
    }

    selectedMap = mapId;

    updateMapSelection();
    changeEnvironment(mapId);

    showNotification(
        realms[mapId].name + " selected",
        "success"
    );
}

function updateMapSelection() {
    $("forestCard").classList.toggle(
        "selected",
        selectedMap === 1
    );

    $("dungeonCard").classList.toggle(
        "selected",
        selectedMap === 2
    );

    $("forestCard").setAttribute(
        "aria-pressed",
        String(selectedMap === 1)
    );

    $("dungeonCard").setAttribute(
        "aria-pressed",
        String(selectedMap === 2)
    );

    if (selectedMap && realms[selectedMap]) {
        $("selectedRealm").textContent =
            realms[selectedMap].name;

        $("launchButton").disabled = false;

    } else {
        $("selectedRealm").textContent =
            "Choose a realm";

        $("launchButton").disabled = true;
    }
}

function updateContinueButton() {
    $("continueButton").disabled =
        !realms[records.lastRealm];
}

function continueGame() {
    if (!realms[records.lastRealm]) {
        openScreen("maps");

        showNotification(
            "Select your first realm.",
            "error"
        );

        return;
    }

    selectedMap =
        Number(records.lastRealm);

    launchGame();
}

function launchGame() {
    if (!selectedMap || !realms[selectedMap]) {
        showNotification(
            "Please select a realm first.",
            "error"
        );

        return;
    }

    stopGame();

    currentMap = selectedMap;

    const realm = realms[currentMap];

    const token = ++launchToken;

    gameRunning = false;
    gameFinished = false;
    gamePaused = false;

    currentKills = 0;
    currentHealth = MAX_HEALTH;

    battleStartedAt = 0;
    battleEndedAt = 0;

    records.lastRealm = currentMap;

    saveRecords();

    $("loadingRealm").textContent =
        realm.name;

    $("playingRealm").textContent =
        realm.name;

    $("loadingMessage").textContent =
        "Preparing your adventure...";

    $("gameProgress").style.width =
        "0%";

    $("loadingPercent").textContent =
        "0%";

    hidePauseMenu();

    changeEnvironment(currentMap);

    $("loading").style.backgroundImage =
        `radial-gradient(
            ellipse at 50% 40%,
            rgba(48, 77, 46, 0.3),
            transparent 55%
        ),
        linear-gradient(
            rgba(3, 10, 6, 0.85),
            rgba(3, 10, 6, 0.98)
        ),
        url("${realm.image}")`;

    openScreen("loading");

    let progress = 0;

    const messages = [
        "Awakening the ancient realm...",
        "Preparing the environment...",
        "Summoning the guardians...",
        "Discovering hidden secrets...",
        "Preparing your warrior...",
        "Your adventure awaits..."
    ];

    loadingTimer = setInterval(() => {
        if (token !== launchToken) {
            clearInterval(loadingTimer);
            return;
        }

        progress += 4;

        progress = Math.min(
            progress,
            100
        );

        $("gameProgress").style.width =
            progress + "%";

        $("loadingPercent").textContent =
            progress + "%";

        const messageIndex = Math.min(
            Math.floor(progress / 17),
            messages.length - 1
        );

        $("loadingMessage").textContent =
            messages[messageIndex];

        if (progress >= 100) {
            clearInterval(loadingTimer);

            beginBattle(token);
        }

    }, 80);
}

function beginBattle(token) {
    if (
        token !== launchToken ||
        gameFinished
    ) {
        return;
    }

    const realm = realms[currentMap];

    const frame = $("gameFrame");

    gameRunning = true;
    gameFinished = false;
    gamePaused = false;

    currentKills = 0;
    currentHealth = MAX_HEALTH;

    openScreen("game");

    frame.style.pointerEvents = "auto";

    frame.onload = () => {
        if (
            token !== launchToken ||
            gameFinished ||
            currentScreen !== "game"
        ) {
            return;
        }

        if (
            frame.contentDocument &&
            frame.contentDocument.URL === "about:blank"
        ) {
            return;
        }

        battleStartedAt = performance.now();

        focusGame();

        frame.onload = null;
    };

    requestAnimationFrame(() => {
        if (token !== launchToken) {
            return;
        }

        frame.src = realm.path;

        battleStartedAt = performance.now();
    });

    playSound("start");
}

function focusGame() {
    if (
        currentScreen !== "game" ||
        !gameRunning ||
        gameFinished ||
        gamePaused
    ) {
        return;
    }

    const frame = $("gameFrame");

    if (!frame) {
        return;
    }

    frame.focus();

    try {
        if (frame.contentWindow) {
            frame.contentWindow.focus();
        }

        const canvas =
            frame.contentDocument?.querySelector("canvas");

        if (canvas) {
            canvas.focus({
                preventScroll: true
            });
        }

    } catch (error) {
        console.warn(
            "Game focus unavailable:",
            error
        );
    }
}

window.addEventListener("message", (event) => {
    const frame = $("gameFrame");

    if (!frame) {
        return;
    }

    if (event.source !== frame.contentWindow) {
        return;
    }

    if (
        location.protocol !== "file:" &&
        event.origin !== location.origin
    ) {
        return;
    }

    let data = event.data;

    if (typeof data === "string") {
        try {
            data = JSON.parse(data);

        } catch {
            return;
        }
    }

    if (
        !data ||
        typeof data !== "object"
    ) {
        return;
    }

    if (
        !gameRunning ||
        gameFinished ||
        currentScreen !== "game"
    ) {
        return;
    }

    if (
        data.map !== undefined &&
        Number(data.map) !== currentMap
    ) {
        return;
    }

    switch (data.type) {

        case "game_started":

            battleStartedAt =
                performance.now();

            break;

        case "enemy_killed":

            currentKills = safeNumber(
                data.kills,
                currentKills,
                0,
                REQUIRED_KILLS
            );

            break;

        case "health_update":

            currentHealth = safeNumber(
                data.health,
                currentHealth,
                0,
                MAX_HEALTH
            );

            break;

        case "game_win":

            finishBattle(
                "game_win",
                data
            );

            break;

        case "game_over":

            finishBattle(
                "game_over",
                data
            );

            break;

        case "game_menu":

            pauseGame();

            break;
    }
});

function safeNumber(
    value,
    fallback,
    minimum,
    maximum
) {
    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return fallback;
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return fallback;
    }

    return Math.max(
        minimum,
        Math.min(
            maximum,
            Math.floor(number)
        )
    );
}

function finishBattle(type, data = {}) {
    if (gameFinished || !gameRunning) {
        return;
    }

    gameFinished = true;
    gameRunning = false;
    gamePaused = false;

    battleEndedAt =
        performance.now();

    clearInterval(loadingTimer);
    clearTimeout(focusTimer);

    const victory =
        type === "game_win";

    currentKills = safeNumber(
        data.kills,
        victory ? REQUIRED_KILLS : currentKills,
        0,
        REQUIRED_KILLS
    );

    currentHealth = safeNumber(
        data.health,
        victory ? currentHealth : 0,
        0,
        MAX_HEALTH
    );

    if (victory) {
        currentKills = REQUIRED_KILLS;

    } else {
        currentHealth = 0;
    }

    let survivalTime = 0;

    if (battleStartedAt > 0) {
        survivalTime = Math.max(
            0,
            Math.floor(
                (battleEndedAt - battleStartedAt) / 1000
            )
        );
    }

    if (
        data.survival_time !== undefined &&
        data.survival_time !== null &&
        Number.isFinite(
            Number(data.survival_time)
        )
    ) {
        survivalTime = Math.max(
            0,
            Math.floor(
                Number(data.survival_time)
            )
        );
    }

    const score = calculateScore(
        currentKills,
        currentHealth,
        victory
    );

    const completion = Math.round(
        currentKills / REQUIRED_KILLS * 100
    );

    const remainingEnemies = Math.max(
        0,
        REQUIRED_KILLS - currentKills
    );

    const rank = calculateRank(
        currentKills,
        victory,
        currentHealth
    );

    const previousBest =
        records.bestScore;

    const newRecord =
        score > previousBest;

    records.totalBattles += 1;

    records.totalKills += currentKills;

    if (victory) {
        records.victories += 1;

    } else {
        records.defeats += 1;
    }

    records.bestScore = Math.max(
        records.bestScore,
        score
    );

    records.longestSurvival = Math.max(
        records.longestSurvival,
        survivalTime
    );

    records.realmBestScores[currentMap] =
        Math.max(
            records.realmBestScores[currentMap] || 0,
            score
        );

    records.lastRealm = currentMap;

    saveRecords();

    const result = {
        victory,
        kills: currentKills,
        health: currentHealth,
        survivalTime,
        score,
        completion,
        remainingEnemies,
        rank,
        newRecord,
        bestScore: records.bestScore,
        totalBattles: records.totalBattles,
        realm: currentMap
    };

    writeStorage(
        "deadwood_last_result",
        result
    );

    hidePauseMenu();

    unloadGameFrame();

    showResults(result);

    if (victory) {
        playSound("victory");

    } else {
        playSound("defeat");
    }
}

function calculateScore(
    kills,
    health,
    victory
) {
    let score = kills * 100;

    if (victory) {
        score += 500;
        score += health * 100;
    }

    return score;
}

function calculateRank(
    kills,
    victory,
    health
) {
    if (
        victory &&
        health === MAX_HEALTH
    ) {
        return "IMMORTAL";
    }

    if (victory) {
        return "LEGEND";
    }

    if (kills >= 20) {
        return "CHAMPION";
    }

    if (kills >= 15) {
        return "WARRIOR";
    }

    if (kills >= 10) {
        return "HUNTER";
    }

    if (kills >= 5) {
        return "EXPLORER";
    }

    return "NOVICE";
}

function showResults(result) {
    const resultScreen =
        $("results");

    const realm =
        realms[result.realm];

    resultScreen.classList.remove(
        "victory",
        "defeat"
    );

    resultScreen.classList.add(
        result.victory
            ? "victory"
            : "defeat"
    );

    const background =
        resultScreen.querySelector(
            ".result-background"
        );

    background.style.backgroundImage =
        `url("${realm.image}")`;

    if (result.victory) {
        $("resultIcon").textContent =
            "🏆";

        $("resultStatus").textContent =
            "MISSION ACCOMPLISHED";

        $("resultTitle").textContent =
            "VICTORY";

        $("resultDescription").textContent =
            "You conquered the realm and defeated all 25 enemies. Your courage will be remembered throughout Deadwood.";

        $("resultReplayText").textContent =
            "PLAY AGAIN";

    } else {
        $("resultIcon").textContent =
            "☠";

        $("resultStatus").textContent =
            "MISSION FAILED";

        $("resultTitle").textContent =
            "DEFEAT";

        $("resultDescription").textContent =
            "Your warrior has fallen, but your legend is not over. Rise again, return stronger and conquer the darkness.";

        $("resultReplayText").textContent =
            "TRY AGAIN";
    }

    $("resultRealm").textContent =
        realm.name;

    $("resultKills").textContent =
        result.kills + "/" + REQUIRED_KILLS;

    $("resultTime").textContent =
        formatTime(result.survivalTime);

    $("resultHealth").textContent =
        result.health + "/" + MAX_HEALTH;

    $("resultScore").textContent =
        result.score.toLocaleString();

    $("resultBestScore").textContent =
        result.bestScore.toLocaleString();

    $("resultCompletion").textContent =
        result.completion + "%";

    $("resultRemaining").textContent =
        result.remainingEnemies;

    $("resultRank").textContent =
        result.rank;

    $("resultBattles").textContent =
        result.totalBattles;

    $("resultProgressText").textContent =
        result.kills + " / " + REQUIRED_KILLS;

    $("resultRecord").hidden =
        !result.newRecord;

    $("resultProgressBar").style.width =
        "0%";

    openScreen("results");

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            $("resultProgressBar").style.width =
                result.completion + "%";
        });
    });

    animateNumber(
        $("resultScore"),
        result.score,
        1000
    );

    animateNumber(
        $("resultBestScore"),
        result.bestScore,
        1200
    );

    if (result.newRecord) {
        setTimeout(() => {
            if (currentScreen === "results") {
                showNotification(
                    "New personal best score!",
                    "success"
                );
            }

        }, 900);
    }
}

function animateNumber(
    element,
    target,
    duration
) {
    if (!settings.effectsEnabled) {
        element.textContent =
            target.toLocaleString();

        return;
    }

    const startedAt =
        performance.now();

    function update(now) {
        if (currentScreen !== "results") {
            return;
        }

        const progress = Math.min(
            (now - startedAt) / duration,
            1
        );

        const eased =
            1 - Math.pow(1 - progress, 3);

        element.textContent =
            Math.floor(
                target * eased
            ).toLocaleString();

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

function formatTime(totalSeconds) {
    totalSeconds = Math.max(
        0,
        Math.floor(totalSeconds)
    );

    const hours = Math.floor(
        totalSeconds / 3600
    );

    const minutes = Math.floor(
        (totalSeconds % 3600) / 60
    );

    const seconds =
        totalSeconds % 60;

    const formattedMinutes =
        String(minutes).padStart(2, "0");

    const formattedSeconds =
        String(seconds).padStart(2, "0");

    if (hours > 0) {
        return (
            String(hours).padStart(2, "0") +
            ":" +
            formattedMinutes +
            ":" +
            formattedSeconds
        );
    }

    return (
        formattedMinutes +
        ":" +
        formattedSeconds
    );
}

function saveRecords() {
    writeStorage(
        "deadwood_records",
        records
    );
}

function replayBattle() {
    if (!realms[currentMap]) {
        openScreen("maps");
        return;
    }

    selectedMap = currentMap;

    launchGame();
}

function leaveBattle(destination) {
    stopGame();

    if (destination === "maps") {
        openScreen("maps");

    } else {
        openScreen("menu");
    }
}

function pauseGame() {
    if (
        !gameRunning ||
        gameFinished ||
        gamePaused
    ) {
        return;
    }

    gamePaused = true;

    $("pauseOverlay").classList.add(
        "active"
    );

    $("gameFrame").blur();

    sendGameMessage({
        type: "pause_game"
    });
}

function resumeGame() {
    if (
        !gameRunning ||
        gameFinished
    ) {
        return;
    }

    gamePaused = false;

    hidePauseMenu();

    sendGameMessage({
        type: "resume_game"
    });

    focusGame();
}

function sendGameMessage(message) {
    const frame = $("gameFrame");

    if (
        !frame ||
        !frame.contentWindow
    ) {
        return;
    }

    frame.contentWindow.postMessage(
        message,
        location.origin === "null"
            ? "*"
            : location.origin
    );
}

function hidePauseMenu() {
    const overlay =
        $("pauseOverlay");

    overlay.classList.remove(
        "active",
        "show",
        "visible"
    );

    overlay.style.removeProperty(
        "display"
    );
}

function restartGame() {
    if (!realms[currentMap]) {
        openScreen("maps");
        return;
    }

    selectedMap = currentMap;

    launchGame();
}

function returnToMaps() {
    stopGame();

    openScreen("maps");
}

function returnToMenu() {
    stopGame();

    openScreen("menu");
}

function unloadGameFrame() {
    const frame = $("gameFrame");

    if (!frame) {
        return;
    }

    frame.onload = null;

    frame.src = "about:blank";
}

function stopGame() {
    launchToken += 1;

    clearInterval(loadingTimer);
    clearTimeout(focusTimer);

    gameRunning = false;
    gamePaused = false;
    gameFinished = true;

    hidePauseMenu();

    unloadGameFrame();
}

function initializeSettings() {
    $("volume").addEventListener(
        "input",
        (event) => {
            settings.volume =
                Number(event.target.value);

            $("volumeValue").textContent =
                settings.volume + "%";
        }
    );

    $("volume").addEventListener(
        "change",
        () => {
            playSound("click");
        }
    );

    $("brightness").addEventListener(
        "input",
        (event) => {
            settings.brightness =
                Number(event.target.value);

            $("brightnessValue").textContent =
                settings.brightness + "%";

            applyBrightness();
        }
    );

    $("soundEnabled").addEventListener(
        "change",
        (event) => {
            settings.soundEnabled =
                event.target.checked;
        }
    );

    $("effectsEnabled").addEventListener(
        "change",
        (event) => {
            settings.effectsEnabled =
                event.target.checked;

            applyEffects();
        }
    );
}

function refreshSettings() {
    $("volume").value =
        settings.volume;

    $("volumeValue").textContent =
        settings.volume + "%";

    $("brightness").value =
        settings.brightness;

    $("brightnessValue").textContent =
        settings.brightness + "%";

    $("soundEnabled").checked =
        settings.soundEnabled;

    $("effectsEnabled").checked =
        settings.effectsEnabled;
}

function applySettings() {
    refreshSettings();
    applyBrightness();
    applyEffects();
}

function applyBrightness() {
    const brightness =
        settings.brightness / 100;

    $("environment").style.filter =
        `brightness(${brightness * 0.6}) saturate(1.15)`;
}

function applyEffects() {
    $("particles").style.display =
        settings.effectsEnabled
            ? "block"
            : "none";

    let effectStyle =
        $("effectStyle");

    if (!effectStyle) {
        effectStyle =
            document.createElement("style");

        effectStyle.id =
            "effectStyle";

        document.head.appendChild(
            effectStyle
        );
    }

    if (settings.effectsEnabled) {
        effectStyle.textContent = "";

        createParticles();

    } else {
        effectStyle.textContent = `
            *,
            *::before,
            *::after {
                animation-duration: 0.01ms !important;
                animation-iteration-count: 1 !important;
                transition-duration: 0.01ms !important;
            }
        `;

        $("particles").innerHTML = "";
    }
}

function saveSettings() {
    writeStorage(
        "deadwood_settings",
        settings
    );

    applySettings();

    showNotification(
        "Your settings have been saved.",
        "success"
    );
}

function resetSettings() {
    settings = {
        ...defaultSettings
    };

    applySettings();

    writeStorage(
        "deadwood_settings",
        settings
    );

    showNotification(
        "Default settings restored.",
        "success"
    );
}

async function toggleFullscreen() {
    try {
        if (!document.fullscreenElement) {
            if ($("app").requestFullscreen) {
                await $("app").requestFullscreen();

                showNotification(
                    "Fullscreen enabled.",
                    "success"
                );

            } else {
                showNotification(
                    "Fullscreen is not supported.",
                    "error"
                );
            }

        } else {
            await document.exitFullscreen();

            showNotification(
                "Fullscreen disabled."
            );
        }

        if (
            currentScreen === "game" &&
            !gamePaused
        ) {
            clearTimeout(focusTimer);

            focusTimer = setTimeout(
                focusGame,
                150
            );
        }

    } catch {
        showNotification(
            "Fullscreen unavailable.",
            "error"
        );
    }
}

function showNotification(
    message,
    type = ""
) {
    const notification =
        $("notification");

    clearTimeout(notificationTimer);

    notification.textContent =
        message;

    notification.classList.remove(
        "success",
        "error",
        "active",
        "show",
        "visible"
    );

    if (type) {
        notification.classList.add(
            type
        );
    }

    notification.classList.add(
        "show"
    );

    notificationTimer = setTimeout(() => {
        notification.classList.remove(
            "show"
        );

    }, 3000);
}

function getAudioContext() {
    if (!audioContext) {
        const AudioClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioClass) {
            return null;
        }

        audioContext =
            new AudioClass();
    }

    if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
    }

    return audioContext;
}

function playTone(
    frequency,
    duration,
    delay = 0,
    wave = "sine",
    strength = 0.12
) {
    if (
        !settings.soundEnabled ||
        settings.volume <= 0
    ) {
        return;
    }

    try {
        const context =
            getAudioContext();

        if (!context) {
            return;
        }

        const oscillator =
            context.createOscillator();

        const gain =
            context.createGain();

        const start =
            context.currentTime + delay;

        const volume =
            settings.volume / 100 * strength;

        oscillator.type = wave;

        oscillator.frequency.setValueAtTime(
            frequency,
            start
        );

        gain.gain.setValueAtTime(
            0.001,
            start
        );

        gain.gain.exponentialRampToValueAtTime(
            Math.max(0.001, volume),
            start + 0.03
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            start + duration
        );

        oscillator.connect(gain);

        gain.connect(
            context.destination
        );

        oscillator.start(start);

        oscillator.stop(
            start + duration + 0.02
        );

    } catch {
        return;
    }
}

function playSound(type) {
    if (!settings.soundEnabled) {
        return;
    }

    switch (type) {

        case "click":

            playTone(
                440,
                0.12,
                0,
                "triangle",
                0.06
            );

            playTone(
                660,
                0.1,
                0.05,
                "sine",
                0.04
            );

            break;

        case "start":

            playTone(220, 0.35, 0);
            playTone(330, 0.35, 0.15);
            playTone(440, 0.45, 0.3);
            playTone(660, 0.7, 0.45);

            break;

        case "victory":

            playTone(261.63, 0.4, 0);
            playTone(329.63, 0.4, 0.15);
            playTone(392, 0.4, 0.3);
            playTone(523.25, 0.9, 0.45);
            playTone(659.25, 0.8, 0.6);
            playTone(783.99, 1, 0.75);

            break;

        case "defeat":

            playTone(
                392,
                0.5,
                0,
                "triangle"
            );

            playTone(
                329.63,
                0.5,
                0.25,
                "triangle"
            );

            playTone(
                261.63,
                0.6,
                0.5,
                "triangle"
            );

            playTone(
                130.81,
                1.2,
                0.8,
                "sine"
            );

            break;
    }
}
