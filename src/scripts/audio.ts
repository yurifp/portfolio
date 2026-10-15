/*
  AUDIO BUS — the ONE door every sound goes through.

  A single AudioContext + a single master GainNode → ctx.destination.
  Nothing else may connect to destination (site SFX, drone, game SFX
  all receive `out` = master). OFF = master gain 0 + ctx.suspend() +
  all media elements paused/muted, within ~100 ms. The switch state
  persists in localStorage (yf.sound) and survives reloads; a persisted
  ON resumes on the first user gesture (autoplay policy).
*/
export interface AudioBus {
  readonly ctx: AudioContext;
  readonly master: GainNode;
  readonly enabled: boolean;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = false;
let droneStarted = false;
const droneNodes: { gain: GainNode }[] = [];

export function soundEnabled(): boolean {
  return enabled;
}

export function readPersisted(): boolean {
  try {
    return localStorage.getItem('yf.sound') === 'on';
  } catch {
    return false;
  }
}

function persist(on: boolean) {
  try {
    localStorage.setItem('yf.sound', on ? 'on' : 'off');
  } catch { /* private mode */ }
}

/* the bus is created lazily — constructing an AudioContext is cheap,
   resuming it is what needs a gesture */
export function getAudioBus(): { ctx: AudioContext; master: GainNode } {
  if (!ctx) {
    ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    (window as unknown as { __audioBus?: AudioBus }).__audioBus = {
      get ctx() { return ctx!; },
      get master() { return master!; },
      get enabled() { return enabled; },
    };
  }
  return { ctx, master: master! };
}

/* every <audio>/<video> must be silent when OFF */
function silenceMedia() {
  for (const m of document.querySelectorAll('audio, video')) {
    const el = m as HTMLAudioElement;
    el.muted = true;
    if (!el.paused) el.pause();
  }
}
function restoreMedia() {
  for (const m of document.querySelectorAll('audio, video')) {
    (m as HTMLAudioElement).muted = false;
  }
}

/* the machine-room drone — created once, lives under the master */
function startDrone(bus: { ctx: AudioContext; master: GainNode }) {
  if (droneStarted) return;
  droneStarted = true;
  const gain = bus.ctx.createGain();
  gain.gain.value = 0;
  gain.connect(bus.master);
  // two detuned sines + slow LFO = quiet machine-room hum
  for (const [f, v] of [[55, 0.5], [110.7, 0.22]] as const) {
    const osc = bus.ctx.createOscillator();
    osc.frequency.value = f;
    osc.type = 'sine';
    const g = bus.ctx.createGain();
    g.gain.value = v;
    osc.connect(g).connect(gain);
    osc.start();
  }
  const lfo = bus.ctx.createOscillator();
  lfo.frequency.value = 0.08;
  const lfoGain = bus.ctx.createGain();
  lfoGain.gain.value = 0.4;
  lfo.connect(lfoGain).connect(gain.gain);
  lfo.start();
  gain.gain.linearRampToValueAtTime(0.045, bus.ctx.currentTime + 0.6);
  droneNodes.push({ gain });
}

/* ONE switch for the whole site — returns the applied state */
export function setSoundEnabled(on: boolean): boolean {
  enabled = on;
  persist(on);
  const bus = getAudioBus();
  const t = bus.ctx.currentTime;
  bus.master.gain.cancelScheduledValues(t);
  bus.master.gain.setValueAtTime(bus.master.gain.value, t);
  if (on) {
    bus.master.gain.linearRampToValueAtTime(0.9, t + 0.08);
    restoreMedia();
    void bus.ctx.resume().then(() => {
      if (enabled) startDrone(bus);
    });
  } else {
    bus.master.gain.linearRampToValueAtTime(0, t + 0.08);
    silenceMedia();
    window.setTimeout(() => {
      if (!enabled) void bus.ctx.suspend();
    }, 100);
  }
  return enabled;
}

/* page boot: reflect the persisted state on the button without audio */
export function initSoundState(): boolean {
  enabled = readPersisted();
  return enabled;
}
