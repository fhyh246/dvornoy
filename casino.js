const STORAGE_KEY = "goldenVegasBalance";
let balance = Number(localStorage.getItem(STORAGE_KEY)) || 1000;
let rouletteBet = 50;
let rouletteSelection = null;
let rouletteHistory = [];
let bjDeck = [];
let bjPlayer = [];
let bjDealer = [];
let bjRoundActive = false;
let bjStake = 0;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function saveBalance() {
    localStorage.setItem(STORAGE_KEY, String(balance));
    $("#balance").textContent = balance;
}

function formatNumber(value) {
    return Math.max(0, value);
}

function afford(stake) {
    if (stake > balance) {
        return false;
    }
    return true;
}

saveBalance();

$$(".tab").forEach((button) => {
    button.addEventListener("click", () => openTab(button.dataset.tab));
});

$(".brand").addEventListener("click", () => openTab("roulette"));

function openTab(tabId) {
    $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabId));
    $$(".game-panel").forEach((panel) => panel.classList.toggle("active", panel.id === tabId));
}

$("#resetBalance").addEventListener("click", () => {
    balance = 1000;
    saveBalance();
    $("#bjMessage").textContent = "Баланс сброшен до 1000 FC";
    $("#slotMessage").textContent = "Баланс сброшен до 1000 FC";
});

const rouletteNumbers = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const redNumbers = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

function numberColor(number) {
    if (number === 0) return "green";
    return redNumbers.has(number) ? "red" : "black";
}

function buildRouletteGrid() {
    const grid = $("#numberGrid");
    [0, ...Array.from({length: 36}, (_, i) => i + 1)].forEach((number) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = number;
        button.className = numberColor(number);
        button.dataset.number = number;
        button.addEventListener("click", () => selectRouletteNumber(number, button));
        grid.appendChild(button);
    });
}

function selectRouletteNumber(number, button) {
    $$("#numberGrid button").forEach((item) => item.classList.remove("selected"));
    $$(".outside-bets button").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    rouletteSelection = { type: "number", value: number };
    $("#selectedBet").textContent = `Ставка ${rouletteBet} FC на число ${number}`;
}

buildRouletteGrid();

$$(".chip-picker button").forEach((button) => {
    button.addEventListener("click", () => {
        $$(".chip-picker button").forEach((chip) => chip.classList.remove("active"));
        button.classList.add("active");
        rouletteBet = Number(button.dataset.bet);
        if (rouletteSelection) updateRouletteSelectionText();
    });
});

$$(".outside-bets button").forEach((button) => {
    button.addEventListener("click", () => {
        $$("#numberGrid button").forEach((item) => item.classList.remove("selected"));
        $$(".outside-bets button").forEach((item) => item.classList.remove("selected"));
        button.classList.add("selected");
        rouletteSelection = { type: button.dataset.betType, value: button.dataset.betType };
        $("#selectedBet").textContent = `Ставка ${rouletteBet} FC на «${button.firstChild.textContent.trim()}»`;
    });
});

function updateRouletteSelectionText() {
    if (!rouletteSelection) return;
    if (rouletteSelection.type === "number") {
        $("#selectedBet").textContent = `Ставка ${rouletteBet} FC на число ${rouletteSelection.value}`;
    } else {
        const names = {red:"красное", black:"чёрное", even:"чёт", odd:"нечёт"};
        $("#selectedBet").textContent = `Ставка ${rouletteBet} FC на «${names[rouletteSelection.value]}»`;
    }
}

$("#spinRoulette").addEventListener("click", () => {
    if (!rouletteSelection) {
        $("#selectedBet").textContent = "Сначала выберите число или тип ставки";
        return;
    }
    if (!afford(rouletteBet)) {
        $("#selectedBet").textContent = "Недостаточно фишек";
        return;
    }

    const spinButton = $("#spinRoulette");
    spinButton.disabled = true;
    const winningNumber = Math.floor(Math.random() * 37);
    balance -= rouletteBet;
    saveBalance();

    const index = rouletteNumbers.indexOf(winningNumber);
    const wheel = $("#wheel");
    const currentRotation = Number(wheel.dataset.rotation || 0);
    const target = currentRotation + 1080 + ((37 - index) * (360 / 37));
    wheel.dataset.rotation = target;
    wheel.style.transform = `rotate(${target}deg)`;

    setTimeout(() => {
        $("#wheelNumber").textContent = winningNumber;
        let won = false;
        if (rouletteSelection.type === "number") {
            won = rouletteSelection.value === winningNumber;
        } else if (rouletteSelection.type === "red") {
            won = redNumbers.has(winningNumber);
        } else if (rouletteSelection.type === "black") {
            won = winningNumber !== 0 && !redNumbers.has(winningNumber);
        } else if (rouletteSelection.type === "even") {
            won = winningNumber !== 0 && winningNumber % 2 === 0;
        } else if (rouletteSelection.type === "odd") {
            won = winningNumber % 2 === 1;
        }

        if (won) {
            const payout = rouletteSelection.type === "number" ? rouletteBet * 36 : rouletteBet * 2;
            balance += payout;
            $("#selectedBet").textContent = `Выпало ${winningNumber}! Выигрыш: ${payout} FC`;
        } else {
            $("#selectedBet").textContent = `Выпало ${winningNumber}. Ставка проиграла`;
        }
        rouletteHistory.unshift(winningNumber);
        rouletteHistory = rouletteHistory.slice(0, 8);
        $("#rouletteHistory").textContent = `История: ${rouletteHistory.join(" · ")}`;
        saveBalance();
        spinButton.disabled = false;
    }, 3200);
});

function makeDeck() {
    const suits = ["♠", "♥", "♦", "♣"];
    const ranks = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
    const deck = [];
    for (const suit of suits) {
        for (const rank of ranks) deck.push({suit, rank});
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function cardValue(card) {
    if (card.rank === "A") return 11;
    if (["J","Q","K"].includes(card.rank)) return 10;
    return Number(card.rank);
}

function handValue(hand) {
    let value = hand.reduce((sum, card) => sum + cardValue(card), 0);
    let aces = hand.filter((card) => card.rank === "A").length;
    while (value > 21 && aces > 0) {
        value -= 10;
        aces--;
    }
    return value;
}

function renderCards(containerId, hand, hideFirst = false) {
    const container = $(containerId);
    container.innerHTML = "";
    hand.forEach((card, index) => {
        const element = document.createElement("div");
        if (hideFirst && index === 0) {
            element.className = "card card-back";
        } else {
            const red = card.suit === "♥" || card.suit === "♦";
            element.className = `card${red ? " red" : ""}`;
            element.innerHTML = `<span>${card.rank}</span><span>${card.suit}</span>`;
        }
        container.appendChild(element);
    });
}

function setBJControls(active) {
    $("#bjHit").disabled = !active;
    $("#bjStand").disabled = !active;
    $("#bjDeal").disabled = active;
}

$("#bjMinus").addEventListener("click", () => {
    const input = $("#bjBet");
    input.value = Math.max(10, Number(input.value) - 10);
});
$("#bjPlus").addEventListener("click", () => {
    const input = $("#bjBet");
    input.value = Number(input.value) + 10;
});

$("#bjDeal").addEventListener("click", () => {
    const stake = Number($("#bjBet").value);
    if (!stake || stake < 10) {
        $("#bjMessage").textContent = "Минимальная ставка — 10 FC";
        return;
    }
    if (!afford(stake)) {
        $("#bjMessage").textContent = "Недостаточно фишек";
        return;
    }

    bjDeck = makeDeck();
    bjPlayer = [bjDeck.pop(), bjDeck.pop()];
    bjDealer = [bjDeck.pop(), bjDeck.pop()];
    bjStake = stake;
    balance -= bjStake;
    bjRoundActive = true;
    saveBalance();

    renderCards("#playerCards", bjPlayer);
    renderCards("#dealerCards", bjDealer, true);
    $("#playerScore").textContent = handValue(bjPlayer);
    $("#dealerScore").textContent = "?";
    $("#bjMessage").textContent = "Ваш ход";
    setBJControls(true);

    if (handValue(bjPlayer) === 21) finishBJ();
});

$("#bjHit").addEventListener("click", () => {
    bjPlayer.push(bjDeck.pop());
    renderCards("#playerCards", bjPlayer);
    const value = handValue(bjPlayer);
    $("#playerScore").textContent = value;
    if (value >= 21) finishBJ();
});

$("#bjStand").addEventListener("click", finishBJ);

function finishBJ() {
    if (!bjRoundActive) return;
    bjRoundActive = false;
    setBJControls(false);

    while (handValue(bjDealer) < 17) bjDealer.push(bjDeck.pop());
    renderCards("#dealerCards", bjDealer);
    const playerValue = handValue(bjPlayer);
    const dealerValue = handValue(bjDealer);
    $("#dealerScore").textContent = dealerValue;

    let payout = 0;
    let message = "";
    if (playerValue > 21) {
        message = "Перебор — дилер выигрывает";
    } else if (dealerValue > 21) {
        payout = bjStake * 2;
        message = "Дилер перебрал — вы выиграли!";
    } else if (playerValue > dealerValue) {
        payout = bjStake * 2;
        message = "Вы выиграли!";
    } else if (playerValue === dealerValue) {
        payout = bjStake;
        message = "Ничья — ставка возвращена";
    } else {
        message = "Дилер выигрывает";
    }

    if (payout) balance += payout;
    saveBalance();
    $("#bjMessage").textContent = `${message}${payout ? ` +${payout} FC` : ""}`;
    $("#bjDeal").disabled = false;
}

$("#slotMinus").addEventListener("click", () => {
    $("#slotBet").value = Math.max(10, Number($("#slotBet").value) - 10);
});
$("#slotPlus").addEventListener("click", () => {
    $("#slotBet").value = Number($("#slotBet").value) + 10;
});

$("#spinSlots").addEventListener("click", () => {
    const stake = Number($("#slotBet").value);
    if (!stake || stake < 10) {
        $("#slotMessage").textContent = "Минимальная ставка — 10 FC";
        return;
    }
    if (!afford(stake)) {
        $("#slotMessage").textContent = "Недостаточно фишек";
        return;
    }

    const button = $("#spinSlots");
    button.disabled = true;
    $$(".reel").forEach((reel) => reel.classList.add("spinning"));
    balance -= stake;
    saveBalance();

    setTimeout(() => {
        const symbols = ["7", "◆", "♣", "★", "🍒"];
        const result = Array.from({length: 3}, () => symbols[Math.floor(Math.random() * symbols.length)]);
        $$(".reel").forEach((reel, index) => {
            reel.classList.remove("spinning");
            reel.querySelector("span").textContent = result[index];
        });

        let payout = 0;
        if (result[0] === "7" && result[1] === "7" && result[2] === "7") {
            payout = stake * 10;
        } else if (result.every((symbol) => symbol === result[0])) {
            payout = stake * 5;
        } else if (result.filter((symbol) => symbol === "🍒").length === 2) {
            payout = stake * 2;
        }

        if (payout) {
            balance += payout;
            $("#slotMessage").textContent = `Выигрыш: ${payout} FC`;
        } else {
            $("#slotMessage").textContent = "Нет совпадения — попробуйте ещё раз";
        }
        saveBalance();
        button.disabled = false;
    }, 1800);
});
