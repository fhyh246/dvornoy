const STORAGE_KEY = "obsidianCasinoBalance";
let balance = Math.max(0, Number(localStorage.getItem(STORAGE_KEY)) || 10000);

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function saveBalance() {
  localStorage.setItem(STORAGE_KEY, String(balance));
  $("#balance").textContent = balance.toLocaleString("ru-RU");
}

function validStake(input, minimum = 10) {
  const stake = Math.floor(Number(input.value));
  if (!Number.isFinite(stake) || stake < minimum) return null;
  if (stake > balance) return null;
  return stake;
}

function setStepper(minusId, plusId, inputId) {
  $(minusId).addEventListener("click", () => {
    const input = $(inputId);
    input.value = Math.max(10, Number(input.value || 10) - 10);
  });
  $(plusId).addEventListener("click", () => {
    const input = $(inputId);
    input.value = Math.min(100000, Number(input.value || 0) + 10);
  });
}

saveBalance();

$$(".nav-item").forEach((button) => {
  button.addEventListener("click", () => openGame(button.dataset.tab));
});
$(".brand").addEventListener("click", () => openGame("roulette"));

function openGame(id) {
  $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.tab === id));
  $$(".game").forEach((game) => game.classList.toggle("active", game.id === id));
  if (id === "plinko") drawPlinko();
}

$("#resetBalance").addEventListener("click", () => {
  balance = 10000;
  saveBalance();
  $$(".game-status").forEach((status) => {
    if (status.id !== "rouletteStatus") status.textContent = "Баланс сброшен";
  });
  $("#rouletteStatus").textContent = "Баланс сброшен до 10 000 FC";
});

/* Roulette */
const rouletteSequence = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const redNumbers = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
let rouletteChip = 50;
let rouletteBets = new Map();
let rouletteHistory = [];
let wheelRotation = 0;
let rouletteSpinning = false;

function rouletteColor(number) {
  if (number === 0) return "green";
  return redNumbers.has(number) ? "red" : "black";
}

function drawRoulette() {
  const canvas = $("#rouletteCanvas");
  const ctx = canvas.getContext("2d");
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const outer = 352;
  const inner = 216;
  const count = rouletteSequence.length;
  const step = (Math.PI * 2) / count;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.arc(0, 0, outer + 12, 0, Math.PI * 2);
  ctx.fillStyle = "#7f622f";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#c9a65a";
  ctx.stroke();

  rouletteSequence.forEach((number, index) => {
    const start = -Math.PI / 2 - step / 2 + index * step;
    const end = start + step;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, outer, start, end);
    ctx.closePath();
    ctx.fillStyle = number === 0 ? "#16714c" : redNumbers.has(number) ? "#9c3434" : "#171d1b";
    ctx.fill();
    ctx.strokeStyle = "#c9b06b";
    ctx.lineWidth = 2;
    ctx.stroke();

    const angle = start + step / 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(outer - 62, 0);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "#f6edda";
    ctx.font = "700 29px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(number), 0, 0);
    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(0, 0, inner, 0, Math.PI * 2);
  ctx.fillStyle = "#2f3d38";
  ctx.fill();
  ctx.strokeStyle = "#c9a65a";
  ctx.lineWidth = 18;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, inner - 35, 0, Math.PI * 2);
  ctx.fillStyle = "#0d1713";
  ctx.fill();
  ctx.restore();
}

function buildRouletteBoard() {
  const grid = $("#rouletteNumbers");
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 6; column++) {
      const number = 1 + row + column * 6;
      if (number > 36) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = rouletteColor(number);
      button.dataset.number = String(number);
      button.textContent = number;
      grid.appendChild(button);
    }
  }

  $$(".bet-board [data-number]").forEach((button) => {
    button.addEventListener("click", () => addRouletteBet({type:"number", value:Number(button.dataset.number)}, button));
  });
  $$(".outside-grid [data-outside]").forEach((button) => {
    button.addEventListener("click", () => addRouletteBet({type:"outside", value:button.dataset.outside}, button));
  });
  $$(".chip-rack [data-chip]").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".chip-rack [data-chip]").forEach((chip) => chip.classList.remove("active"));
      button.classList.add("active");
      rouletteChip = Number(button.dataset.chip);
    });
  });
}

function betKey(bet) {
  return `${bet.type}:${bet.value}`;
}

function addRouletteBet(bet, button) {
  if (rouletteSpinning) return;
  const key = betKey(bet);
  rouletteBets.set(key, (rouletteBets.get(key) || 0) + rouletteChip);
  renderRouletteBets();
}

function rouletteTotal() {
  return [...rouletteBets.values()].reduce((sum, amount) => sum + amount, 0);
}

function renderRouletteBets() {
  $$(".bet-board [data-number], .outside-grid [data-outside]").forEach((button) => {
    button.querySelector(".board-chip")?.remove();
  });
  $$(".bet-board [data-number], .outside-grid [data-outside]").forEach((button) => {
    const bet = button.dataset.number
      ? {type:"number", value:Number(button.dataset.number)}
      : {type:"outside", value:button.dataset.outside};
    const amount = rouletteBets.get(betKey(bet));
    if (amount) {
      button.classList.add("active");
      const chip = document.createElement("span");
      chip.className = "board-chip";
      chip.textContent = amount >= 1000 ? `${amount/1000}k` : amount;
      button.appendChild(chip);
    } else {
      button.classList.remove("active");
    }
  });
  $("#rouletteTotal").textContent = `${rouletteTotal()} FC`;
}

$("#clearBets").addEventListener("click", () => {
  if (rouletteSpinning) return;
  rouletteBets.clear();
  renderRouletteBets();
  $("#rouletteStatus").textContent = "Ставки очищены";
});

function outsideWins(value, number) {
  if (number === 0) return false;
  if (value === "red") return redNumbers.has(number);
  if (value === "black") return !redNumbers.has(number);
  if (value === "even") return number % 2 === 0;
  if (value === "odd") return number % 2 === 1;
  if (value === "1to18") return number >= 1 && number <= 18;
  if (value === "19to36") return number >= 19 && number <= 36;
  return false;
}

$("#spinRoulette").addEventListener("click", () => {
  if (rouletteSpinning) return;
  const stake = rouletteTotal();
  if (!stake) {
    $("#rouletteStatus").textContent = "Сначала поставьте фишки";
    return;
  }
  if (stake > balance) {
    $("#rouletteStatus").textContent = "Недостаточно фишек";
    return;
  }

  rouletteSpinning = true;
  $("#spinRoulette").disabled = true;
  balance -= stake;
  saveBalance();

  const winningNumber = Math.floor(Math.random() * 37);
  const index = rouletteSequence.indexOf(winningNumber);
  const segment = 360 / rouletteSequence.length;
  const desired = ((-index * segment) % 360 + 360) % 360;
  const current = ((wheelRotation % 360) + 360) % 360;
  let delta = desired - current;
  while (delta < 0) delta += 360;
  const target = wheelRotation + 1800 + delta;

  $("#rouletteCanvas").style.transition = "transform 4.2s cubic-bezier(.10,.72,.12,1)";
  $("#rouletteCanvas").style.transform = `rotate(${target}deg)`;
  wheelRotation = target;
  $("#rouletteStatus").textContent = "Колесо вращается...";

  setTimeout(() => {
    let payout = 0;
    rouletteBets.forEach((amount, key) => {
      const [type, value] = key.split(":");
      if (type === "number" && Number(value) === winningNumber) payout += amount * 36;
      if (type === "outside" && outsideWins(value, winningNumber)) payout += amount * 2;
    });

    balance += payout;
    saveBalance();
    $("#wheelResult").textContent = winningNumber;
    rouletteHistory.unshift(winningNumber);
    rouletteHistory = rouletteHistory.slice(0, 9);
    $("#rouletteHistory").innerHTML = rouletteHistory.map((number) =>
      `<span class="history-ball ${rouletteColor(number)}">${number}</span>`
    ).join("");

    $("#rouletteStatus").textContent = payout
      ? `Выпало ${winningNumber}. Выигрыш ${payout} FC`
      : `Выпало ${winningNumber}. Ставка проиграла`;
    rouletteBets.clear();
    renderRouletteBets();
    rouletteSpinning = false;
    $("#spinRoulette").disabled = false;
  }, 4250);
});

drawRoulette();
buildRouletteBoard();

/* Blackjack */
let bjDeck = [];
let bjPlayer = [];
let bjDealer = [];
let bjActive = false;
let bjStake = 0;

function makeDeck(ranks = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"]) {
  const suits = ["♠","♥","♦","♣"];
  const deck = [];
  suits.forEach((suit) => ranks.forEach((rank) => deck.push({suit, rank})));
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
  while (value > 21 && aces) {
    value -= 10;
    aces--;
  }
  return value;
}

function renderCards(containerId, hand, hidden = false) {
  const container = $(containerId);
  container.innerHTML = "";
  hand.forEach((card, index) => {
    const element = document.createElement("div");
    if (hidden && index === 0) {
      element.className = "card card-back";
    } else {
      const red = card.suit === "♥" || card.suit === "♦";
      element.className = `card${red ? " red" : ""}`;
      element.innerHTML = `<span>${card.rank}</span><b>${card.suit}</b>`;
    }
    container.appendChild(element);
  });
}

function setBjControls(active) {
  $("#bjHit").disabled = !active;
  $("#bjStand").disabled = !active;
  $("#bjDeal").disabled = active;
}

setStepper("#bjMinus", "#bjPlus", "#bjBet");

$("#bjDeal").addEventListener("click", () => {
  const stake = validStake($("#bjBet"));
  if (!stake) {
    $("#bjStatus").textContent = stake === null ? "Проверте ставку и баланс" : "Минимум 10 FC";
    return;
  }
  bjDeck = makeDeck();
  bjPlayer = [bjDeck.pop(), bjDeck.pop()];
  bjDealer = [bjDeck.pop(), bjDeck.pop()];
  bjStake = stake;
  bjActive = true;
  balance -= bjStake;
  saveBalance();
  renderCards("#playerCards", bjPlayer);
  renderCards("#dealerCards", bjDealer, true);
  $("#playerScore").textContent = handValue(bjPlayer);
  $("#dealerScore").textContent = "?";
  $("#bjStatus").textContent = "Ваш ход";
  setBjControls(true);
  if (handValue(bjPlayer) === 21) finishBlackjack();
});

$("#bjHit").addEventListener("click", () => {
  if (!bjActive) return;
  bjPlayer.push(bjDeck.pop());
  renderCards("#playerCards", bjPlayer);
  const value = handValue(bjPlayer);
  $("#playerScore").textContent = value;
  if (value >= 21) finishBlackjack();
});

$("#bjStand").addEventListener("click", finishBlackjack);

function finishBlackjack() {
  if (!bjActive) return;
  bjActive = false;
  setBjControls(false);
  while (handValue(bjDealer) < 17) bjDealer.push(bjDeck.pop());
  renderCards("#dealerCards", bjDealer);

  const player = handValue(bjPlayer);
  const dealer = handValue(bjDealer);
  $("#playerScore").textContent = player;
  $("#dealerScore").textContent = dealer;

  let payout = 0;
  let message = "";
  if (player > 21) message = "Перебор";
  else if (dealer > 21) {
    payout = bjStake * 2;
    message = "Дилер перебрал";
  } else if (player > dealer) {
    payout = bjStake * 2;
    message = "Вы выиграли";
  } else if (player === dealer) {
    payout = bjStake;
    message = "Ничья";
  } else message = "Дилер выиграл";

  if (payout) balance += payout;
  saveBalance();
  $("#bjStatus").textContent = `${message}${payout ? ` · ${payout} FC` : ""}`;
  $("#bjDeal").disabled = false;
}

/* Plinko */
let plinkoRisk = "low";
let plinkoRunning = false;

const plinkoMultipliers = {
  low: [5,2,1.4,.8,.5,.8,1.4,2,5],
  mid: [15,4,2,.8,.3,.8,2,4,15],
  high: [50,10,3,.5,.2,.5,3,10,50]
};

function drawPlinko() {
  const canvas = $("#plinkoCanvas");
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const top = 55;
  const rowGap = 48;
  for (let row = 0; row < 9; row++) {
    const count = row + 4;
    const spread = 65;
    for (let col = 0; col < count; col++) {
      const x = width / 2 + (col - (count - 1) / 2) * spread;
      const y = top + row * rowGap;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#d6b86d";
      ctx.shadowColor = "rgba(214,184,109,.5)";
      ctx.shadowBlur = 8;
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;

  const values = plinkoMultipliers[plinkoRisk];
  const slotCount = values.length;
  const slotWidth = 66;
  const start = width / 2 - slotCount * slotWidth / 2;
  values.forEach((value, index) => {
    const x = start + index * slotWidth;
    const y = height - 72;
    ctx.fillStyle = value >= 10 ? "#9b3636" : value >= 2 ? "#9b742f" : "#183d31";
    ctx.fillRect(x + 2, y, slotWidth - 4, 46);
    ctx.fillStyle = "#fff4d1";
    ctx.font = "700 15px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`${value}×`, x + slotWidth / 2, y + 29);
  });
}

$$(".risk").forEach((button) => {
  button.addEventListener("click", () => {
    $$(".risk").forEach((risk) => risk.classList.remove("active"));
    button.classList.add("active");
    plinkoRisk = button.dataset.risk;
    drawPlinko();
  });
});

setStepper("#plinkoMinus", "#plinkoPlus", "#plinkoBet");

$("#dropPlinko").addEventListener("click", () => {
  if (plinkoRunning) return;
  const stake = validStake($("#plinkoBet"));
  if (!stake) {
    $("#plinkoStatus").textContent = "Проверте ставку и баланс";
    return;
  }

  plinkoRunning = true;
  $("#dropPlinko").disabled = true;
  balance -= stake;
  saveBalance();

  const board = $(".plinko-board");
  const canvas = $("#plinkoCanvas");
  const ball = $("#plinkoBall");
  const rect = board.getBoundingClientRect();
  const scaleX = rect.width / canvas.width;
  const scaleY = rect.height / canvas.height;

  let x = canvas.width / 2;
  const path = [{x, y:45}];
  for (let row = 0; row < 9; row++) {
    x += (Math.random() < .5 ? -1 : 1) * 32.5;
    x = Math.max(170, Math.min(550, x));
    path.push({x, y:55 + row * 48});
  }

  ball.style.opacity = "1";
  ball.style.left = `${(path[0].x * scaleX) - 9}px`;
  ball.style.top = `${(path[0].y * scaleY) - 9}px`;

  const started = performance.now();
  const duration = 2100;
  function animate(now) {
    const progress = Math.min(1, (now - started) / duration);
    const segment = progress * (path.length - 1);
    const index = Math.min(path.length - 2, Math.floor(segment));
    const local = segment - index;
    const eased = local * local * (3 - 2 * local);
    const from = path[index];
    const to = path[index + 1];
    const currentX = from.x + (to.x - from.x) * eased;
    const currentY = from.y + (to.y - from.y) * eased;
    ball.style.left = `${(currentX * scaleX) - 9}px`;
    ball.style.top = `${(currentY * scaleY) - 9}px`;

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      const values = plinkoMultipliers[plinkoRisk];
      const normalized = (currentX - 270) / 28;
      let slot = Math.round(normalized) + 4;
      slot = Math.max(0, Math.min(values.length - 1, slot));
      const payout = Math.round(stake * values[slot]);
      balance += payout;
      saveBalance();
      $("#plinkoStatus").textContent = `Слот ${values[slot]}× · Выплата ${payout} FC`;
      setTimeout(() => { ball.style.opacity = "0"; }, 500);
      plinkoRunning = false;
      $("#dropPlinko").disabled = false;
    }
  }
  $("#plinkoStatus").textContent = "Шарик летит...";
  requestAnimationFrame(animate);
});

/* Durak */
let durakDeck = [];
let durakPlayer = [];
let durakDealer = [];
let durakTable = [];
let trumpSuit = "";
let durakRound = 1;
let durakSelected = null;
let durakAttacker = "player";
let durakPhase = "idle";
let durakStake = 0;
let durakGameActive = false;
let durakTimer = 0;

const rankValue = { "6":6, "7":7, "8":8, "9":9, "10":10, "J":11, "Q":12, "K":13, "A":14 };
const suitSymbols = { "♠":"♠", "♥":"♥", "♦":"♦", "♣":"♣" };

setStepper("#durakMinus", "#durakPlus", "#durakBet");

function cardBeats(card, other) {
  if (card.suit === other.suit) return rankValue[card.rank] > rankValue[other.rank];
  return card.suit === trumpSuit && other.suit !== trumpSuit;
}

function durakCardElement(card, extraClass = "") {
  const element = document.createElement("div");
  const isRed = card.suit === "♥" || card.suit === "♦";
  element.className = `card${isRed ? " red" : ""}${extraClass}`;
  const rank = document.createElement("span");
  rank.textContent = card.rank;
  const suit = document.createElement("b");
  suit.textContent = suitSymbols[card.suit];
  element.append(rank, suit);
  return element;
}

function renderDurakTable() {
  const pile = $("#durakTable");
  pile.replaceChildren();
  if (durakTable.length === 0) {
    const empty = document.createElement("span");
    empty.className = "table-empty";
    empty.textContent = durakGameActive ? "Выберите действие" : "Здесь появятся карты";
    pile.appendChild(empty);
    return;
  }

  durakTable.forEach(({attack, defense, transferred}) => {
    const pair = document.createElement("div");
    pair.className = "table-pair";
    const attackCard = durakCardElement(attack, " table-card card-enter");
    pair.appendChild(attackCard);
    if (defense) pair.appendChild(durakCardElement(defense, " table-card defense-card card-enter"));
    else {
      const empty = document.createElement("span");
      empty.className = "defense-slot";
      empty.textContent = "·";
      pair.appendChild(empty);
    }
    if (transferred) {
      const badge = document.createElement("span");
      badge.className = "transfer-badge";
      badge.textContent = "перевод";
      pair.appendChild(badge);
    }
    pile.appendChild(pair);
  });
}

function canThrowIn(card) {
  const ranksOnTable = new Set(durakTable.flatMap(({attack, defense}) =>
    [attack, defense].filter(Boolean).map((tableCard) => tableCard.rank)
  ));
  const defenderHand = durakAttacker === "player" ? durakDealer : durakPlayer;
  return durakTable.length < Math.min(6, defenderHand.length) && ranksOnTable.has(card.rank);
}

function selectedCard() {
  return durakSelected === null ? null : durakPlayer[durakSelected] || null;
}

function updateDurakControls() {
  const card = selectedCard();
  const playerAttacking = durakAttacker === "player";
  const playerAttackPhase = durakGameActive && playerAttacking &&
    (durakPhase === "player-attack" || durakPhase === "player-throw");
  const canAttack = durakGameActive && playerAttacking &&
    (durakPhase === "player-attack" || durakPhase === "player-throw") &&
    card && (durakTable.length === 0 || canThrowIn(card));
  const isDefending = durakGameActive && !playerAttacking && durakPhase === "player-defend";
  const openAttack = durakTable.length === 1 && !durakTable[0]?.defense;
  const canTransfer = isDefending && openAttack && card && card.rank === durakTable[0].attack.rank;
  const canDefend = isDefending && card && durakTable.some(({attack, defense}) => !defense && cardBeats(card, attack));
  const transferAvailable = isDefending && openAttack &&
    durakPlayer.some((playerCard) => playerCard.rank === durakTable[0].attack.rank);

  $("#durakDeal").disabled = durakGameActive;
  $("#durakDeal").hidden = durakGameActive;
  $("#durakAttack").disabled = !canAttack;
  $("#durakAttack").hidden = !playerAttackPhase;
  $("#durakNotTransfer").disabled = !canDefend;
  $("#durakNotTransfer").hidden = !isDefending;
  $("#durakTransfer").disabled = !canTransfer;
  $("#durakTransfer").hidden = !transferAvailable;
  $("#durakPass").disabled = !(durakGameActive && playerAttacking && durakPhase === "player-throw");
  $("#durakPass").hidden = !durakGameActive || !playerAttacking || durakPhase !== "player-throw";
  $("#durakTake").disabled = !isDefending;
  $("#durakTake").hidden = !isDefending;
  $("#durakBet").disabled = durakGameActive;
  $("#durakMinus").disabled = durakGameActive;
  $("#durakPlus").disabled = durakGameActive;
}

function renderDurakHands() {
  const player = $("#durakPlayer");
  player.replaceChildren();
  durakPlayer.forEach((card, index) => {
    const element = durakCardElement(card, ` durak-card${durakSelected === index ? " selected" : ""}`);
    element.addEventListener("click", () => {
      if (!durakGameActive || !["player-attack","player-throw","player-defend"].includes(durakPhase)) return;
      durakSelected = index;
      renderDurakHands();
      updateDurakControls();
    });
    player.appendChild(element);
  });

  const dealer = $("#durakDealer");
  dealer.replaceChildren();
  durakDealer.forEach((_, index) => {
    const card = document.createElement("div");
    card.className = "card card-back dealer-card";
    card.style.setProperty("--card-index", index);
    dealer.appendChild(card);
  });
  $("#playerCardCount").textContent = `${durakPlayer.length} карт`;
  $("#dealerCardCount").textContent = `${durakDealer.length} карт`;
  renderDurakTable();
  updateDurakControls();
}

function setDurakStatus(message, indicator = message) {
  $("#durakStatus").textContent = message;
  $("#durakTurn").textContent = indicator;
}

function removePlayerCard() {
  const [card] = durakPlayer.splice(durakSelected, 1);
  durakSelected = null;
  return card;
}

function lowestCard(cards) {
  return [...cards].sort((a, b) => {
    const trumpDiff = Number(a.suit === trumpSuit) - Number(b.suit === trumpSuit);
    return trumpDiff || rankValue[a.rank] - rankValue[b.rank];
  })[0];
}

function drawDurakHand(side) {
  const hand = side === "player" ? durakPlayer : durakDealer;
  while (hand.length < 6 && durakDeck.length) hand.push(durakDeck.pop());
}

function finishDurakRound(defenderTakesCards) {
  const attacker = durakAttacker;
  const defender = attacker === "player" ? "dealer" : "player";
  if (defenderTakesCards) {
    const hand = defender === "player" ? durakPlayer : durakDealer;
    durakTable.forEach(({attack, defense}) => {
      hand.push(attack);
      if (defense) hand.push(defense);
    });
  } else {
    durakAttacker = defender;
  }

  durakTable = [];
  durakSelected = null;
  durakRound++;
  const first = durakAttacker;
  drawDurakHand(first);
  drawDurakHand(first === "player" ? "dealer" : "player");
  renderDurakHands();

  const playerOut = durakDeck.length === 0 && durakPlayer.length === 0;
  const dealerOut = durakDeck.length === 0 && durakDealer.length === 0;
  if (playerOut || dealerOut) {
    endDurakGame(playerOut && dealerOut ? "draw" : playerOut ? "win" : "loss");
    return;
  }

  $("#durakRound").textContent = `Раунд ${durakRound}`;
  if (durakAttacker === "player") {
    durakPhase = "player-attack";
    setDurakStatus(defenderTakesCards ? "Дилер взял карты. Ваш ход в атаке" : "Вы отбились. Ваш ход в атаке", "Ваша атака");
  } else {
    durakPhase = "dealer-attack";
    setDurakStatus(defenderTakesCards ? "Вы взяли карты. Дилер атакует снова" : "Дилер отбился. Теперь он атакует", "Ход дилера");
    scheduleDealerAttack();
  }
  updateDurakControls();
}

function endDurakGame(result) {
  durakGameActive = false;
  durakPhase = "finished";
  durakTable = [];
  durakSelected = null;
  if (result === "win") {
    balance += durakStake * 2;
    setDurakStatus(`Вы вышли первым! Выигрыш ${durakStake * 2} FC`, "Победа");
  } else if (result === "draw") {
    balance += durakStake;
    setDurakStatus(`Ничья. Ставка ${durakStake} FC возвращена`, "Ничья");
  } else {
    setDurakStatus("Карты закончились. В этот раз победил дилер", "Поражение");
  }
  saveBalance();
  $("#durakDeal").disabled = false;
  $("#durakDeal").textContent = "НОВАЯ ПАРТИЯ";
  renderDurakHands();
}

function playerAttack() {
  if (!$("#durakAttack").disabled) {
    const card = removePlayerCard();
    durakTable.push({attack:card, defense:null, transferred:false});
    durakPhase = "dealer-defend";
    setDurakStatus("Дилер подбирает карту для отбоя...", "Ход дилера");
    renderDurakHands();
    durakTimer = window.setTimeout(dealerDefend, 550);
  }
}

function dealerDefend() {
  if (!durakGameActive || durakPhase !== "dealer-defend") return;
  const uncovered = durakTable.find((pair) => !pair.defense);
  if (!uncovered) {
    durakPhase = "player-throw";
    setDurakStatus("Дилер отбился. Можно подкинуть карту или пройти", "Ваш ход");
    updateDurakControls();
    return;
  }
  const options = durakDealer.filter((card) => cardBeats(card, uncovered.attack));
  if (!options.length) {
    setDurakStatus("Дилер не может отбиться и забирает карты", "Дилер берёт");
    durakTimer = window.setTimeout(() => finishDurakRound(true), 650);
    return;
  }
  const chosen = lowestCard(options);
  durakDealer.splice(durakDealer.indexOf(chosen), 1);
  uncovered.defense = chosen;
  renderDurakHands();
  setDurakStatus("Дилер отбивается", "Дилер отбивается");
  durakTimer = window.setTimeout(dealerDefend, 500);
}

function playerThrowIn() {
  if (!$("#durakAttack").disabled) {
    const card = removePlayerCard();
    durakTable.push({attack:card, defense:null, transferred:false});
    durakPhase = "dealer-defend";
    setDurakStatus("Дилер отвечает на подкинутую карту...", "Ваш подкид");
    renderDurakHands();
    durakTimer = window.setTimeout(dealerDefend, 500);
  }
}

function playerPass() {
  if ($("#durakPass").disabled) return;
  setDurakStatus("Вы пасуете. Карты убираются со стола", "Пас");
  durakPhase = "resolving";
  durakTimer = window.setTimeout(() => finishDurakRound(false), 500);
}

function scheduleDealerAttack() {
  durakPhase = "dealer-attack";
  updateDurakControls();
  durakTimer = window.setTimeout(() => {
    if (!durakGameActive || durakPhase !== "dealer-attack") return;
    if (!durakDealer.length) {
      finishDurakRound(false);
      return;
    }
    const card = lowestCard(durakDealer);
    durakDealer.splice(durakDealer.indexOf(card), 1);
    durakTable.push({attack:card, defense:null, transferred:false});
    durakPhase = "player-defend";
    renderDurakHands();
    setDurakStatus("Выберите: отбиться, перевести или взять карты", "Ваша защита");
  }, 600);
}

function playerDefend() {
  const card = selectedCard();
  if (!card || $("#durakNotTransfer").disabled) return;
  const pair = durakTable.find(({attack, defense}) => !defense && cardBeats(card, attack));
  if (!pair) return;
  durakPlayer.splice(durakSelected, 1);
  durakSelected = null;
  pair.defense = card;
  durakPhase = "dealer-throw";
  renderDurakHands();
  setDurakStatus("Вы отбились. Дилер решает, подкинуть ли карту", "Отбой");
  durakTimer = window.setTimeout(dealerThrowIn, 550);
}

function playerTransfer() {
  const card = selectedCard();
  if (!card || $("#durakTransfer").disabled) return;
  durakPlayer.splice(durakSelected, 1);
  durakSelected = null;
  durakTable.push({attack:card, defense:null, transferred:true});
  durakAttacker = "player";
  durakPhase = "dealer-defend";
  renderDurakHands();
  setDurakStatus("Перевод принят. Теперь дилер должен отбиться от обеих карт", "Переводной");
  durakTimer = window.setTimeout(dealerDefend, 600);
}

function dealerThrowIn() {
  if (!durakGameActive || durakPhase !== "dealer-throw") return;
  const maxAttacks = Math.min(6, durakPlayer.length);
  const ranksOnTable = new Set(durakTable.flatMap(({attack, defense}) =>
    [attack, defense].filter(Boolean).map((card) => card.rank)
  ));
  const canAdd = durakTable.length < maxAttacks;
  const options = canAdd ? durakDealer.filter((card) => ranksOnTable.has(card.rank)) : [];
  if (options.length && Math.random() < 0.6) {
    const card = lowestCard(options);
    durakDealer.splice(durakDealer.indexOf(card), 1);
    durakTable.push({attack:card, defense:null, transferred:false});
    durakPhase = "player-defend";
    renderDurakHands();
    setDurakStatus("Дилер подкинул карту. Ваш ход", "Защищайтесь");
    return;
  }
  setDurakStatus("Дилер пасует. Вы отбились", "Раунд закрыт");
  durakPhase = "resolving";
  durakTimer = window.setTimeout(() => finishDurakRound(false), 500);
}

function playerTakeCards() {
  if ($("#durakTake").disabled) return;
  setDurakStatus("Вы забираете карты со стола", "Взять карты");
  durakPhase = "resolving";
  durakTimer = window.setTimeout(() => finishDurakRound(true), 500);
}

$("#durakDeal").addEventListener("click", () => {
  if (durakGameActive) return;
  const stake = validStake($("#durakBet"));
  if (!stake) {
    $("#durakStatus").textContent = "Проверьте ставку и баланс";
    return;
  }
  window.clearTimeout(durakTimer);
  durakStake = stake;
  balance -= stake;
  saveBalance();
  durakDeck = makeDeck(["6","7","8","9","10","J","Q","K","A"]);
  durakPlayer = [];
  durakDealer = [];
  for (let i = 0; i < 6; i++) {
    durakPlayer.push(durakDeck.pop());
    durakDealer.push(durakDeck.pop());
  }
  trumpSuit = durakDeck[0].suit;
  durakAttacker = "player";
  durakTable = [];
  durakRound = 1;
  durakSelected = null;
  durakGameActive = true;
  durakPhase = "player-attack";
  $("#trumpSuit").textContent = trumpSuit;
  $("#durakRound").textContent = "Раунд 1";
  $("#durakDeal").textContent = "ПАРТИЯ ИДЁТ";
  setDurakStatus("Выберите карту и начните атаку", "Ваша атака");
  renderDurakHands();
});

$("#durakAttack").addEventListener("click", () => {
  if (durakPhase === "player-attack") playerAttack();
  else if (durakPhase === "player-throw") playerThrowIn();
});
$("#durakPass").addEventListener("click", playerPass);
$("#durakNotTransfer").addEventListener("click", playerDefend);
$("#durakTransfer").addEventListener("click", playerTransfer);
$("#durakTake").addEventListener("click", playerTakeCards);
updateDurakControls();
