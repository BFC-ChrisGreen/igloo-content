// Igloo Remote: full per-game skins. Each entry can set: tag (header line), vars (CSS colours),
// img/imgsize (page background), s (button and heading wording), phases, presets, and
// timer(el, timer, state), which draws a game-style clock into the timer card.
(function () {
  const pad2 = (n) => String(n).padStart(2, '0');
  const mmss = (s) => { s = Math.max(0, Math.ceil(s || 0)); return Math.floor(s / 60) + ':' + pad2(s % 60); };
  const info = (S, k) => { const r = (S.info || []).find((x) => x[0] === k); return r ? r[1] : null; };

  window.SKINS = {
    // ------------------------------------------------------------- DEFUSE
    defuse: {
      tag: 'EOD unit · bomb disposal console',
      vars: { bg: '#0e0e0e', panel: '#1a1a1a', panel2: '#252525', line: '#3a3a3a', text: '#e6e6e6', dim: '#9a9a9a', accent: '#f2c230', onaccent: '#111', gold: '#f2c230' },
      img: 'repeating-linear-gradient(135deg, rgba(242,194,48,.035) 0 26px, transparent 26px 52px), radial-gradient(ellipse at 50% 0%, #26221a, #0e0e0e 70%)',
      s: { msgHead: 'Radio the bomb room', msgPh: 'Message the defusers…', send: 'Transmit', gameHead: 'Control', restart: 'New bomb (tap twice)', stepsHead: 'Modules', toWall: 'Radio it', answer: 'Manual says', pause: 'Freeze countdown', resume: 'Resume countdown', click: 'Click', centre: 'Centre', padHint: 'Drag to aim · tap to click' },
      phases: { intro: 'STANDBY', playing: 'ARMED', paused: 'HOLD', won: 'DEFUSED', lost: 'DETONATED' },
      presets: ['Two minutes on the clock!', 'Read the serial number out loud.', 'Defuser: say what you see, not what you think.', 'Experts: check the first page of the manual.', 'Steady. Nobody cut anything yet.', 'Swap the defuser.'],
      timer(el, t, S) {
        if (!el.firstChild) el.innerHTML = '<div class="df-led"><span class="ghost">88:88</span><span class="dig">--:--</span></div><div class="df-row"><span>STRIKES</span><span class="df-strikes"><i>✕</i><i>✕</i><i>✕</i></span></div>';
        const led = el.querySelector('.df-led');
        led.querySelector('.dig').textContent = t ? mmss(t.left).padStart(5, '0') : '--:--';
        led.className = 'df-led' + (S.phase === 'paused' ? ' paused' : '') + (S.phase === 'won' ? ' won' : '') + (t && t.left < 60 && S.phase === 'playing' ? ' low' : '');
        const k = +(info(S, 'Strikes') || 0);
        el.querySelectorAll('.df-strikes i').forEach((i, n) => i.classList.toggle('on', n < k));
      },
    },

    // ------------------------------------------------------------- MAYDAY
    mayday: {
      tag: 'Flight deck · instructor station',
      vars: { bg: '#2a2f35', panel: '#2b3036', panel2: '#1c1f23', line: '#14171a', text: '#eef2f6', dim: '#9aa2ac', accent: '#ffb000', onaccent: '#111', gold: '#2bff7a' },
      img: 'linear-gradient(#2c3137, #24282d)',
      s: { msgHead: 'Cabin PA', msgPh: 'Say something to the flight deck…', send: 'Xmit', gameHead: 'Instructor', restart: 'Reset sim (tap twice)', stepsHead: 'Emergency checklist', toWall: 'Advise', answer: 'Correct action', pause: 'Sim freeze', resume: 'Unfreeze', click: 'Select', centre: 'Centre', padHint: '' },
      phases: { intro: 'ON STAND', playing: 'AIRBORNE', paused: 'SIM FREEZE', won: 'LANDED', lost: 'DITCHED' },
      presets: ['Fuel check: 5 minutes left!', 'Aviate, navigate, communicate.', 'Confirm your callsign out loud.', 'Check the flight bag.', 'Read back every number.', 'Swap pilot flying.'],
      timer(el, t, S) {
        if (!el.firstChild) {
          let ticks = '';
          for (let i = 0; i <= 10; i++) { const a = (-120 + i * 24) * Math.PI / 180, r1 = 92, r2 = i % 5 ? 82 : 74; ticks += `<line x1="${120 + Math.sin(a) * r1}" y1="${120 - Math.cos(a) * r1}" x2="${120 + Math.sin(a) * r2}" y2="${120 - Math.cos(a) * r2}" stroke="#fff" stroke-width="${i % 5 ? 2 : 3}"/>`; }
          el.innerHTML = `<div class="md-screen"><svg viewBox="0 0 240 170">
            <path d="M${120 + Math.sin(-2.094) * 100} ${120 - Math.cos(-2.094) * 100} A100 100 0 1 1 ${120 + Math.sin(2.094) * 100} ${120 - Math.cos(2.094) * 100}" fill="none" stroke="#1a1d20" stroke-width="12"/>
            <path d="M${120 + Math.sin(-2.094) * 100} ${120 - Math.cos(-2.094) * 100} A100 100 0 0 1 ${120 + Math.sin(-1.571) * 100} ${120 - Math.cos(-1.571) * 100}" fill="none" stroke="#d01c10" stroke-width="12"/>
            ${ticks}
            <text x="38" y="160" fill="#9aa2ac" font-family="B612" font-size="14">E</text><text x="196" y="160" fill="#9aa2ac" font-family="B612" font-size="14">F</text>
            <text x="120" y="78" fill="#33e0ff" font-family="B612" font-size="13" text-anchor="middle" letter-spacing="2">FUEL</text>
            <g class="md-needle"><line x1="120" y1="120" x2="120" y2="36" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>
            <circle cx="120" cy="120" r="10" fill="#2b3036" stroke="#000" stroke-width="2"/></svg>
            <div class="md-read">--:--<small>MIN</small></div></div>
            <div class="md-ann"><span class="a-frz">SIM FREEZE</span><span class="a-low">LOW FUEL</span></div>`;
        }
        const f = t && t.total ? Math.max(0, Math.min(1, t.left / t.total)) : 0;
        el.querySelector('.md-needle').setAttribute('transform', `rotate(${-120 + f * 240} 120 120)`);
        const rd = el.querySelector('.md-read');
        rd.firstChild.nodeValue = t ? mmss(t.left) : '--:--';
        rd.className = 'md-read' + (f < 0.1 ? ' red' : f < 0.25 ? ' amber' : '');
        el.querySelector('.a-frz').className = 'a-frz' + (S.phase === 'paused' ? ' on amber' : '');
        el.querySelector('.a-low').className = 'a-low' + (t && t.left < 300 && S.phase === 'playing' ? ' on red' : '');
        document.body.classList.toggle('frozen', S.phase === 'paused');
      },
    },

    // ------------------------------------------------------------- TORCHLIGHT
    torch: {
      tag: 'Eleanor’s haunting · the medium’s notes',
      vars: { bg: '#1a0d06', panel: '#2a170c', panel2: '#3a2010', line: '#6a4a20', text: '#f0e0c0', dim: '#c9a46a', accent: '#7a1410', onaccent: '#fbe6c6', gold: '#f0c870' },
      img: 'radial-gradient(ellipse at 50% -20%, rgba(255,190,90,.22), transparent 55%), repeating-linear-gradient(90deg, #24120a 0 2px, #2c170c 2px 90px, #26130a 90px 92px, #2a160b 92px 180px)',
      s: { msgHead: 'Whisper to the living', msgPh: 'Your words, carried on the draught…', send: 'Whisper', gameHead: 'The séance', restart: 'Begin the séance anew (tap twice)', stepsHead: 'The medium’s notes', toWall: 'Whisper it', answer: 'The truth of it', pause: 'Snuff the candle', resume: 'Relight the candle', click: 'Touch', centre: 'Centre', padHint: '' },
      phases: { intro: 'Waiting', playing: 'She stirs', paused: 'All is still', won: 'At peace', lost: 'Lost to the dark' },
      presets: ['The candle burns low…', 'She sings where she appears. Listen.', 'Have you read every page of the diary?', 'Sweep the torch slowly.', 'Speak to one another.', 'Pass the torch to another hand.'],
      timer(el, t, S) {
        if (!el.firstChild) el.innerHTML = `<div class="tl-candle"><svg viewBox="0 0 96 170">
          <defs><radialGradient id="tlg" cx="50%" cy="60%" r="50%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#ffb43c"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></radialGradient>
          <linearGradient id="tlw" x1="0" x2="1"><stop offset="0" stop-color="#d8c8a0"/><stop offset=".5" stop-color="#fbf2da"/><stop offset="1" stop-color="#c8b48a"/></linearGradient></defs>
          <ellipse cx="48" cy="160" rx="44" ry="8" fill="#6a4a20"/><ellipse cx="48" cy="156" rx="38" ry="7" fill="#b08a40"/>
          <rect class="tl-wax" x="30" y="40" width="36" height="116" rx="4" fill="url(#tlw)"/>
          <line class="tl-wick" x1="48" y1="40" x2="48" y2="30" stroke="#222" stroke-width="2"/>
          <g class="tl-fl"><circle cx="48" cy="20" r="22" fill="url(#tlg)" opacity=".55"/><path class="tl-flame" d="M48 2 C58 16 58 26 48 32 C38 26 38 16 48 2Z" fill="#ffcf4a"/><path d="M48 14 C52 20 52 26 48 30 C44 26 44 20 48 14Z" fill="#fff6c8"/></g></svg>
          <div class="tl-text"><div class="tl-time">--:--</div><div class="tl-sub"></div></div></div>`;
        const f = t && t.total ? Math.max(0.04, Math.min(1, t.left / t.total)) : 1;
        const h = 116 * f, top = 156 - h;
        el.querySelector('.tl-wax').setAttribute('y', top); el.querySelector('.tl-wax').setAttribute('height', h);
        el.querySelector('.tl-wick').setAttribute('y1', top); el.querySelector('.tl-wick').setAttribute('y2', top - 10);
        el.querySelector('.tl-fl').setAttribute('transform', `translate(0 ${top - 40})`);
        el.querySelector('.tl-fl').style.display = S.phase === 'paused' || S.phase === 'lost' ? 'none' : '';
        const tm = el.querySelector('.tl-time'); tm.textContent = t ? mmss(t.left) : '—'; tm.className = 'tl-time' + (t && t.left < 120 ? ' low' : '');
        const m = t ? Math.ceil(t.left / 60) : 0;
        el.querySelector('.tl-sub').textContent = S.phase === 'paused' ? 'The candle is snuffed. Time stands still.' : S.phase === 'won' ? 'She rests at last.' : S.phase === 'lost' ? 'The candle has guttered out.' : S.phase === 'intro' ? 'The candle waits to be lit.' : `${m} minute${m === 1 ? '' : 's'} before the candle gutters`;
      },
    },
  };
})();
