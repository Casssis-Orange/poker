// ---------------- グローバル変数 ----------------
let players=[], deck=[], board=[], step=0, pot=0, currentBet=0, currentTurnIndex=0, history=[];

const suits = ["♠","♥","♦","♣"];
const ranks = ["2","3","4","5","6","7","8","9","T","J","Q","K","A"];
const HAND_NAME = {9:"ロイヤルフラッシュ",8:"ストレートフラッシュ",7:"フォーカード",6:"フルハウス",5:"フラッシュ",4:"ストレート",3:"スリーカード",2:"ツーペア",1:"ワンペア",0:"ハイカード"};

// ---------------- デッキ関数 ----------------
function createDeck(){const d=[];suits.forEach(s=>ranks.forEach(r=>d.push({rank:r,suit:s})));return d;}
function dealHand(deck,num){return deck.splice(0,num);}
function cardImage(card){const suitMap={"♠":"S","♥":"H","♦":"D","♣":"C"};return `cards/${card.rank}${suitMap[card.suit]}.png`;}
function showCardsHTML(cards){return cards.map(c=>`<img src="${cardImage(c)}">`).join("");}

// ---------------- UI更新 ----------------
function updateUI(){
  const container = document.getElementById("players-container");
  container.innerHTML = "";

  const table = document.getElementById("table");
  const tableWidth = table.clientWidth;
  const tableHeight = table.clientHeight;

  const radius = Math.min(tableWidth, tableHeight)/2 - 120;
  const centerX = tableWidth/2;
  const centerY = tableHeight/2;
  const n = players.length;

  players.forEach((p, i) => {
    const angle = (2 * Math.PI / n) * i - Math.PI / 2;
    const x = centerX + radius * Math.cos(angle) - 70;
    const y = centerY + radius * Math.sin(angle) - 45;

    let div = document.createElement("div");
    div.className = "player " + (p.active ? "" : "inactive");
    if (i === currentTurnIndex) div.classList.add("active-turn");

    let roleLabel = "";
    if (p.role === "BTN") roleLabel = " (BTN)";
    else if (p.role === "SB") roleLabel = " (SB)";
    else if (p.role === "BB") roleLabel = " (BB)";

    div.style.left = x + "px";
    div.style.top = y + "px";
    div.innerHTML = `<div>${p.name}${roleLabel}</div>
                     <div>チップ: ${p.chips}</div>
                     <div class="player-hand">${showCardsHTML(p.hand)}</div>`;
    container.appendChild(div);
  });

  document.getElementById("board").innerHTML = showCardsHTML(board);
  document.getElementById("pot").textContent = pot;
  document.getElementById("current-turn").textContent = players[currentTurnIndex].name;
  document.getElementById("history").innerHTML = history.join("<br>");
}

// ---------------- ゲーム開始 ----------------
function startGame(){
  deck=createDeck().sort(()=>Math.random()-0.5);
  board=[]; step=0; pot=0; currentBet=0; currentTurnIndex=0; history=[];
  players.forEach(p=>{p.hand=dealHand(deck,2); p.bet=0; p.acted=false; p.active=true;});

  // BTN/SB/BB
  players.forEach(p=>p.role="");
  players[0].role="BTN";
  players[1].role="SB";
  players[2].role="BB";

  // スタック5000, SB20, BB40
  const sbPlayer=players.find(p=>p.role==="SB");
  const bbPlayer=players.find(p=>p.role==="BB");
  sbPlayer.chips=5000-20; bbPlayer.chips=5000-40;
  sbPlayer.bet=20; bbPlayer.bet=40;
  players.forEach(p=>{ if(p.role!=="SB"&&p.role!=="BB") p.chips=5000; });

  pot=60;
  currentBet=40;
  currentTurnIndex=3%players.length;

  updateUI();
}

// ---------------- アクション ----------------
function playerAction(action){
  const player=players[currentTurnIndex];
  let amount=parseInt(document.getElementById("action-amount").value)||50;
  amount=Math.min(amount,player.chips);

  if(action==="raise" && amount<currentBet*2){ alert("レイズは現在のベットの2倍以上必要です！"); return; }

  if(action==="bet" || action==="raise"){ 
    if(action==="raise") amount += currentBet-player.bet; 
    player.chips-=amount; pot+=amount; player.bet+=amount; 
    currentBet=Math.max(currentBet,player.bet); 
    history.push(`${player.name}: ${action} ${amount}`);
  }
  else if(action==="call"){ 
    let callAmount=currentBet-player.bet; 
    callAmount=Math.min(callAmount,player.chips); 
    player.chips-=callAmount; pot+=callAmount; player.bet+=callAmount; 
    history.push(`${player.name}: call ${callAmount}`); 
  }
  else if(action==="allin"){ 
    let allinAmount=player.chips; 
    player.chips=0; pot+=allinAmount; player.bet+=allinAmount; 
    currentBet=Math.max(currentBet,player.bet); history.push(`${player.name}: allin ${allinAmount}`); 
  }
  else if(action==="fold"){ 
    player.active=false; history.push(`${player.name}: fold`); 
  }

  player.acted=true;

  do{ currentTurnIndex=(currentTurnIndex+1)%players.length; } while(!players[currentTurnIndex].active);

  updateUI(); maybeAdvanceBoard();
}

// ---------------- ボード進行 ----------------
function maybeAdvanceBoard(){
  const activePlayers=players.filter(p=>p.active);
  if(activePlayers.length<=1){
    if(activePlayers.length===1){ alert(activePlayers[0].name+" の勝ち！（全員フォールド）"); activePlayers[0].chips+=pot; pot=0; }
    startGame(); return;
  }
  const betAmount=Math.max(...activePlayers.map(p=>p.bet));
  if(activePlayers.every(p=>p.acted && p.bet===betAmount)){
    if(step===0){ board.push(...deck.splice(0,3)); step++; }
    else if(step===1 || step===2){ board.push(deck.splice(0,1)[0]); step++; }
    else if(step>2){ judgeWinner(); startGame(); return; }
    players.forEach(p=>{p.acted=false; p.bet=0;});
    currentBet=0;
  }
}

// ---------------- 勝者判定 ----------------
function judgeWinner(){
  const activePlayers=players.filter(p=>p.active);
  let bestPlayer=null, bestHand=null;
  activePlayers.forEach(p=>{
    const h=getBestHand([...p.hand,...board]); p.bestHand=h;
    if(!bestHand||h.rank>bestHand.rank){bestHand=h; bestPlayer=p;}
    else if(h.rank===bestHand.rank){
      for(let i=0;i<h.kickers.length;i++){
        if(h.kickers[i]>bestHand.kickers[i]){bestHand=h; bestPlayer=p; break;}
        else if(h.kickers[i]<bestHand.kickers[i]) break;
      }
    }
  });
  document.getElementById("winner").textContent=bestPlayer.name+" の勝ち！ ("+HAND_NAME[bestPlayer.bestHand.rank]+")";
  bestPlayer.chips+=pot;
  pot=0;
}

// ---------------- プレイヤー初期化 ----------------
players=[
  {name:"P1",chips:5000,hand:[],acted:false,bet:0,active:true},
  {name:"P2",chips:5000,hand:[],acted:false,bet:0,active:true},
  {name:"P3",chips:5000,hand:[],acted:false,bet:0,active:true},
  {name:"P4",chips:5000,hand:[],acted:false,bet:0,active:true},
];

// ---------------- 役判定関数 ----------------
function combinations(array,k){const results=[];function comb(start,path){if(path.length===k){results.push(path);return;}for(let i=start;i<array.length;i++)comb(i+1,path.concat([array[i]]));}comb(0,[]);return results;}
function evaluate5(cards){
  const rankMap={"2":2,"3":3,"4":4,"5":5,"6":6,"7":7,"8":8,"9":9,"T":10,"J":11,"Q":12,"K":13,"A":14};
  const counts={}, suitsCount={};
  const values=cards.map(c=>c.rank); values.forEach(v=>counts[v]=(counts[v]||0)+1);
  cards.forEach(c=>suitsCount[c.suit]=(suitsCount[c.suit]||0)+1);
  const countValues=Object.values(counts).sort((a,b)=>b-a);
  const isFlush=Object.values(suitsCount).some(c=>c===5);
  const sorted=Array.from(new Set(values.map(v=>rankMap[v]))).sort((a,b)=>a-b);
  let isStraight=false;
  for(let i=0;i<=sorted.length-5;i++){if(sorted[i+4]-sorted[i]===4)isStraight=true;}
  if(sorted.includes(14)&&sorted.includes(2)&&sorted.includes(3)&&sorted.includes(4)&&sorted.includes(5))isStraight=true;
  if(isStraight&&isFlush&&sorted.includes(14))return {rank:9,kickers:sorted};
  if(isStraight&&isFlush)return {rank:8,kickers:sorted};
  if(countValues[0]===4)return {rank:7,kickers:sorted};
  if(countValues[0]===3 && countValues[1]>=2)return {rank:6,kickers:sorted};
  if(isFlush)return {rank:5,kickers:sorted};
  if(isStraight)return {rank:4,kickers:sorted};
  if(countValues[0]===3)return {rank:3,kickers:sorted};
  if(countValues[0]===2 && countValues[1]===2)return {rank:2,kickers:sorted};
  if(countValues[0]===2)return {rank:1,kickers:sorted};
  return {rank:0,kickers:sorted};
}
function getBestHand(cards){const combs=combinations(cards,5);let best=null;combs.forEach(c=>{const e=evaluate5(c);if(!best||e.rank>best.rank)best=e;else if(e.rank===best.rank){for(let i=0;i<e.kickers.length;i++){if(e.kickers[i]>best.kickers[i]){best=e;break;}else if(e.kickers[i]<best.kickers[i])break;}}});return best;}

// ---------------- DOM読み込み後にイベント登録 ----------------
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("betBtn").addEventListener("click",()=>playerAction("bet"));
  document.getElementById("callBtn").addEventListener("click",()=>playerAction("call"));
  document.getElementById("foldBtn").addEventListener("click",()=>playerAction("fold"));
  document.getElementById("allinBtn").addEventListener("click",()=>playerAction("allin"));

  startGame(); // ゲーム開始
});


