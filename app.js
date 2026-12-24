// Constants
const TIMER = {
  WORK_DURATION_MINUTES: 25,
  SHORT_BREAK_DURATION_MINUTES: 5,
  LONG_BREAK_DURATION_MINUTES: 15,
  TOTAL_WORK_PERIODS: 4,
  SECONDS_PER_MINUTE: 60,
  UPDATE_INTERVAL_MS: 1000
};

const AUDIO = {
  DEFAULT_MUSIC_VOLUME: 0.6,
  DEFAULT_RAIN_VOLUME: 0,
  DEFAULT_VINYL_VOLUME: 0,
  DEFAULT_SPEED: 1,
  MIN_SPEED: 0.85,
  MAX_SPEED: 1.2,
  SPEED_STEP: 0.05,
  VOLUME_STEP: 0.01,
  MIN_VOLUME: 0,
  MAX_VOLUME: 1
};

const UI = {
  DOUBLE_DING_DELAY_MS: 500,
  PLAYBACK_RATE_UPDATE_DELAY_MS: 100
};

const VERSION = 'v1.2';

// Lofi music streams
const streams = {
  main: 'https://stream.zeno.fm/0r0xa792kwzuv',
  metadata: 'https://api.zeno.fm/mounts/metadata/subscribe/0r0xa792kwzuv',
};

const els = {
  radio: document.getElementById('radio'),
  track: document.getElementById('track'),
  btnPlay: document.getElementById('btnPlay'),
  volMusic: document.getElementById('volMusic'),
  volRain: document.getElementById('volRain'),
  volVinyl: document.getElementById('volVinyl'),
  volFire: document.getElementById('volFire'),
  volWaves: document.getElementById('volWaves'),
  volWind: document.getElementById('volWind'),
  volBirds: document.getElementById('volBirds'),
  status: document.getElementById('status'),
  statusDot: document.getElementById('statusDot'),
  speed: document.getElementById('speed'),
  speedValue: document.getElementById('speedValue'),
  musicValue: document.getElementById('musicValue'),
  rainValue: document.getElementById('rainValue'),
  vinylValue: document.getElementById('vinylValue'),
  fireValue: document.getElementById('fireValue'),
  wavesValue: document.getElementById('wavesValue'),
  windValue: document.getElementById('windValue'),
  birdsValue: document.getElementById('birdsValue'),
  // Timer card
  sessionType: document.getElementById('sessionType'),
  sessionNumber: document.getElementById('sessionNumber'),
  timeRemaining: document.getElementById('timeRemaining'),
};

let ctx, mainGain, rainGain, vinylGain, fireGain, wavesGain, windGain, birdsGain;
let sfxBuffers = {};
let rainSource = null;
let vinylSource = null;
let fireSource = null;
let wavesSource = null;
let windSource = null;
let birdsSource = null;
let radioSource = null;

// Timer variables
let timerInterval = null;
let timeRemaining = TIMER.WORK_DURATION_MINUTES * TIMER.SECONDS_PER_MINUTE;
let isWorkTimer = true;
let workPeriod = 1;
let isLongBreak = false;

// Track info
let currentTrackInfo = '';
let isPlaying = false;

// --- Audio Context ---
function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();

  // Gains
  mainGain = ctx.createGain();
  rainGain = ctx.createGain();
  vinylGain = ctx.createGain();
  fireGain = ctx.createGain();
  wavesGain = ctx.createGain();
  windGain = ctx.createGain();
  birdsGain = ctx.createGain();

  mainGain.connect(ctx.destination);
  rainGain.connect(ctx.destination);
  vinylGain.connect(ctx.destination);
  fireGain.connect(ctx.destination);
  wavesGain.connect(ctx.destination);
  windGain.connect(ctx.destination);
  birdsGain.connect(ctx.destination);

  // Radio through mainGain (only create once)
  if (!radioSource) {
    radioSource = ctx.createMediaElementSource(els.radio);
    radioSource.connect(mainGain);
  }
}

function setStatus(text, color) {
  els.status.textContent = text;
  if (color) els.statusDot.style.background = color;
}

function updateTrackDisplay() {
  if (els.track) {
    if (isPlaying && currentTrackInfo) {
      els.track.textContent = `Now Playing: ${currentTrackInfo}`;
    } else {
      els.track.textContent = `${VERSION}`;
    }
  }
}

function setPlaybackRate(rate) {
  if (els.radio) {
    els.radio.playbackRate = rate;
  }
}

// Update slider value displays
function updateSpeedValue(value) {
  if (els.speedValue) {
    els.speedValue.textContent = `${value}x`;
  }
}

function updateVolumeValue(element, value, showOff = false) {
  const percentage = Math.round(value * 100);
  if (element) {
    element.textContent = showOff && percentage === 0 ? 'Off' : `${percentage}%`;
    const card = element.closest('.effect-card');
    if (card) card.classList.toggle('active', percentage > 0);
  }
}

// --- SFX (Rain + Vinyl) ---
async function setupSFX() {
  if (!ctx) initAudio(); // reuse same context

  async function loadSFX(name, url) {
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    sfxBuffers[name] = await ctx.decodeAudioData(arr);
  }

  await Promise.all([
    loadSFX("rain", "assets/rain.wav"),
    loadSFX("vinyl", "assets/vinyl.wav"),
    loadSFX("ding", "assets/ding.wav"),
    loadSFX("alarmbeep", "assets/alarmbeep.wav"),
  ]);

  if (parseFloat(els.volRain.value) > 0) setRainVolume(parseFloat(els.volRain.value));
  if (parseFloat(els.volVinyl.value) > 0) setVinylVolume(parseFloat(els.volVinyl.value));
}

function playLoop(name, gainNode) {
  if (!sfxBuffers[name]) return null;
  const src = ctx.createBufferSource();
  src.buffer = sfxBuffers[name];
  src.loop = true;
  src.connect(gainNode);
  src.start(0);
  return src;
}

function playSFX(name) {
  if (!sfxBuffers[name] || !ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = sfxBuffers[name];
  src.loop = false;
  src.connect(ctx.destination);
  src.start(0);
}

function playDoubleDing() {
  if (!sfxBuffers["ding"] || !ctx) return;
  
  // Play first ding
  const src1 = ctx.createBufferSource();
  src1.buffer = sfxBuffers["ding"];
  src1.loop = false;
  src1.connect(ctx.destination);
  src1.start(0);
  
  // Play second ding after delay
  setTimeout(() => {
    const src2 = ctx.createBufferSource();
    src2.buffer = sfxBuffers["ding"];
    src2.loop = false;
    src2.connect(ctx.destination);
    src2.start(0);
  }, UI.DOUBLE_DING_DELAY_MS);
}

function setRainVolume(value) {
  initAudio();
  if (rainGain) rainGain.gain.value = value;
  updateVolumeValue(els.rainValue, value, true);

  if (value > 0) {
    if (ctx.state === 'suspended') ctx.resume();
    if (!rainSource) {
      rainSource = playLoop("rain", rainGain);
    }
  } else if (rainSource) {
    rainSource.stop();
    rainSource.disconnect();
    rainSource = null;
  }
}

function setVinylVolume(value) {
  initAudio();
  if (vinylGain) vinylGain.gain.value = value;
  updateVolumeValue(els.vinylValue, value, true);

  if (value > 0) {
    if (ctx.state === 'suspended') ctx.resume();
    if (!vinylSource) {
      vinylSource = playLoop("vinyl", vinylGain);
    }
  } else if (vinylSource) {
    vinylSource.stop();
    vinylSource.disconnect();
    vinylSource = null;
  }
}

function createFireSource(gainNode) {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 4;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      let sample = lastOut * 2.5; // warm low rumble
      if (Math.random() < 0.0006) {
        sample += (Math.random() * 2 - 1) * 0.6; // subtle crackle pop
      }
      data[i] = Math.max(-1, Math.min(1, sample));
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1100;

  src.connect(filter);
  filter.connect(gainNode);
  src.start(0);

  return {
    stop() { src.stop(); },
    disconnect() { src.disconnect(); filter.disconnect(); }
  };
}

function createWavesSource(gainNode) {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 4;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;

  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.65;

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.12;

  const lfoFilterDepth = ctx.createGain();
  lfoFilterDepth.gain.value = 240;

  const lfoGainDepth = ctx.createGain();
  lfoGainDepth.gain.value = 0.3;

  lfo.connect(lfoFilterDepth);
  lfoFilterDepth.connect(filter.frequency);
  lfo.connect(lfoGainDepth);
  lfoGainDepth.connect(swellGain.gain);

  src.connect(filter);
  filter.connect(swellGain);
  swellGain.connect(gainNode);

  src.start(0);
  lfo.start(0);

  return {
    stop() { src.stop(); lfo.stop(); },
    disconnect() {
      src.disconnect();
      lfo.disconnect();
      lfoFilterDepth.disconnect();
      lfoGainDepth.disconnect();
      filter.disconnect();
      swellGain.disconnect();
    }
  };
}

function setFireVolume(value) {
  initAudio();
  if (fireGain) fireGain.gain.value = value;
  updateVolumeValue(els.fireValue, value, true);

  if (value > 0) {
    if (ctx.state === 'suspended') ctx.resume();
    if (!fireSource) {
      fireSource = createFireSource(fireGain);
    }
  } else if (fireSource) {
    fireSource.stop();
    fireSource.disconnect();
    fireSource = null;
  }
}

function setWavesVolume(value) {
  initAudio();
  if (wavesGain) wavesGain.gain.value = value;
  updateVolumeValue(els.wavesValue, value, true);

  if (value > 0) {
    if (ctx.state === 'suspended') ctx.resume();
    if (!wavesSource) {
      wavesSource = createWavesSource(wavesGain);
    }
  } else if (wavesSource) {
    wavesSource.stop();
    wavesSource.disconnect();
    wavesSource = null;
  }
}

function createWindSource(gainNode) {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 4;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  filter.Q.value = 2.4;

  const gustGain = ctx.createGain();
  gustGain.gain.value = 0.7;

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.08;

  const lfoFreqDepth = ctx.createGain();
  lfoFreqDepth.gain.value = 220;

  const lfoGainDepth = ctx.createGain();
  lfoGainDepth.gain.value = 0.25;

  lfo.connect(lfoFreqDepth);
  lfoFreqDepth.connect(filter.frequency);
  lfo.connect(lfoGainDepth);
  lfoGainDepth.connect(gustGain.gain);

  src.connect(filter);
  filter.connect(gustGain);
  gustGain.connect(gainNode);

  src.start(0);
  lfo.start(0);

  return {
    stop() { src.stop(); lfo.stop(); },
    disconnect() {
      src.disconnect();
      lfo.disconnect();
      lfoFreqDepth.disconnect();
      lfoGainDepth.disconnect();
      filter.disconnect();
      gustGain.disconnect();
    }
  };
}

function createBirdsSource(gainNode) {
  let active = true;
  let timerId = null;

  function chirp(startTime) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';

    const baseFreq = 2200 + Math.random() * 1400;
    const peakFreq = baseFreq + 400 + Math.random() * 800;
    const dur = 0.08 + Math.random() * 0.09;

    osc.frequency.setValueAtTime(baseFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, startTime + dur * 0.45);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, startTime + dur);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.18, startTime + dur * 0.2);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(env);
    env.connect(gainNode);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  function scheduleNext() {
    if (!active) return;
    const now = ctx.currentTime;
    const count = Math.random() < 0.55 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      chirp(now + i * (0.14 + Math.random() * 0.08));
    }
    const nextDelayMs = 1200 + Math.random() * 2600;
    timerId = setTimeout(scheduleNext, nextDelayMs);
  }

  timerId = setTimeout(scheduleNext, 250);

  return {
    stop() {
      active = false;
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    },
    disconnect() {}
  };
}

function setWindVolume(value) {
  initAudio();
  if (windGain) windGain.gain.value = value;
  updateVolumeValue(els.windValue, value, true);

  if (value > 0) {
    if (ctx.state === 'suspended') ctx.resume();
    if (!windSource) {
      windSource = createWindSource(windGain);
    }
  } else if (windSource) {
    windSource.stop();
    windSource.disconnect();
    windSource = null;
  }
}

function setBirdsVolume(value) {
  initAudio();
  if (birdsGain) birdsGain.gain.value = value;
  updateVolumeValue(els.birdsValue, value, true);

  if (value > 0) {
    if (ctx.state === 'suspended') ctx.resume();
    if (!birdsSource) {
      birdsSource = createBirdsSource(birdsGain);
    }
  } else if (birdsSource) {
    birdsSource.stop();
    birdsSource.disconnect();
    birdsSource = null;
  }
}

// --- Timer Functions ---
function formatTime(seconds) {
  const minutes = Math.floor(seconds / TIMER.SECONDS_PER_MINUTE);
  const remainingSeconds = seconds % TIMER.SECONDS_PER_MINUTE;
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}

function updateTimer() {
  if (els.sessionType) {
    if (isWorkTimer) {
      els.sessionType.textContent = "Work";
    } else {
      els.sessionType.textContent = isLongBreak ? "Long Break" : "Break";
    }
    els.sessionNumber.textContent = `${workPeriod}/${TIMER.TOTAL_WORK_PERIODS}`;
  }
  
  if (els.timeRemaining) {
    els.timeRemaining.textContent = formatTime(timeRemaining);
  }
}

function startTimer() {
  if (timerInterval) return; // Already running
  
  timerInterval = setInterval(() => {
    if (timeRemaining > 0) {
      timeRemaining--;
      updateTimer();
    } else {
      stopTimer();
      
      if (isWorkTimer) {
        // Work timer finished
        if (workPeriod === TIMER.TOTAL_WORK_PERIODS) {
          // Last work period finished - start long break
          playDoubleDing();
          isWorkTimer = false;
          isLongBreak = true;
          timeRemaining = TIMER.LONG_BREAK_DURATION_MINUTES * TIMER.SECONDS_PER_MINUTE;
        } else {
          // Work period finished - start short break
          playSFX("ding");
          isWorkTimer = false;
          isLongBreak = false;
          timeRemaining = TIMER.SHORT_BREAK_DURATION_MINUTES * TIMER.SECONDS_PER_MINUTE;
        }
        updateTimer();
        startTimer(); // Start the break timer
      } else {
        // Break timer finished - start next work period
        playSFX("alarmbeep");
        isWorkTimer = true;
        isLongBreak = false;
        
        if (workPeriod === TIMER.TOTAL_WORK_PERIODS) {
          // Long break finished - reset to 1st work period
          workPeriod = 1;
        } else {
          // Short break finished - move to next work period
          workPeriod++;
        }
        
        timeRemaining = TIMER.WORK_DURATION_MINUTES * TIMER.SECONDS_PER_MINUTE;
        updateTimer();
        startTimer(); // Start the work timer
      }
    }
  }, TIMER.UPDATE_INTERVAL_MS);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function resetTimer() {
  stopTimer();
  isWorkTimer = true;
  workPeriod = 1;
  isLongBreak = false;
  timeRemaining = TIMER.WORK_DURATION_MINUTES * TIMER.SECONDS_PER_MINUTE;
  updateTimer();
}

// --- UI Bindings ---
function bindUI() {
  els.btnPlay.addEventListener('click', async () => {
    initAudio();
    
    // Resume audio context if suspended (required for autoplay policies)
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    
    // Initialize volume controls
    if (mainGain) {
      mainGain.gain.value = parseFloat(els.volMusic.value);
    }
    
    if (els.radio.paused) {
      // When resuming from pause, restart the stream to get current content
      els.radio.src = streams.main;
      els.radio.playbackRate = parseFloat(els.speed.value);
      
      try {
        await els.radio.play();
        els.btnPlay.textContent = '| |';
        setStatus('Playing', '#22c55e');
        isPlaying = true;
        updateTrackDisplay();
        startTimer(); // Start/resume timer when playing
      } catch (err) {
        setStatus('Tap to start (autoplay blocked)', '#f59e0b');
      }
    } else {
      els.radio.pause();
      els.btnPlay.textContent = '▶';
      setStatus('Paused', '#f59e0b');
      isPlaying = false;
      updateTrackDisplay();
      stopTimer(); // Stop timer when pausing
    }
  });

  els.volMusic.addEventListener('input', e => { 
    const value = parseFloat(e.target.value);
    if(mainGain) mainGain.gain.value = value;
    updateVolumeValue(els.musicValue, value);
  });
  els.volRain.addEventListener('input', e => { 
    setRainVolume(parseFloat(e.target.value));
  });
  els.volVinyl.addEventListener('input', e => { 
    setVinylVolume(parseFloat(e.target.value));
  });
  els.volFire.addEventListener('input', e => {
    setFireVolume(parseFloat(e.target.value));
  });
  els.volWaves.addEventListener('input', e => {
    setWavesVolume(parseFloat(e.target.value));
  });
  els.volWind.addEventListener('input', e => {
    setWindVolume(parseFloat(e.target.value));
  });
  els.volBirds.addEventListener('input', e => {
    setBirdsVolume(parseFloat(e.target.value));
  });
  els.speed.addEventListener('input', e => { 
    const value = parseFloat(e.target.value);
    setPlaybackRate(value);
    updateSpeedValue(value);
  });
}

// --- Media Session ---
function mediaSessionUpdate(artist, title) {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || 'Pomodoro Radio',
      artist: artist || '',
      artwork: [
        { src: 'assets/tomato.png', sizes: '192x192', type: 'image/png' },
        { src: 'assets/tomato.png', sizes: '512x512', type: 'image/png' },
      ],
    });
    navigator.mediaSession.setActionHandler('play', () => els.radio.play());
    navigator.mediaSession.setActionHandler('pause', () => els.radio.pause());
  }
}

// --- Metadata via SSE ---
function startMetadata() {
  try {
    const es = new EventSource(streams.metadata);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        const np = data?.now_playing || data?.mount?.now_playing || data;
        const artist = np?.artist || np?.stream_title?.split(' - ')?.[0] || '';
        const title = np?.title || np?.stream_title?.split(' - ')?.[1] || np?.stream_title || '';
        
        // Update media session
        mediaSessionUpdate(artist, title);
        
        // Store track information
        currentTrackInfo = title || data?.streamTitle || 'Unknown Track';
        updateTrackDisplay();
      } catch {}
    };
  } catch (e) {}
}

// --- PWA Support ---
function pwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js');
  }
}

// --- Boot ---
window.addEventListener('DOMContentLoaded', () => {
  bindUI();
  pwa();
  initAudio(); // Initialize audio context on page load
  setupSFX();
  startMetadata();
  
  // Initialize timer (but don't start it automatically)
  updateTimer();
  
  // Initialize slider value displays
  updateSpeedValue(parseFloat(els.speed.value));
  updateVolumeValue(els.musicValue, parseFloat(els.volMusic.value));
  updateVolumeValue(els.rainValue, parseFloat(els.volRain.value), true);
  updateVolumeValue(els.vinylValue, parseFloat(els.volVinyl.value), true);
  updateVolumeValue(els.fireValue, parseFloat(els.volFire.value), true);
  updateVolumeValue(els.wavesValue, parseFloat(els.volWaves.value), true);
  updateVolumeValue(els.windValue, parseFloat(els.volWind.value), true);
  updateVolumeValue(els.birdsValue, parseFloat(els.volBirds.value), true);
  
  // Initialize track display
  updateTrackDisplay();

  els.radio.addEventListener('play', () => setStatus('Playing', '#22c55e'));
  els.radio.addEventListener('pause', () => setStatus('Paused', '#f59e0b'));
  els.radio.addEventListener('stalled', () => setStatus('Buffering…', '#f59e0b'));
  els.radio.addEventListener('waiting', () => setStatus('Buffering…', '#f59e0b'));
  els.radio.addEventListener('error', () => setStatus('Stream error', '#ef4444'));
});
