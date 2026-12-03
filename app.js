const $ = id => document.getElementById(id);
const screenIds = ["home", "game", "online", "tutorial"];

// The menu uses data-screen="local"; local games are shown in the game screen.
function show(name) {
  const screen = name === "local" ? "game" : name;
  screenIds.forEach(id => $(id).classList.toggle("hidden", id !== screen));
}

document.querySelectorAll("[data-screen]").forEach(button => {
  button.addEventListener("click", () => {
    show(button.dataset.screen);
    if (button.dataset.screen === "local") startLocal();
  });
});

document.querySelectorAll("[data-home]").forEach(button => {
  button.addEventListener("click", () => {
    if (unsubRoom) unsubRoom();
    unsubRoom = null;
    roomId = null;
    roomRef = null;
    show("home");
  });
});

let game = null;
let selected = null;
let legalTargets = [];
let lastMove = null;
let flipped = false;
let mode = "local";
let roomId = null;
let playerColor = "w";
let playerName = "Player";
let unsubRoom = null;
let firebaseDb = null;
let roomRef = null;
let applyingRemote = false;

const glyph = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
};

function startLocal() {
  if (typeof Chess !== "function") {
    $("status").textContent = "Chess could not load";
    $("status-note").textContent = "Check your internet connection and reload the page.";
    show("game");
    return;
  }
  mode = "local";
  game = new Chess();
  selected = null;
  lastMove = null;
  flipped = false;
  $("white-name").textContent = "White";
  $("black-name").textContent = "Black";
  $("online-info").classList.add("hidden");
  $("copy-room").classList.add("hidden");
  render();
}

function render() {
  if (!game) return;
  const board = $("board");
  board.innerHTML = "";
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  rows.forEach(r => cols.forEach(c => {
    const square = String.fromCharCode(97 + c) + (8 - r);
    const piece = game.get(square);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "square " + ((r + c) % 2 ? "dark" : "light");
    el.setAttribute("aria-label", square + (piece ? `, ${piece.color === "w" ? "white" : "black"} ${piece.type}` : ""));
    if (selected === square) el.classList.add("selected");
    if (lastMove && (lastMove.from === square || lastMove.to === square)) el.classList.add("last");
    const moves = legalTargets.filter(move => move.to === square);
    if (moves.length) el.classList.add(piece ? "capture" : "target");
    if (piece) {
      const span = document.createElement("span");
      span.className = "piece";
      span.textContent = glyph[piece.color][piece.type];
      el.append(span);
    }
    if (moves.length && !piece) {
      const dot = document.createElement("i");
      dot.className = "dot";
      el.append(dot);
    }
    if (c === 0 || r === 7) {
      const coord = document.createElement("span");
      coord.className = "coords";
      coord.textContent = c === 0 ? 8 - r : String.fromCharCode(97 + c);
      el.append(coord);
    }
    el.addEventListener("click", () => squareClick(square));
    board.append(el);
  }));

  const turn = game.turn();
  const over = game.game_over();
  $("status").textContent = over
    ? (game.in_checkmate() ? "Checkmate!" : game.in_stalemate() ? "Draw by stalemate" : "Game over")
    : (turn === "w" ? "White" : "Black") + " to move";
  $("status-note").textContent = game.in_check()
    ? "Check! Your king is under attack."
    : over ? "Start a new game to play again." : "Select a piece to see its legal moves.";
  $("white-dot").classList.toggle("active", turn === "w" && !over);
  $("black-dot").classList.toggle("active", turn === "b" && !over);
  $("white-caption").textContent = turn === "w" ? "To move" : "Waiting";
  $("black-caption").textContent = turn === "b" ? "To move" : "Waiting";

  const history = game.history();
  $("moves").innerHTML = history.length
    ? history.reduce((items, move, i) => {
        if (i % 2 === 0) items.push(`<li>${Math.floor(i / 2) + 1}. ${move}</li>`);
        else items[items.length - 1] = items[items.length - 1].replace("</li>", ` &nbsp; ${move}</li>`);
        return items;
      }, []).join("")
    : '<li class="empty">The first move is yours.</li>';
}

function squareClick(square) {
  if (!game || game.game_over()) return;
  if (mode === "online" && game.turn() !== playerColor) {
    toast("Wait for your opponent's move.");
    return;
  }
  const piece = game.get(square);
  if (selected) {
    const target = legalTargets.find(move => move.to === square);
    if (target) {
      makeMove(selected, square);
      return;
    }
  }
  if (piece && piece.color === game.turn()) {
    selected = square;
    legalTargets = game.moves({ square, verbose: true });
  } else {
    selected = null;
    legalTargets = [];
  }
  render();
}

async function makeMove(from, to) {
  let promotion = "q";
  if (game.get(from)?.type === "p" && (to[1] === "8" || to[1] === "1")) {
    const choice = prompt("Promote pawn to: q (queen), r (rook), b (bishop), or n (knight)", "q");
    promotion = ["q", "r", "b", "n"].includes((choice || "q").toLowerCase()) ? (choice || "q").toLowerCase() : "q";
  }
  const move = game.move({ from, to, promotion });
  if (!move) return;
  lastMove = move;
  selected = null;
  legalTargets = [];
  render();

  if (mode === "online" && roomRef && !applyingRemote) {
    try {
      const { update } = await firebaseDb;
      await update(roomRef, { fen: game.fen(), history: game.history(), lastMove: { from, to }, updatedAt: Date.now() });
    } catch (error) {
      toast("Move made locally, but sync failed. Check your connection and Firebase rules.");
      console.error("Could not sync move:", error);
    }
  }
}

$("undo").addEventListener("click", () => {
  if (mode === "online") return toast("Undo is disabled in online games.");
  if (game) game.undo();
  lastMove = null;
  selected = null;
  legalTargets = [];
  render();
});
$("restart").addEventListener("click", () => {
  if (mode === "online") return toast("Start a new room for a new online game.");
  startLocal();
});
$("flip").addEventListener("click", () => { flipped = !flipped; render(); });

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

const lessons = [
  ["♙", "The pawn", "Pawns move forward one square. On their first move, they may move forward two squares. They capture diagonally. A pawn that reaches the opposite end can be promoted, usually to a queen."],
  ["♖", "The rook", "Rooks move any number of squares horizontally or vertically. They cannot jump over other pieces."],
  ["♗", "The bishop", "Bishops move diagonally any number of squares. Each bishop stays on the same color of square for the whole game."],
  ["♘", "The knight", "Knights move in an L shape: two squares in one direction, then one square sideways. They are the only pieces that can jump over other pieces."],
  ["♕", "The queen", "The queen combines the rook and bishop: she moves any number of squares in a straight line or diagonally."],
  ["♔", "The king", "The king moves one square in any direction. Keep it safe! Check means the king is attacked. Checkmate means there is no legal way to escape, and the game ends."]
];
let lessonIndex = 0;
function renderLesson() {
  const lesson = lessons[lessonIndex];
  $("lesson-icon").textContent = lesson[0];
  $("lesson-title").textContent = lesson[1];
  $("lesson-text").textContent = lesson[2];
  $("lesson-count").textContent = `LESSON ${lessonIndex + 1} OF ${lessons.length}`;
  $("progress-bar").style.width = `${((lessonIndex + 1) / lessons.length) * 100}%`;
  $("lesson-prev").disabled = lessonIndex === 0;
  $("lesson-next").textContent = lessonIndex === lessons.length - 1 ? "Back to menu ♘" : "Next lesson →";
}
$("lesson-prev").addEventListener("click", () => { lessonIndex = Math.max(0, lessonIndex - 1); renderLesson(); });
$("lesson-next").addEventListener("click", () => {
  if (lessonIndex === lessons.length - 1) { show("home"); lessonIndex = 0; }
  else lessonIndex++;
  renderLesson();
});
renderLesson();

// Online mode uses Firebase Realtime Database. See README.md for one-time setup.
async function firebase() {
  if (firebaseDb) return firebaseDb;
  firebaseDb = (async () => {
    try {
      const cfg = await import("./firebase-config.js");
      const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
      const database = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js");
      const app = initializeApp(cfg.firebaseConfig);
      return { db: database.getDatabase(app), ...database };
    } catch (error) {
      console.error("Firebase setup failed:", error);
      throw new Error("Online play is not configured. Follow the Firebase setup in README.md, then reload.");
    }
  })();
  return firebaseDb;
}

function setOnlineError(error) {
  $("online-error").textContent = error?.message || "Something went wrong. Please try again.";
}
$("create-room").addEventListener("click", async () => {
  setOnlineError("");
  try {
    playerName = $("player-name").value.trim() || "White";
    const f = await firebase();
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    roomId = code;
    playerColor = "w";
    mode = "online";
    roomRef = f.ref(f.db, "rooms/" + code);
    game = new Chess();
    await f.set(roomRef, { fen: game.fen(), white: playerName, black: "Waiting for player", status: "waiting", history: [], createdAt: Date.now() });
    beginOnline(f);
    $("white-name").textContent = playerName;
    $("black-name").textContent = "Waiting for player";
    $("online-info").textContent = `Room code: ${code} · Share this code with your opponent.`;
    $("online-info").classList.remove("hidden");
    $("copy-room").classList.remove("hidden");
    $("room-input").value = code;
    show("game");
    render();
  } catch (error) { setOnlineError(error); }
});

$("join-room").addEventListener("click", async () => {
  setOnlineError("");
  try {
    playerName = $("player-name").value.trim() || "Black";
    const code = $("room-input").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("Enter a 6-character room code.");
    const f = await firebase();
    const ref = f.ref(f.db, "rooms/" + code);
    const result = await f.runTransaction(ref, data => {
      if (!data || !data.fen || (data.black && data.black !== "Waiting for player")) return;
      data.black = playerName;
      data.status = "playing";
      return data;
    });
    if (!result.committed) throw new Error("Room not found or it already has two players.");
    roomId = code;
    roomRef = ref;
    playerColor = "b";
    mode = "online";
    game = new Chess(result.snapshot.val().fen);
    beginOnline(f);
    $("white-name").textContent = result.snapshot.val().white || "White";
    $("black-name").textContent = playerName;
    $("online-info").textContent = `Joined room ${code} · You are Black.`;
    $("online-info").classList.remove("hidden");
    $("copy-room").classList.remove("hidden");
    show("game");
    render();
  } catch (error) { setOnlineError(error); }
});

function beginOnline(f) {
  if (unsubRoom) unsubRoom();
  unsubRoom = f.onValue(roomRef, snapshot => {
    if (!snapshot.exists()) return;
    const data = snapshot.val();
    if (data.fen && game && data.fen !== game.fen()) {
      applyingRemote = true;
      game = new Chess(data.fen);
      lastMove = data.lastMove || null;
      selected = null;
      legalTargets = [];
      applyingRemote = false;
      render();
    }
    if (data.white) $("white-name").textContent = data.white;
    if (data.black) $("black-name").textContent = data.black;
  }, error => {
    console.error("Room listener failed:", error);
    toast("Lost connection to the online room. Check Firebase rules and your connection.");
  });
}

$("copy-room").addEventListener("click", async () => {
  if (!roomId) return;
  try { await navigator.clipboard.writeText(roomId); toast("Room code copied."); }
  catch { toast("Room code: " + roomId); }
});
