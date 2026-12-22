"use strict";

const POKEMON_IDS = [25, 6, 7, 1, 133, 94, 143, 150, 65, 39];
const TYPE_NAMES = [
    "Normal", "Fire", "Water", "Electric", "Grass", "Ice",
    "Fighting", "Poison", "Ground", "Flying", "Psychic", "Bug",
    "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy"
];
const TYPE_NAMES_JA = {
    Normal: "ノーマル",
    Fire: "ほのお",
    Water: "みず",
    Electric: "でんき",
    Grass: "くさ",
    Ice: "こおり",
    Fighting: "かくとう",
    Poison: "どく",
    Ground: "じめん",
    Flying: "ひこう",
    Psychic: "エスパー",
    Bug: "むし",
    Rock: "いわ",
    Ghost: "ゴースト",
    Dragon: "ドラゴン",
    Dark: "あく",
    Steel: "はがね",
    Fairy: "フェアリー"
};

const elements = {
    loadingArea: document.querySelector("#loadingArea"),
    questionArea: document.querySelector("#questionArea"),
    errorArea: document.querySelector("#errorArea"),
    pokemonImage: document.querySelector("#pokemonImage"),
    pokemonName: document.querySelector("#pokemonName"),
    englishSentence: document.querySelector("#englishSentence"),
    japaneseHint: document.querySelector("#japaneseHint"),
    choices: document.querySelector("#choices"),
    retryButton: document.querySelector("#retryButton"),
    progressText: document.querySelector("#progressText"),
    scoreText: document.querySelector("#scoreText"),
    progressBar: document.querySelector("#progressBar"),
    progressTrack: document.querySelector(".progress-track"),
    feedback: document.querySelector("#feedback"),
    feedbackTitle: document.querySelector("#feedbackTitle"),
    feedbackDetail: document.querySelector("#feedbackDetail"),
    nextButton: document.querySelector("#nextButton")
};

let currentIndex = 0;
let score = 0;
let currentAnswer = "";
let answered = false;

function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function shuffle(values) {
    const copy = [...values];
    for (let index = copy.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
    }
    return copy;
}

function getArticle(typeName) {
    return ["Electric", "Ice"].includes(typeName) ? "an" : "a";
}

function getTypeChoices(correctType) {
    const dummies = shuffle(TYPE_NAMES.filter((type) => type !== correctType)).slice(0, 3);
    return shuffle([correctType, ...dummies]);
}

function setLoading(isLoading) {
    elements.loadingArea.hidden = !isLoading;
    elements.questionArea.hidden = isLoading;
    elements.errorArea.hidden = true;
}

function showError() {
    elements.loadingArea.hidden = true;
    elements.questionArea.hidden = true;
    elements.errorArea.hidden = false;
}

function updateProgress() {
    const questionNumber = Math.min(currentIndex + 1, POKEMON_IDS.length);
    const progress = (questionNumber / POKEMON_IDS.length) * 100;
    elements.progressText.textContent = `問題 ${questionNumber} / ${POKEMON_IDS.length}`;
    elements.scoreText.textContent = `正解 ${score}`;
    elements.progressBar.style.width = `${progress}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(questionNumber));
}

function setPokemonImage(pokemon) {
    const officialArtwork = pokemon.sprites?.other?.["official-artwork"]?.front_default;
    const fallbackSprite = pokemon.sprites?.front_default;

    elements.pokemonImage.alt = `${capitalize(pokemon.name)}の公式イラスト`;
    elements.pokemonImage.onerror = () => {
        if (fallbackSprite && elements.pokemonImage.src !== fallbackSprite) {
            elements.pokemonImage.src = fallbackSprite;
            return;
        }
        elements.pokemonImage.onerror = null;
        elements.pokemonImage.alt = "ポケモン画像を表示できません";
        elements.pokemonImage.removeAttribute("src");
    };
    elements.pokemonImage.src = officialArtwork || fallbackSprite || "";
}

function createQuestion(pokemon) {
    const pokemonName = capitalize(pokemon.name);
    const primaryType = capitalize(pokemon.types[0].type.name);
    const article = getArticle(primaryType);
    const japaneseType = TYPE_NAMES_JA[primaryType] || primaryType;

    currentAnswer = primaryType;
    elements.pokemonName.textContent = pokemonName;
    elements.englishSentence.textContent = `${pokemonName} is ${article} _____ type Pokémon.`;
    elements.japaneseHint.textContent = `${pokemonName}は${japaneseType}タイプのポケモンです。`;
    elements.choices.replaceChildren();

    getTypeChoices(primaryType).forEach((typeName) => {
        const button = document.createElement("button");
        button.className = "choice-button";
        button.type = "button";
        button.textContent = typeName;
        button.addEventListener("click", () => handleAnswer(button, typeName));
        elements.choices.append(button);
    });
}

function handleAnswer(button, selectedType) {
    if (answered) {
        return;
    }

    answered = true;
    const isCorrect = selectedType === currentAnswer;
    const correctButton = [...elements.choices.children].find(
        (choice) => choice.textContent === currentAnswer
    );

    elements.choices.querySelectorAll("button").forEach((choice) => {
        choice.disabled = true;
    });

    if (isCorrect) {
        score += 1;
        button.classList.add("correct");
        elements.feedbackTitle.textContent = "正解！ / Correct!";
        elements.feedbackDetail.textContent = `正解は ${currentAnswer} です。`;
    } else {
        button.classList.add("incorrect");
        correctButton?.classList.add("correct");
        elements.feedbackTitle.textContent = "不正解... / Not quite!";
        elements.feedbackDetail.textContent = `正解は ${currentAnswer} です。`;
    }

    elements.feedback.className = `feedback ${isCorrect ? "correct" : "incorrect"}`;
    elements.feedback.hidden = false;
    elements.nextButton.textContent = currentIndex === POKEMON_IDS.length - 1 ? "もう一度" : "次へ";
    elements.nextButton.focus();
    elements.scoreText.textContent = `正解 ${score}`;
}

async function loadQuestion() {
    answered = false;
    elements.feedback.hidden = true;
    setLoading(true);
    updateProgress();

    try {
        const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${POKEMON_IDS[currentIndex]}`);
        if (!response.ok) {
            throw new Error(`PokéAPI returned ${response.status}`);
        }

        const pokemon = await response.json();
        if (!pokemon.types?.length) {
            throw new Error("PokéAPI response has no type");
        }

        setPokemonImage(pokemon);
        createQuestion(pokemon);
        setLoading(false);
        elements.questionArea.hidden = false;
    } catch (error) {
        console.error("Failed to load Pokémon:", error);
        showError();
    }
}

function nextQuestion() {
    if (currentIndex === POKEMON_IDS.length - 1) {
        currentIndex = 0;
        score = 0;
    } else {
        currentIndex += 1;
    }
    loadQuestion();
}

elements.retryButton.addEventListener("click", loadQuestion);
elements.nextButton.addEventListener("click", nextQuestion);

loadQuestion();
