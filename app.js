const pages = [...document.querySelectorAll('[data-page]')];
const navLinks = [...document.querySelectorAll('.site-nav [data-route]')];
const menu = document.querySelector('.site-nav');
const menuToggle = document.querySelector('.menu-toggle');
const toast = document.querySelector('#toast');

const study = {
  clips: [
    { id: 'S1', label: 'Excerpt A', instrument: 'Flute', texture: 'Solo' },
    { id: 'S2', label: 'Excerpt B', instrument: 'Flute', texture: 'Harmonized' },
    { id: 'S3', label: 'Excerpt C', instrument: 'Guitar', texture: 'Solo' },
    { id: 'S4', label: 'Excerpt D', instrument: 'Guitar', texture: 'Harmonized' },
    { id: 'S5', label: 'Excerpt E', instrument: 'Vocal', texture: 'Exploratory harmony' },
  ],
  orders: [
    ['S1', 'S2', 'S3', 'S4', 'S5'], ['S2', 'S3', 'S1', 'S5', 'S4'],
    ['S3', 'S4', 'S5', 'S1', 'S2'], ['S4', 'S5', 'S3', 'S2', 'S1'],
    ['S5', 'S1', 'S4', 'S2', 'S3'], ['S1', 'S3', 'S5', 'S2', 'S4'],
    ['S2', 'S4', 'S1', 'S3', 'S5'], ['S3', 'S5', 'S2', 'S4', 'S1'],
    ['S4', 'S2', 'S5', 'S1', 'S3'], ['S5', 'S4', 'S3', 'S2', 'S1'],
  ],
  emotions: ['Calmness', 'Happiness', 'Nostalgia', 'Awe', 'Sadness', 'Excitement', 'Boredom', 'Tension', 'Anxiety', 'No noticeable emotion'],
};

const STUDY_CLIP_DURATION_SECONDS = 29.5;
const studySoundProfiles = {
  S1: { root: 72, voice: 'flute', melody: [0, 2, 4, 7, 5, 4, 2, 0], harmony: [0] },
  S2: { root: 72, voice: 'flute', melody: [0, 2, 4, 7, 5, 4, 2, 0], harmony: [0, 4, 7] },
  S3: { root: 57, voice: 'guitar', melody: [0, 3, 5, 7, 5, 3, 2, 0], harmony: [0] },
  S4: { root: 57, voice: 'guitar', melody: [0, 3, 5, 7, 5, 3, 2, 0], harmony: [0, 3, 7] },
  S5: { root: 64, voice: 'vocal', melody: [0, 2, 4, 5, 7, 5, 4, 2], harmony: [0, 4, 7, 12] },
};
let studyAudioContext = null;
let activeStudyPlayback = null;

const defaultState = {
  step: 0,
  participantId: localStorage.getItem('harmonyParticipantId') || makeId(),
  consent: false,
  profile: {},
  baseline: { valence: 5, arousal: 5, stress: 5, goal: 'Relaxation' },
  trials: {},
};
let cachedState = null;
try { cachedState = JSON.parse(localStorage.getItem('harmonyAssessmentState')); } catch (_) { cachedState = null; }
const state = { ...defaultState, ...(cachedState || {}) };
localStorage.setItem('harmonyParticipantId', state.participantId);

function persistState() {
  localStorage.setItem('harmonyAssessmentState', JSON.stringify(state));
}

function orderedClips() {
  const seed = [...state.participantId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const order = study.orders[seed % study.orders.length];
  return order.map(id => study.clips.find(clip => clip.id === id));
}

function makeId() {
  const part = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `MH-${new Date().getFullYear()}-${part}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

function routeTo(route, options = {}) {
  if (route !== 'assessment') stopStudyClip({ quiet: true });
  if (route !== 'game') stopChordPlayback({ reason: 'reset' });
  const target = pages.find(page => page.dataset.page === route) || pages[0];
  pages.forEach(page => page.classList.toggle('is-active', page === target));
  navLinks.forEach(link => link.classList.toggle('is-active', link.dataset.route === target.dataset.page));
  menu.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  if (!options.keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  if (route === 'assessment') renderAssessment({ scroll: !options.keepScroll });
  if (route === 'game') initHarmonyGame();
  history.replaceState(null, '', `#${target.dataset.page}`);
}

document.addEventListener('click', event => {
  const routeButton = event.target.closest('[data-route]');
  const startButton = event.target.closest('[data-start-assessment]');
  if (routeButton) {
    event.preventDefault();
    routeTo(routeButton.dataset.route);
    if (routeButton.dataset.openResearch) openResearchTab(routeButton.dataset.openResearch);
  }
  if (startButton) {
    state.step = 0;
    routeTo('assessment');
  }
});

menuToggle.addEventListener('click', () => {
  const open = !menu.classList.contains('is-open');
  menu.classList.toggle('is-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
});

function openResearchTab(name) {
  document.querySelectorAll('[data-research-tab]').forEach(button => button.classList.toggle('is-active', button.dataset.researchTab === name));
  document.querySelectorAll('[data-research-panel]').forEach(panel => panel.classList.toggle('is-active', panel.dataset.researchPanel === name));
}

document.querySelectorAll('[data-research-tab]').forEach(button => {
  button.addEventListener('click', () => openResearchTab(button.dataset.researchTab));
});

const resourceSearch = document.querySelector('#resourceSearch');
if (resourceSearch) {
  resourceSearch.addEventListener('input', () => {
    const term = resourceSearch.value.trim().toLowerCase();
    const rows = [...document.querySelectorAll('.resource-row')];
    let visible = 0;
    rows.forEach(row => {
      const match = !term || `${row.textContent} ${row.dataset.resource}`.toLowerCase().includes(term);
      row.hidden = !match;
      if (match) visible += 1;
    });
    document.querySelectorAll('[data-resource-group]').forEach(group => {
      group.hidden = !group.querySelector('.resource-row:not([hidden])');
    });
    document.querySelector('#resourceCount').textContent = `${visible} resource${visible === 1 ? '' : 's'}`;
  });
}

function rating(name, label, value, min, max, low, high) {
  const choices = Array.from({ length: max - min + 1 }, (_, i) => i + min)
    .map(number => `<input type="radio" id="${name}-${number}" name="${name}" value="${number}" ${Number(value) === number ? 'checked' : ''}><label for="${name}-${number}">${number}</label>`)
    .join('');
  return `<div class="rating-group" data-rating-group="${name}"><div class="rating-topline"><span class="rating-label">${label}</span><span class="rating-value">${value}</span></div><div class="rating-scale" style="--count:${max-min+1}">${choices}</div><div class="scale-ends"><span>${low}</span><span>${high}</span></div></div>`;
}

function shell(content, title, lede, index, total) {
  const progress = Math.round((index / total) * 100);
  return `<div class="assessment-progress"><span style="--progress:${progress}%"></span></div><div class="assessment-body"><div class="assessment-meta"><span>Participant ${state.participantId}</span><span>Step ${index} of ${total}</span></div><h2>${title}</h2><p class="assessment-lede">${lede}</p>${content}</div>`;
}

function consentStep() {
  return shell(`<div class="consent-card"><h3>Before you begin</h3><p>You will hear five excerpts of about 30 seconds each and rate your immediate response. Participation is voluntary. This prototype stores progress only in this browser and does not collect names, roll numbers, or clinical information.</p><label class="check-row"><input id="consentCheck" type="checkbox" ${state.consent ? 'checked' : ''}><span>I am at least 18 years old, understand the study description, and voluntarily agree to continue.</span></label></div><div class="assessment-actions"><button class="text-button" data-route="home">Return home</button><button class="button" id="continueConsent">Continue</button></div>`, 'First, informed consent.', 'Your choice comes before the experiment. You can leave at any time.', 1, 9);
}

function profileStep() {
  return shell(`<div class="form-grid"><div class="form-field"><label for="age">Age range</label><select id="age"><option>18–21</option><option>22–39</option><option>40–60</option><option>60+</option></select></div><div class="form-field"><label for="training">Formal music training</label><select id="training"><option>None</option><option>Less than 1 year</option><option>1–3 years</option><option>4–6 years</option><option>7+ years</option></select></div><div class="form-field"><label for="plays">Do you currently play or sing?</label><select id="plays"><option>No</option><option>Yes</option></select></div><div class="form-field"><label for="environment">Listening environment</label><select id="environment"><option>Yes, quiet</option><option>Mostly quiet</option><option>No, noisy</option></select></div><div class="form-field"><label for="device">Listening device</label><select id="device"><option>Earphones / earbuds</option><option>Over-ear headphones</option><option>Laptop or phone speakers</option><option>External speakers</option></select></div><div class="form-field"><label for="theory">Music theory familiarity</label><select id="theory"><option value="1">1 — Not familiar</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5 — Very familiar</option></select></div></div><div class="assessment-actions"><button class="text-button" data-prev>Back</button><button class="button" id="saveProfile">Continue</button></div>`, 'A little about your listening background.', 'These details help researchers understand whether musical experience relates to the response.', 2, 9);
}

function baselineStep() {
  return shell(`${rating('baseline-valence', 'Current mood / valence', state.baseline.valence, 1, 9, 'Very negative', 'Very positive')}${rating('baseline-arousal', 'Current energy / arousal', state.baseline.arousal, 1, 9, 'Very calm', 'Very activated')}${rating('baseline-stress', 'Current stress', state.baseline.stress, 0, 10, 'Not stressed', 'Extremely stressed')}<div class="form-field"><label for="goal">What do you want from this listening session?</label><select id="goal"><option>Relaxation</option><option>Mood improvement</option><option>Energy</option><option>Focus</option><option>Emotional exploration</option></select></div><div class="assessment-actions"><button class="text-button" data-prev>Back</button><button class="button" id="saveBaseline">Begin listening</button></div>`, 'How are you feeling right now?', 'This baseline lets the report calculate change instead of interpreting a post-listening score alone.', 3, 9);
}

function trialStep(clip, trialIndex) {
  const saved = state.trials[clip.id] || { preValence: state.baseline.valence, preArousal: state.baseline.arousal, preStress: state.baseline.stress, postValence: 5, postArousal: 5, postStress: 5, enjoyment: 4, tension: 4, fullness: 4, intensity: 4, emotions: [] };
  const emotionInputs = study.emotions.map((emotion, index) => `<input type="checkbox" id="emotion-${index}" value="${emotion}" ${saved.emotions.includes(emotion) ? 'checked' : ''}><label for="emotion-${index}">${emotion}</label>`).join('');
  return shell(`<div class="trial-phase"><span>Before listening</span><p>Capture your current state immediately before this excerpt.</p></div>${rating(`${clip.id}-preValence`, 'Mood before listening', saved.preValence, 1, 9, 'Very negative', 'Very positive')}${rating(`${clip.id}-preArousal`, 'Energy before listening', saved.preArousal, 1, 9, 'Very calm', 'Very activated')}${rating(`${clip.id}-preStress`, 'Stress before listening', saved.preStress, 0, 10, 'Not stressed', 'Extremely stressed')}<div class="trial-phase"><span>Listen</span><p>Play the full 30-second excerpt, then complete the post-listening ratings.</p></div><div class="audio-placeholder"><button class="audio-button" id="audioDemo" data-study-clip="${clip.id}" aria-label="Play or stop the 30-second study audio">▶</button><div class="audio-lines"><strong>${clip.label} · concealed condition</strong><span>Locally synthesized demonstration · 29.5 seconds</span></div><span class="audio-status is-ready" id="audioStatus">Ready · 0:30</span></div><p class="fine-print">These browser-synthesized sounds make the local prototype fully testable. Replace them with ethics-approved, validated stimuli before collecting research data.</p><div class="trial-phase"><span>After listening</span><p>Rate the immediate change and the musical qualities you perceived.</p></div>${rating(`${clip.id}-postValence`, 'Mood after listening', saved.postValence, 1, 9, 'Very negative', 'Very positive')}${rating(`${clip.id}-postArousal`, 'Energy after listening', saved.postArousal, 1, 9, 'Very calm', 'Very activated')}${rating(`${clip.id}-postStress`, 'Stress after listening', saved.postStress, 0, 10, 'Not stressed', 'Extremely stressed')}${rating(`${clip.id}-enjoyment`, 'How much did you enjoy the excerpt?', saved.enjoyment, 1, 7, 'Not at all', 'Very much')}${rating(`${clip.id}-tension`, 'How tense did the music sound?', saved.tension, 1, 7, 'Not tense', 'Very tense')}${rating(`${clip.id}-fullness`, 'How full or rich did the music sound?', saved.fullness, 1, 7, 'Thin / simple', 'Full / rich')}${rating(`${clip.id}-intensity`, 'How emotionally intense was it?', saved.intensity, 1, 7, 'Not intense', 'Very intense')}<div class="form-field full"><label>Choose up to two emotions</label><div class="emotion-grid">${emotionInputs}</div></div><div class="assessment-actions"><button class="text-button" data-prev>Back</button><button class="button" id="saveTrial" data-clip="${clip.id}">${trialIndex === 4 ? 'Create my report' : 'Next excerpt'}</button></div>`, `${clip.label}: listen, then describe the response.`, `Excerpt ${trialIndex + 1} of 5. Conditions remain concealed until your report.`, 4 + trialIndex, 9);
}

function studyFrequency(midi) {
  return 440 * (2 ** ((midi - 69) / 12));
}

function stopStudyClip(options = {}) {
  if (!activeStudyPlayback) return;
  window.clearInterval(activeStudyPlayback.timer);
  window.clearTimeout(activeStudyPlayback.completion);
  activeStudyPlayback.nodes.forEach(node => {
    try { node.stop(); } catch (_) { /* The oscillator may already have ended. */ }
  });
  if (!options.quiet) {
    activeStudyPlayback.button.textContent = '▶';
    activeStudyPlayback.status.textContent = 'Stopped · restart to hear the full excerpt';
  }
  activeStudyPlayback = null;
}

function scheduleStudyTone(context, master, frequency, start, length, voice, level) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = voice === 'flute' ? 'sine' : voice === 'guitar' ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  if (voice === 'vocal') oscillator.detune.setValueAtTime(-5, start);
  envelope.gain.setValueAtTime(0.0001, start);
  const attack = voice === 'guitar' ? 0.018 : voice === 'flute' ? 0.12 : 0.22;
  envelope.gain.exponentialRampToValueAtTime(level, start + attack);
  if (voice === 'guitar') {
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  } else {
    envelope.gain.setValueAtTime(level * 0.82, start + Math.max(attack + 0.05, length - 0.32));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  }
  oscillator.connect(envelope).connect(master);
  oscillator.start(start);
  oscillator.stop(start + length + 0.03);
  return oscillator;
}

async function playStudyClip(clipId, button, status) {
  if (activeStudyPlayback?.clipId === clipId) {
    stopStudyClip();
    return;
  }
  stopStudyClip({ quiet: true });
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return showToast('This browser does not support the study sound player.');
  studyAudioContext ||= new AudioEngine();
  if (studyAudioContext.state === 'suspended') await studyAudioContext.resume();

  const profile = studySoundProfiles[clipId];
  const now = studyAudioContext.currentTime + 0.06;
  const master = studyAudioContext.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.34, now + 0.3);
  master.gain.setValueAtTime(0.34, now + STUDY_CLIP_DURATION_SECONDS - 0.7);
  master.gain.exponentialRampToValueAtTime(0.0001, now + STUDY_CLIP_DURATION_SECONDS);
  master.connect(studyAudioContext.destination);

  const nodes = [];
  const stepSeconds = 1.72;
  const noteLength = 1.58;
  const noteCount = Math.ceil(STUDY_CLIP_DURATION_SECONDS / stepSeconds);
  for (let index = 0; index < noteCount; index += 1) {
    const start = now + index * stepSeconds;
    const remaining = STUDY_CLIP_DURATION_SECONDS - index * stepSeconds;
    const length = Math.min(noteLength, remaining);
    const melodyNote = profile.root + profile.melody[index % profile.melody.length];
    profile.harmony.forEach((interval, voiceIndex) => {
      const level = 0.14 / Math.sqrt(profile.harmony.length) * (voiceIndex === 0 ? 1 : 0.82);
      nodes.push(scheduleStudyTone(studyAudioContext, master, studyFrequency(melodyNote + interval), start, length, profile.voice, level));
    });
  }

  button.textContent = '■';
  status.textContent = 'Playing · 0:30';
  const updateStatus = () => {
    if (!activeStudyPlayback) return;
    const remaining = Math.max(0, Math.ceil(STUDY_CLIP_DURATION_SECONDS - (studyAudioContext.currentTime - now)));
    status.textContent = `Playing · 0:${String(remaining).padStart(2, '0')}`;
  };
  const timer = window.setInterval(updateStatus, 250);
  const completion = window.setTimeout(() => {
    window.clearInterval(timer);
    button.textContent = '▶';
    status.textContent = 'Completed · 0:30';
    activeStudyPlayback = null;
  }, (STUDY_CLIP_DURATION_SECONDS + 0.12) * 1000);
  activeStudyPlayback = { clipId, nodes, timer, completion, button, status };
}

function valueOf(name) {
  return Number(document.querySelector(`input[name="${name}"]:checked`)?.value ?? 0);
}

function reportStep() {
  const main = study.clips.slice(0, 4).filter(clip => state.trials[clip.id]);
  const solo = main.filter(clip => clip.texture === 'Solo');
  const harmony = main.filter(clip => clip.texture === 'Harmonized');
  const average = (clips, key) => clips.length ? clips.reduce((sum, clip) => sum + Number(state.trials[clip.id][key] || 0), 0) / clips.length : 0;
  const averageChange = (clips, postKey, preKey) => clips.length ? clips.reduce((sum, clip) => sum + Number(state.trials[clip.id][postKey] || 0) - Number(state.trials[clip.id][preKey] || 0), 0) / clips.length : 0;
  const harmonyEnjoyment = average(harmony, 'enjoyment') - average(solo, 'enjoyment');
  const harmonyFullness = average(harmony, 'fullness') - average(solo, 'fullness');
  const harmonyStress = averageChange(harmony, 'postStress', 'preStress') - averageChange(solo, 'postStress', 'preStress');
  const harmonyValence = averageChange(harmony, 'postValence', 'preValence') - averageChange(solo, 'postValence', 'preValence');
  const preferred = harmonyEnjoyment >= 0 ? 'layered, harmonized arrangements' : 'clearer solo arrangements';
  const strength = Math.min(100, Math.round(52 + Math.abs(harmonyEnjoyment) * 10 + Math.abs(harmonyFullness) * 7));
  return shell(`<div class="report-hero"><div><p class="eyebrow">Personal listening profile</p><h2>You leaned toward ${preferred}.</h2><p>This interpretation describes this prototype session only. It is not a clinical assessment and becomes research-valid only when approved study audio is installed.</p></div><div class="report-score"><div><strong>${strength}</strong><span>profile signal</span></div></div></div><div class="report-grid"><article class="report-card"><span>Harmony valence change</span><strong>${harmonyValence >= 0 ? '+' : ''}${harmonyValence.toFixed(2)}</strong><small>positive favors harmony</small></article><article class="report-card"><span>Harmony enjoyment</span><strong>${harmonyEnjoyment >= 0 ? '+' : ''}${harmonyEnjoyment.toFixed(2)}</strong><small>harmony minus solo</small></article><article class="report-card"><span>Harmony fullness</span><strong>${harmonyFullness >= 0 ? '+' : ''}${harmonyFullness.toFixed(2)}</strong><small>harmony minus solo</small></article><article class="report-card"><span>Relative stress change</span><strong>${harmonyStress >= 0 ? '+' : ''}${harmonyStress.toFixed(2)}</strong><small>negative favors harmony</small></article></div><div class="recommendation"><strong>Transparent recommendation</strong><p>For ${state.baseline.goal.toLowerCase()}, begin with ${preferred}. Your recommendation is based on your own ratings—not a diagnosis or an opaque model.</p></div><div class="assessment-actions"><button class="text-button" id="restartAssessment">Retake assessment</button><div class="button-row"><button class="text-button" id="printReport">Print / save PDF</button><button class="button" data-route="research">Explore the research</button></div></div>`, 'Your report is ready.', 'Every recommendation should show the evidence behind it.', 9, 9);
}

function renderAssessment(options = {}) {
  stopStudyClip({ quiet: true });
  const app = document.querySelector('#assessmentApp');
  if (!app) return;
  if (state.step === 0) app.innerHTML = consentStep();
  else if (state.step === 1) app.innerHTML = profileStep();
  else if (state.step === 2) app.innerHTML = baselineStep();
  else if (state.step >= 3 && state.step <= 7) app.innerHTML = trialStep(orderedClips()[state.step - 3], state.step - 3);
  else app.innerHTML = reportStep();
  bindAssessmentEvents();
  if (options.scroll !== false) app.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function bindRatingDisplays() {
  document.querySelectorAll('[data-rating-group]').forEach(group => {
    group.querySelectorAll('input').forEach(input => input.addEventListener('change', () => {
      group.querySelector('.rating-value').textContent = input.value;
    }));
  });
}

function bindAssessmentEvents() {
  bindRatingDisplays();
  document.querySelectorAll('[data-prev]').forEach(button => button.addEventListener('click', () => { state.step = Math.max(0, state.step - 1); persistState(); renderAssessment(); }));
  document.querySelector('#continueConsent')?.addEventListener('click', () => {
    state.consent = document.querySelector('#consentCheck').checked;
    if (!state.consent) return showToast('Please confirm consent before continuing.');
    state.step = 1; persistState(); renderAssessment();
  });
  document.querySelector('#saveProfile')?.addEventListener('click', () => {
    state.profile = { age: document.querySelector('#age').value, training: document.querySelector('#training').value, plays: document.querySelector('#plays').value, environment: document.querySelector('#environment').value, device: document.querySelector('#device').value, theory: document.querySelector('#theory').value };
    state.step = 2; persistState(); renderAssessment();
  });
  document.querySelector('#saveBaseline')?.addEventListener('click', () => {
    state.baseline = { valence: valueOf('baseline-valence'), arousal: valueOf('baseline-arousal'), stress: valueOf('baseline-stress'), goal: document.querySelector('#goal').value };
    state.step = 3; persistState(); renderAssessment();
  });
  const audioButton = document.querySelector('#audioDemo');
  const audioStatus = document.querySelector('#audioStatus');
  audioButton?.addEventListener('click', () => playStudyClip(audioButton.dataset.studyClip, audioButton, audioStatus));
  document.querySelector('#saveTrial')?.addEventListener('click', event => {
    const id = event.currentTarget.dataset.clip;
    const selectedEmotions = [...document.querySelectorAll('.emotion-grid input:checked')].map(input => input.value);
    if (selectedEmotions.length > 2) return showToast('Please choose no more than two emotions.');
    state.trials[id] = {
      preValence: valueOf(`${id}-preValence`), preArousal: valueOf(`${id}-preArousal`), preStress: valueOf(`${id}-preStress`),
      postValence: valueOf(`${id}-postValence`), postArousal: valueOf(`${id}-postArousal`), postStress: valueOf(`${id}-postStress`),
      enjoyment: valueOf(`${id}-enjoyment`), tension: valueOf(`${id}-tension`), fullness: valueOf(`${id}-fullness`), intensity: valueOf(`${id}-intensity`), emotions: selectedEmotions,
    };
    state.step += 1; persistState(); renderAssessment();
  });
  document.querySelector('#restartAssessment')?.addEventListener('click', () => {
    state.step = 0; state.trials = {}; persistState(); renderAssessment();
  });
  document.querySelector('#printReport')?.addEventListener('click', () => window.print());
}

const noteNames = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const blackPitchClasses = new Set([1, 3, 6, 8, 10]);
const selectedChordNotes = new Set([60, 64, 67]);
const SOUND_LAB_DURATION_SECONDS = 30;
let harmonyAudioContext = null;
let chordIsPlaying = false;
let activeChordPlayback = null;

const intervalProfiles = {
  0: { name: 'octave or unison', score: 100, type: 'consonant' },
  1: { name: 'minor second', score: 18, type: 'dissonant' },
  2: { name: 'major second', score: 42, type: 'dissonant' },
  3: { name: 'minor third', score: 82, type: 'consonant' },
  4: { name: 'major third', score: 84, type: 'consonant' },
  5: { name: 'perfect fourth', score: 78, type: 'consonant' },
  6: { name: 'tritone', score: 15, type: 'dissonant' },
  7: { name: 'perfect fifth', score: 96, type: 'consonant' },
  8: { name: 'minor sixth', score: 76, type: 'consonant' },
  9: { name: 'major sixth', score: 82, type: 'consonant' },
  10: { name: 'minor seventh', score: 45, type: 'dissonant' },
  11: { name: 'major seventh', score: 22, type: 'dissonant' },
};

function noteLabel(midi) {
  return `${noteNames[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

function noteFrequency(midi) {
  return 440 * (2 ** ((midi - 69) / 12));
}

function initHarmonyGame() {
  const keyboard = document.querySelector('#noteKeyboard');
  if (!keyboard) return;
  if (!keyboard.dataset.bound) {
    keyboard.innerHTML = Array.from({ length: 24 }, (_, index) => {
      const midi = 60 + index;
      const pitchClass = midi % 12;
      return `<button type="button" class="note-key ${blackPitchClasses.has(pitchClass) ? 'is-accidental' : ''}" data-midi="${midi}" aria-pressed="false"><strong>${noteNames[pitchClass]}</strong><small>${Math.floor(midi / 12) - 1}</small></button>`;
    }).join('');
    keyboard.addEventListener('click', event => {
      const key = event.target.closest('[data-midi]');
      if (!key) return;
      toggleChordNote(Number(key.dataset.midi));
    });
    document.querySelector('#selectedNotes').addEventListener('click', event => {
      const chip = event.target.closest('[data-remove-note]');
      if (chip) toggleChordNote(Number(chip.dataset.removeNote));
    });
    document.querySelector('#playChord').addEventListener('click', playSelectedChord);
    document.querySelector('#clearChord').addEventListener('click', () => { stopChordPlayback({ reason: 'reset' }); selectedChordNotes.clear(); renderChordBuilder(); });
    document.querySelector('#randomChord').addEventListener('click', randomizeChord);
    keyboard.dataset.bound = 'true';
  }
  renderChordBuilder();
}

function toggleChordNote(midi) {
  stopChordPlayback({ reason: 'reset' });
  if (selectedChordNotes.has(midi)) selectedChordNotes.delete(midi);
  else if (selectedChordNotes.size < 4) selectedChordNotes.add(midi);
  else return showToast('Choose up to four notes for one sound.');
  renderChordBuilder();
}

function randomizeChord() {
  stopChordPlayback({ reason: 'reset' });
  selectedChordNotes.clear();
  const count = 2 + Math.floor(Math.random() * 3);
  while (selectedChordNotes.size < count) selectedChordNotes.add(60 + Math.floor(Math.random() * 18));
  renderChordBuilder();
}

function chordIntervals(notes) {
  const pairs = [];
  for (let i = 0; i < notes.length; i += 1) {
    for (let j = i + 1; j < notes.length; j += 1) {
      const distance = notes[j] - notes[i];
      const profile = intervalProfiles[distance % 12];
      pairs.push({ lower: notes[i], upper: notes[j], distance, ...profile });
    }
  }
  return pairs;
}

function renderChordBuilder() {
  const notes = [...selectedChordNotes].sort((a, b) => a - b);
  document.querySelectorAll('[data-midi]').forEach(key => {
    const selected = selectedChordNotes.has(Number(key.dataset.midi));
    key.classList.toggle('is-selected', selected);
    key.setAttribute('aria-pressed', String(selected));
  });

  const selected = document.querySelector('#selectedNotes');
  selected.innerHTML = notes.length
    ? notes.map(midi => `<button type="button" data-remove-note="${midi}" title="Remove ${noteLabel(midi)}">${noteLabel(midi)} <span>×</span></button>`).join('')
    : '<span>No notes selected</span>';
  document.querySelector('#playChord').disabled = notes.length < 2;
  analyzeSelectedChord(notes);
}

function analyzeSelectedChord(notes) {
  const scoreNode = document.querySelector('#consonanceScore');
  const labelNode = document.querySelector('#consonanceLabel');
  const analysis = document.querySelector('#chordAnalysis');
  const breakdown = document.querySelector('#intervalBreakdown');

  if (notes.length < 2) {
    scoreNode.textContent = '—';
    labelNode.textContent = 'Choose at least two notes';
    analysis.className = 'game-feedback chord-analysis';
    analysis.innerHTML = '<strong>Your analysis will appear here</strong>Select at least two notes. The tool will inspect every interval inside your sound.';
    breakdown.hidden = true;
    return;
  }

  const pairs = chordIntervals(notes);
  const score = Math.round(pairs.reduce((sum, pair) => sum + pair.score, 0) / pairs.length);
  const label = score >= 78 ? 'More consonant' : score >= 55 ? 'Mixed colour' : 'More dissonant';
  const tensePairs = pairs.filter(pair => pair.type === 'dissonant');
  scoreNode.textContent = score;
  labelNode.textContent = label;
  analysis.className = `game-feedback chord-analysis ${score >= 78 ? 'is-correct' : score < 55 ? 'is-wrong' : ''}`;
  analysis.innerHTML = `<strong>${label}: ${notes.map(noteLabel).join(' · ')}</strong>${tensePairs.length ? `${tensePairs.length} of ${pairs.length} interval relationships add noticeable tension.` : `All ${pairs.length} interval relationships fall in the more consonant part of this teaching model.`} Play the sound and compare the calculation with your own perception.`;
  breakdown.hidden = false;
  breakdown.innerHTML = pairs.map(pair => `<article class="interval-card ${pair.type}"><span>${noteLabel(pair.lower)} + ${noteLabel(pair.upper)}</span><strong>${pair.name}</strong><small>${pair.score}/100 interval score</small></article>`).join('');
}

async function playSelectedChord() {
  const notes = [...selectedChordNotes].sort((a, b) => a - b);
  if (notes.length < 2) return;
  if (chordIsPlaying) {
    stopChordPlayback({ reason: 'stopped' });
    return;
  }
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return showToast('This browser does not support the sound builder.');
  harmonyAudioContext ||= new AudioEngine();
  if (harmonyAudioContext.state === 'suspended') await harmonyAudioContext.resume();

  chordIsPlaying = true;
  const visual = document.querySelector('#toneVisual');
  const playButton = document.querySelector('#playChord');
  const playIcon = playButton.querySelector('.listen-icon');
  const playLabel = playButton.querySelector('strong');
  const playStatus = document.querySelector('#chordPlayStatus');
  visual.classList.add('is-playing');
  const now = harmonyAudioContext.currentTime;
  const master = harmonyAudioContext.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.18, now + 0.25);
  master.gain.setValueAtTime(0.18, now + SOUND_LAB_DURATION_SECONDS - 0.8);
  master.gain.exponentialRampToValueAtTime(0.0001, now + SOUND_LAB_DURATION_SECONDS);
  master.connect(harmonyAudioContext.destination);

  const nodes = [];
  notes.forEach(midi => {
    const fundamental = harmonyAudioContext.createOscillator();
    const fundamentalGain = harmonyAudioContext.createGain();
    fundamental.type = 'sine';
    fundamental.frequency.value = noteFrequency(midi);
    fundamentalGain.gain.value = 0.72 / Math.sqrt(notes.length);
    fundamental.connect(fundamentalGain).connect(master);
    fundamental.start(now);
    fundamental.stop(now + SOUND_LAB_DURATION_SECONDS + 0.05);
    nodes.push(fundamental);

    const overtone = harmonyAudioContext.createOscillator();
    const overtoneGain = harmonyAudioContext.createGain();
    overtone.type = 'triangle';
    overtone.frequency.value = noteFrequency(midi) * 2;
    overtoneGain.gain.value = 0.13 / Math.sqrt(notes.length);
    overtone.connect(overtoneGain).connect(master);
    overtone.start(now);
    overtone.stop(now + SOUND_LAB_DURATION_SECONDS + 0.05);
    nodes.push(overtone);
  });

  playIcon.textContent = '■';
  playLabel.textContent = 'Stop sound';
  playStatus.textContent = 'Playing · 0:30';
  const timer = window.setInterval(() => {
    if (!activeChordPlayback) return;
    const remaining = Math.max(0, Math.ceil(SOUND_LAB_DURATION_SECONDS - (harmonyAudioContext.currentTime - now)));
    playStatus.textContent = `Playing · 0:${String(remaining).padStart(2, '0')}`;
  }, 250);
  const completion = window.setTimeout(() => {
    window.clearInterval(timer);
    visual.classList.remove('is-playing');
    chordIsPlaying = false;
    activeChordPlayback = null;
    playIcon.textContent = '▶';
    playLabel.textContent = 'Play again';
    playStatus.textContent = 'Completed · 0:30';
  }, (SOUND_LAB_DURATION_SECONDS + 0.12) * 1000);
  activeChordPlayback = { nodes, timer, completion, visual };
}

function stopChordPlayback(options = {}) {
  if (!activeChordPlayback) return;
  window.clearInterval(activeChordPlayback.timer);
  window.clearTimeout(activeChordPlayback.completion);
  activeChordPlayback.nodes.forEach(node => {
    try { node.stop(); } catch (_) { /* The oscillator may already have ended. */ }
  });
  activeChordPlayback.visual.classList.remove('is-playing');
  chordIsPlaying = false;
  activeChordPlayback = null;

  const playButton = document.querySelector('#playChord');
  if (!playButton) return;
  playButton.querySelector('.listen-icon').textContent = '▶';
  playButton.querySelector('strong').textContent = 'Play my sound';
  const status = document.querySelector('#chordPlayStatus');
  status.textContent = options.reason === 'stopped' ? 'Stopped · click to replay 30 seconds' : '30-second organ-like synthesizer';
}

const initialRoute = location.hash.replace('#', '') || 'home';
routeTo(initialRoute, { keepScroll: true });
