let config = JSON.parse(localStorage.getItem('lotteryConfig')) || null;
let winners = JSON.parse(localStorage.getItem('lotteryWinners')) || {};

if (!config) {
  alert('❌ 请先在 config.html 中设置奖项和人员名单！');
  window.location.href = 'config.html';
}

function renderAwardButtons() {
  const container = document.getElementById('awardButtons');
  container.innerHTML = '';
  config.awards.forEach((award, idx) => {
    const btn = document.createElement('button');
    btn.className = 'award-btn';
    btn.innerText = award.name;
    btn.dataset.index = idx;
    if (winners[award.name] && winners[award.name].length >= award.count) {
      btn.disabled = true;
    }
    btn.onclick = () => startLottery(idx);
    container.appendChild(btn);
  });
}
renderAwardButtons();

// 渲染人员名单
// 奖项颜色映射（支持中文关键词匹配）
function getAwardStyle(awardName) {
  const name = awardName.toLowerCase();
  if (name.includes('一') || name.includes('特') || name.includes('大') || name.includes('grand') || name.includes('first')) {
    return {
      bg: 'linear-gradient(135deg, #FFD700, #FFA500)',
      color: '#000',
      badge: '🏆'
    };
  } else if (name.includes('二') || name.includes('银') || name.includes('second') || name.includes('silver')) {
    return {
      bg: 'linear-gradient(135deg, #C0C0C0, #A9A9A9)',
      color: '#000',
      badge: '🥈'
    };
  } else if (name.includes('三') || name.includes('铜') || name.includes('third') || name.includes('bronze')) {
    return {
      bg: 'linear-gradient(135deg, #CD7F32, #B87333)',
      color: '#fff',
      badge: '🥉'
    };
  } else {
    return {
      bg: 'linear-gradient(135deg, #4CAF50, #8BC34A)',
      color: '#fff',
      badge: '🎁'
    };
  }
}

// 渲染人员名单
function renderParticipants() {
  const container = document.getElementById('participantsList');
  container.innerHTML = '';
  config.participants.forEach(name => {
    const div = document.createElement('div');
    div.className = 'participant';
    if (isWinner(name)) {
      const awardName = getAwardByName(name);
      const style = getAwardStyle(awardName);
      div.style.background = style.bg;
      div.style.color = style.color;
      div.style.fontWeight = 'bold';
      div.innerHTML = `${style.badge} ${name}`;
      div.title = `奖项: ${awardName}`;
    } else {
      div.innerText = name;
    }
    container.appendChild(div);
  });
}
renderParticipants();

function isWinner(name) {
  return Object.values(winners).some(list => list.includes(name));
}

function getAwardByName(name) {
  for (const [award, list] of Object.entries(winners)) {
    if (list.includes(name)) return award;
  }
  return '';
}

function resetAll() {
  if (confirm('🔄 确定要重置所有中奖记录吗？奖项配置不会被清除。')) {
    localStorage.removeItem('lotteryWinners');
    winners = {};
    renderAwardButtons();
    renderParticipants();
    document.getElementById('countdown').style.display = 'none';
    document.getElementById('winnerPopup').style.display = 'none';
    document.getElementById('fireworks').innerHTML = '';
  }
}

function closeWinnerPopup() {
  document.getElementById('winnerPopup').style.display = 'none';
}

function createFireworks() {
  const container = document.getElementById('fireworks');
  container.style.display = 'block';
  container.innerHTML = '';
  for (let i = 0; i < 60; i++) {
    const firework = document.createElement('div');
    firework.className = 'firework';
    firework.style.left = Math.random() * 100 + '%';
    firework.style.top = Math.random() * 100 + '%';
    firework.style.background = `hsl(${Math.random() * 360}, 100%, 60%)`;
    container.appendChild(firework);
  }
  setTimeout(() => {
    container.style.display = 'none';
  }, 1500);
}

function playSound(type) {
  if (type === 'win') {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  }
}

function highlightRandomNames(count = 5) {
  document.querySelectorAll('.participant:not(.winner)').forEach(el => {
    el.style.background = '#1e1e1e';
    el.style.color = '';
    el.style.boxShadow = 'none';
  });

  const randomPool = [...config.participants];
  for (let i = randomPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [randomPool[i], randomPool[j]] = [randomPool[j], randomPool[i]];
  }

  const toHighlight = [];
  let added = 0;
  for (const name of randomPool) {
    if (added >= count) break;
    if (!isWinner(name)) {
      toHighlight.push(name);
      added++;
    }
  }

  toHighlight.forEach(name => {
    const el = Array.from(document.querySelectorAll('.participant:not(.winner)'))
      .find(e => e.innerText === name);
    if (el) {
      el.style.background = '#ff4d4d';
      el.style.color = 'white';
      el.style.boxShadow = '0 0 8px #ff4d4d';
    }
  });
}

// ✅ 核心：倒计时每秒减1，高亮独立控制
async function startLottery(awardIndex) {
  const award = config.awards[awardIndex];
  const alreadyWon = winners[award.name]?.length || 0;
  const needCount = award.count - alreadyWon;

  const available = config.participants.filter(p => !isWinner(p));
  if (available.length === 0 || needCount <= 0) {
    alert('⚠️ 无可抽人员或奖项已满！');
    return;
  }

  const btn = document.querySelector(`.award-btn[data-index="${awardIndex}"]`);
  btn.disabled = true;

  const countdownEl = document.getElementById('countdown');
  let remaining = 10;
  countdownEl.innerText = remaining;
  countdownEl.style.display = 'block';

  // 高亮闪烁控制
  let flashInterval;
  flashInterval = setInterval(() => {
    highlightRandomNames(5);
  }, 100);

  // 倒计时控制（每秒减1）
  const countInterval = setInterval(() => {
    remaining--;
    countdownEl.innerText = remaining;

    if (remaining === 3) {
      // 最后3秒：高亮变慢
      clearInterval(flashInterval);
      flashInterval = setInterval(() => {
        highlightRandomNames(5);
      }, 500);
    }

    if (remaining <= 0) {
      clearInterval(countInterval);
      clearInterval(flashInterval);
      // 清除临时高亮
      document.querySelectorAll('.participant:not(.winner)').forEach(el => {
        el.style.background = '#1e1e1e';
        el.style.color = '';
        el.style.boxShadow = 'none';
      });
      countdownEl.style.display = 'none';
      finishLottery(award, available, needCount);
    }
  }, 1000); // ⏱️ 严格每1000ms减1
}

function finishLottery(award, available, count) {
  const selected = [];
  const pool = [...available];
  const actualCount = Math.min(count, pool.length);

  for (let i = 0; i < actualCount; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    selected.push(pool.splice(idx, 1)[0]);
  }

  if (!winners[award.name]) winners[award.name] = [];
  winners[award.name] = [...winners[award.name], ...selected];
  localStorage.setItem('lotteryWinners', JSON.stringify(winners));

  document.getElementById('winnerText').innerText = `${award.name} 获奖者：${selected.join(', ')}`;
  document.getElementById('winnerPopup').style.display = 'block';
  createFireworks();
  playSound('win');

  renderParticipants();
  renderAwardButtons();
} 