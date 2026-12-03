const $ = id => document.getElementById(id);
const screens = ["home","game","online","tutorial"];
function show(name){screens.forEach(s=>$(s).classList.toggle("hidden",s!==name));}
document.querySelectorAll("[data-screen]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.screen);if(b.dataset.screen==="local")startLocal();}));
document.querySelectorAll("[data-home]").forEach(b=>b.addEventListener("click",()=>{if(unsubRoom)unsubRoom();unsubRoom=null;roomId=null;show("home");}));
let game, selected=null, legalTargets=[], lastMove=null, flipped=false, mode="local", roomId=null, playerColor="w", playerName="Player", unsubRoom=null, firebaseDb=null, roomRef=null, applyingRemote=false;
const glyph={w:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},b:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}};
function startLocal(){mode="local";game=new Chess();selected=null;lastMove=null;flipped=false;$("white-name").textContent="White";$("black-name").textContent="Black";$("online-info").classList.add("hidden");$("copy-room").classList.add("hidden");render();}
function render(){
  if(!game)return;const board=$("board");board.innerHTML="";const rows=flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7],cols=flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
  rows.forEach(r=>cols.forEach(c=>{const sq=String.fromCharCode(97+c)+(8-r),piece=game.get(sq),el=document.createElement("button");el.className="square "+((r+c)%2?"dark":"light");el.setAttribute("aria-label",sq+(piece?`, ${piece.color==="w"?"white":"black"} ${piece.type}`:""));if(selected===sq)el.classList.add("selected");if(lastMove&&(lastMove.from===sq||lastMove.to===sq))el.classList.add("last");const moves=legalTargets.filter(m=>m.to===sq);if(moves.length)el.classList.add(piece?"capture":"target");if(piece){const span=document.createElement("span");span.className="piece";span.textContent=glyph[piece.color][piece.type];el.append(span);}if(moves.length&&!piece){const dot=document.createElement("i");dot.className="dot";el.append(dot);}if(c===0){const coord=document.createElement("span");coord.className="coords";coord.textContent=8-r;el.append(coord);}if(r===7){const coord=document.createElement("span");coord.className="coords";coord.style.left="auto";coord.style.right="4px";coord.style.top="auto";coord.style.bottom="3px";coord.textContent=String.fromCharCode(97+c);el.append(coord);}el.addEventListener("click",()=>squareClick(sq));board.append(el);}));
  const turn=game.turn(),over=game.game_over();$("status").textContent=over?(game.in_checkmate()?"Checkmate!":game.in_stalemate()?"Draw by stalemate":"Game over"):(turn==="w"?"White":"Black")+" to move";$("status-note").textContent=game.in_check()?"Check! Your king is under attack.":over?"Start a new game to play again.":"Select a piece to see its legal moves.";
  $("white-dot").classList.toggle("active",turn==="w"&&!over);$("black-dot").classList.toggle("active",turn==="b"&&!over);$("white-caption").textContent=turn==="w"?"To move":"Waiting";$("black-caption").textContent=turn==="b"?"To move":"Waiting";
  const history=game.history();$("moves").innerHTML=history.length?history.reduce((a,m,i)=>{if(i%2===0)a.push(`<li>${Math.floor(i/2)+1}. ${m}</li>`);else a[a.length-1]=a[a.length-1].replace("</li>",` &nbsp; ${m}</li>`);return a;},[]).join(""):'<li class="empty">The first move is yours.</li>';
}
function squareClick(sq){
  if(game.game_over())return;if(mode==="online"&&game.turn()!==playerColor){toast("Wait for your opponent's move.");return;}
  const piece=game.get(sq);
  if(selected){const target=legalTargets.find(m=>m.to===sq);if(target){makeMove(selected,sq);return;}}
  if(piece&&piece.color===game.turn()){selected=sq;legalTargets=game.moves({square:sq,verbose:true});render();}else{selected=null;legalTargets=[];render();}
}
async function makeMove(from,to){
  let promotion="q";if(game.get(from)?.type==="p"&&(to[1]==="8"||to[1]==="1")){const choice=prompt("Promote pawn to: q (queen), r (rook), b (bishop), or n (knight)","q");promotion=["q","r","b","n"].includes((choice||"q").toLowerCase())?(choice||"q").toLowerCase():"q";}
  const move=game.move({from,to,promotion});if(!move)return;lastMove=move;selected=null;legalTargets=[];render();
  if(mode==="online"&&roomRef&&!applyingRemote){try{await roomRef.update({fen:game.fen(),history:game.history(),lastMove:{from,to},updatedAt:Date.now()});}catch(e){toast("Could not sync move. Check your connection.");}}
}
$("undo").addEventListener("click",()=>{if(mode==="online"){toast("Undo is disabled in online games.");return;}game.undo();lastMove=null;selected=null;legalTargets=[];render();});
$("restart").addEventListener("click",()=>{if(mode==="online"){toast("Start a new room for a new online game.");return;}startLocal();});
$("flip").addEventListener("click",()=>{flipped=!flipped;render();});
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200);}
const lessons=[
["♙","The pawn","Pawns move forward one square. On their first move, they may move forward two squares. They capture diagonally. A pawn that reaches the opposite end can be promoted, usually to a queen."],
["♖","The rook","Rooks move any number of squares horizontally or vertically. They cannot jump over other pieces."],
["♗","The bishop","Bishops move diagonally any number of squares. Each bishop stays on the same color of square for the whole game."],
["♘","The knight","Knights move in an L shape: two squares in one direction, then one square sideways. They are the only pieces that can jump over other pieces."],
["♕","The queen","The queen combines the rook and bishop: she moves any number of squares in a straight line or diagonally."],
["♔","The king","The king moves one square in any direction. Keep it safe! Check means the king is attacked. Checkmate means there is no legal way to escape, and the game ends."]
];let lessonIndex=0;
function renderLesson(){const l=lessons[lessonIndex];$("lesson-icon").textContent=l[0];$("lesson-title").textContent=l[1];$("lesson-text").textContent=l[2];$("lesson-count").textContent=`LESSON ${lessonIndex+1} OF ${lessons.length}`;$("progress-bar").style.width=((lessonIndex+1)/lessons.length*100)+"%";$("lesson-prev").disabled=lessonIndex===0;$("lesson-next").textContent=lessonIndex===lessons.length-1?"Back to menu ✓":"Next lesson →";}
$("lesson-prev").addEventListener("click",()=>{lessonIndex=Math.max(0,lessonIndex-1);renderLesson();});$("lesson-next").addEventListener("click",()=>{if(lessonIndex===lessons.length-1){show("home");lessonIndex=0;}else lessonIndex++;renderLesson();});renderLesson();

// Online mode: Firebase Realtime Database. Add your own project's config in firebase-config.js.
async function firebase(){if(firebaseDb)return firebaseDb;try{const cfg=await import("./firebase-config.js");const {initializeApp}=await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");const {getDatabase,ref,set,update,onValue,get}=await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js");const app=initializeApp(cfg.firebaseConfig);firebaseDb={db:getDatabase(app),ref,set,update,onValue,get};return firebaseDb;}catch(e){throw new Error("Online play isn't configured yet. Follow the Firebase setup in README.md.");}}
$("create-room").addEventListener("click",async()=>{try{playerName=$("player-name").value.trim()||"White";const f=await firebase(),code=Math.random().toString(36).slice(2,8).toUpperCase();roomId=code;playerColor="w";roomRef=f.ref(f.db,"rooms/"+code);game=new Chess();await f.set(roomRef,{fen:game.fen(),white:playerName,black:"Waiting for player",status:"waiting",history:[]});beginOnline(f);show("game");$("white-name").textContent=playerName;$("black-name").textContent="Waiting for player";$("online-info").classList.remove("hidden");$("online-info").textContent="Room code: "+code+" · Share this code with your opponent.";$("copy-room").classList.remove("hidden");render();}catch(e){$("online-error").textContent=e.message;}});
$("join-room").addEventListener("click",async()=>{try{playerName=$("player-name").value.trim()||"Black";const code=$("room-input").value.trim().toUpperCase();if(code.length!==6)throw new Error("Enter a 6-character room code.");const f=await firebase();roomId=code;roomRef=f.ref(f.db,"rooms/"+code);const snap=await f.get(roomRef);if(!snap.exists())throw new Error("Room not found. Check the code.");const data=snap.val();if(data.black&&data.black!=="Waiting for player")throw new Error("This room already has two players.");playerColor="b";game=new Chess(data.fen);await f.update(roomRef,{black:playerName,status:"playing"});beginOnline(f);show("game");$("white-name").textContent=data.white||"White";$("black-name").textContent=playerName;$("online-info").classList.remove("hidden");$("online-info").textContent="Joined room "+code+" · You are Black.";$("copy-room").classList.remove("hidden");render();}catch(e){$("online-error").textContent=e.message;}});
function beginOnline(f){if(unsubRoom)unsubRoom();unsubRoom=f.onValue(roomRef,snap=>{if(!snap.exists())return;const data=snap.val();if(data.fen&&data.fen!==game.fen()){applyingRemote=true;game=new Chess(data.fen);lastMove=data.lastMove||null;applyingRemote=false;render();}if(data.white)$("white-name").textContent=data.white;if(data.black)$("black-name").textContent=data.black;});}
$("copy-room").addEventListener("click",async()=>{if(roomId){try{await navigator.clipboard.writeText(roomId);toast("Room code copied.");}catch(e){toast("Room code: "+roomId);}}});

