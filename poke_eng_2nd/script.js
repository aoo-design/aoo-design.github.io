"use strict";

const TOTAL_QUESTIONS = 5;
const MAX_POKEMON_ID = 151;
const POKEAPI_BASE = "https://pokeapi.co/api/v2";

const elements = {
    closeButton: document.querySelector("#close-button"),
    progressFill: document.querySelector("#progress-fill"),
    progressTrack: document.querySelector(".progress-track"),
    questionCount: document.querySelector("#question-count"),
    heartsValue: document.querySelector("#hearts-value"),
    streakValue: document.querySelector("#streak-value"),
    xpValue: document.querySelector("#xp-value"),
    quizContainer: document.querySelector("#quiz-container"),
    pokemonImage: document.querySelector("#pokemon-img"),
    questionText: document.querySelector("#question-text"),
    japaneseTranslation: document.querySelector("#japanese-translation"),
    optionsContainer: document.querySelector("#options-container"),
    bottomSheet: document.querySelector("#bottom-sheet"),
    sheetMessage: document.querySelector("#sheet-message"),
    actionButton: document.querySelector("#action-btn"),
    modal: document.querySelector("#game-over-modal"),
    modalIcon: document.querySelector("#modal-icon"),
    modalTitle: document.querySelector("#modal-title"),
    modalMessage: document.querySelector("#modal-message"),
    restartButton: document.querySelector("#restart-button")
};

let hearts = 5;
let streak = 0;
let xp = 0;
let currentQuestion = 1;
let selectedOption = null;
let correctAnswer = "";
let actionMode = "check";
let isLoading = false;

function shuffle(values) {
    const copy = [...values];
    for (let index = copy.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
    }
    return copy;
}

function getRandomIds(count, excludedId = null) {
    const ids = [];
    while (ids.length < count) {
        const id = Math.floor(Math.random() * MAX_POKEMON_ID) + 1;
        if (id !== excludedId && !ids.includes(id)) {
            ids.push(id);
        }
    }
    return ids;
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }
    return response.json();
}

function cleanFlavorText(text) {
    return text
        .replace(/\f/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function getEnglishFlavorText(species) {
    const entry = species.flavor_text_entries.find(
        (item) => item.language?.name === "en"
    );
    return entry ? cleanFlavorText(entry.flavor_text) : "";
}

function getJapaneseFlavorText(species) {
    const entry = species.flavor_text_entries.find(
        (item) => item.language?.name === "ja"
    ) || species.flavor_text_entries.find(
        (item) => item.language?.name === "ja-Hrkt"
    );
    return entry ? cleanFlavorText(entry.flavor_text) : "";
}

function extractWords(text) {
    return (text.match(/[A-Za-z][A-Za-z'-]{4,}/g) || [])
        .map((word) => word.replace(/['-]+$/g, ""))
        .filter((word) => word.length >= 5);
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceTargetWord(text, targetWord) {
    const pattern = new RegExp(`\\b${escapeRegex(targetWord)}\\b`, "i");
    return text.replace(pattern, "[ _____ ]");
}

function setLoadingState(loading) {
    isLoading = loading;
    if (loading) {
        elements.questionText.textContent = "Loading...";
        elements.japaneseTranslation.textContent = "日本語訳を読み込み中...";
        elements.optionsContainer.replaceChildren();
        elements.actionButton.disabled = true;
    }
    elements.quizContainer.setAttribute("aria-busy", String(loading));
}

function setPokemonImage(pokemon) {
    const officialArtwork = pokemon.sprites?.other?.["official-artwork"]?.front_default;
    const fallbackSprite = pokemon.sprites?.front_default;
    const imageUrl = officialArtwork || fallbackSprite;

    elements.pokemonImage.alt = `${pokemon.name}の公式イラスト`;
    elements.pokemonImage.onerror = () => {
        if (fallbackSprite && elements.pokemonImage.src !== fallbackSprite) {
            elements.pokemonImage.src = fallbackSprite;
            return;
        }
        elements.pokemonImage.onerror = null;
        elements.pokemonImage.alt = "ポケモン画像を表示できません";
        elements.pokemonImage.removeAttribute("src");
    };

    if (imageUrl) {
        elements.pokemonImage.src = imageUrl;
    } else {
        elements.pokemonImage.removeAttribute("src");
    }
}

function createOptionButton(word) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option-tile";
    button.textContent = word;
    button.addEventListener("click", () => selectOption(button, word));
    elements.optionsContainer.append(button);
}

function selectOption(button, word) {
    if (isLoading || actionMode !== "check") {
        return;
    }

    elements.optionsContainer.querySelectorAll(".option-tile").forEach((option) => {
        option.classList.remove("selected");
    });
    button.classList.add("selected");
    selectedOption = word;
    elements.actionButton.disabled = false;
}

function updateStatus() {
    elements.heartsValue.textContent = String(hearts);
    elements.streakValue.textContent = String(streak);
    elements.xpValue.textContent = String(xp);
    elements.questionCount.textContent = `${currentQuestion} / ${TOTAL_QUESTIONS}`;
    const progress = (currentQuestion / TOTAL_QUESTIONS) * 100;
    elements.progressFill.style.width = `${progress}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(currentQuestion));
}

async function loadQuestion() {
    setLoadingState(true);
    selectedOption = null;
    actionMode = "check";
    elements.actionButton.textContent = "CHECK";
    elements.actionButton.disabled = true;
    elements.bottomSheet.className = "bottom-sheet";
    elements.bottomSheet.setAttribute("aria-hidden", "true");
    updateStatus();

    try {
        const currentId = Math.floor(Math.random() * MAX_POKEMON_ID) + 1;
        const dummyIds = getRandomIds(6, currentId);
        const [pokemon, currentSpecies, ...dummySpecies] = await Promise.all([
            fetchJson(`${POKEAPI_BASE}/pokemon/${currentId}`),
            fetchJson(`${POKEAPI_BASE}/pokemon-species/${currentId}`),
            ...dummyIds.map((id) => fetchJson(`${POKEAPI_BASE}/pokemon-species/${id}`))
        ]);

        const flavorText = getEnglishFlavorText(currentSpecies);
        const japaneseText = getJapaneseFlavorText(currentSpecies);
        const targetWords = extractWords(flavorText);
        if (!flavorText || targetWords.length === 0) {
            throw new Error("English flavor text is unavailable");
        }

        const targetWord = targetWords[Math.floor(Math.random() * targetWords.length)];
        const dummyWords = dummySpecies
            .flatMap((species) => extractWords(getEnglishFlavorText(species)))
            .filter((word) => word.toLowerCase() !== targetWord.toLowerCase());
        const uniqueDummyWords = [...new Set(dummyWords.map((word) => word.toLowerCase()))]
            .map((lowerWord) => dummyWords.find((word) => word.toLowerCase() === lowerWord))
            .filter(Boolean);

        if (uniqueDummyWords.length < 3) {
            throw new Error("Not enough dummy words");
        }

        correctAnswer = targetWord;
        const options = shuffle([targetWord, ...shuffle(uniqueDummyWords).slice(0, 3)]);
        elements.questionText.textContent = replaceTargetWord(flavorText, targetWord);
        elements.japaneseTranslation.textContent = japaneseText
            || "日本語訳を取得できませんでした。";
        setPokemonImage(pokemon);
        options.forEach(createOptionButton);
        setLoadingState(false);
    } catch (error) {
        console.error("Failed to create quiz:", error);
        elements.questionText.textContent =
            "ポケモンのデータを取得できませんでした。もう一度お試しください。";
        elements.japaneseTranslation.textContent = "日本語訳を取得できませんでした。";
        elements.optionsContainer.replaceChildren();
        elements.actionButton.textContent = "RETRY";
        elements.actionButton.disabled = false;
        actionMode = "retry";
        setLoadingState(false);
    }
}

function showFeedback(isCorrect) {
    elements.bottomSheet.className = `bottom-sheet show ${isCorrect ? "correct" : "incorrect"}`;
    elements.bottomSheet.setAttribute("aria-hidden", "false");
    elements.sheetMessage.textContent = isCorrect
        ? "正解！ Excellent!"
        : `正解は: ${correctAnswer}`;
    elements.actionButton.textContent = "NEXT";
    actionMode = "next";

    if (!isCorrect) {
        elements.quizContainer.classList.remove("shake");
        void elements.quizContainer.offsetWidth;
        elements.quizContainer.classList.add("shake");
    }
}

function checkAnswer() {
    if (!selectedOption) {
        return;
    }

    const isCorrect = selectedOption.toLowerCase() === correctAnswer.toLowerCase();
    elements.optionsContainer.querySelectorAll(".option-tile").forEach((option) => {
        option.disabled = true;
    });

    if (isCorrect) {
        xp += 10;
        streak += 1;
    } else {
        hearts -= 1;
        streak = 0;
    }

    updateStatus();
    showFeedback(isCorrect);
}

function showModal(isComplete) {
    elements.modalIcon.textContent = isComplete ? "🏆" : "💚";
    elements.modalTitle.textContent = isComplete ? "5問クリア！" : "ゲームオーバー";
    elements.modalMessage.textContent = isComplete
        ? `お見事！ ${xp} XP を獲得しました。`
        : "ライフがなくなりました。もう一度挑戦しましょう！";
    elements.modal.hidden = false;
}

function resetGame() {
    hearts = 5;
    streak = 0;
    xp = 0;
    currentQuestion = 1;
    elements.modal.hidden = true;
    loadQuestion();
}

function nextQuestion() {
    elements.bottomSheet.className = "bottom-sheet";
    elements.bottomSheet.setAttribute("aria-hidden", "true");

    if (hearts <= 0) {
        showModal(false);
        return;
    }

    if (currentQuestion >= TOTAL_QUESTIONS) {
        showModal(true);
        return;
    }

    currentQuestion += 1;
    loadQuestion();
}

function handleAction() {
    if (actionMode === "check") {
        checkAnswer();
    } else if (actionMode === "next") {
        nextQuestion();
    } else if (actionMode === "retry") {
        loadQuestion();
    }
}

elements.actionButton.addEventListener("click", handleAction);
elements.restartButton.addEventListener("click", resetGame);
elements.closeButton.addEventListener("click", () => {
    elements.modalIcon.textContent = "👋";
    elements.modalTitle.textContent = "クイズを終了";
    elements.modalMessage.textContent = "また遊んでください！";
    elements.modal.hidden = false;
});

loadQuestion();
