(function () {
  'use strict';

  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'triangle', gainPeak = 0.14, slideTo = null, delay = 0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playFx(name) {
    if (!enabled) return;
    switch (name) {
      case 'place':
        tone(320, 0.1, 'triangle', 0.14, 480);
        break;
      case 'infect':
        tone(210, 0.16, 'sawtooth', 0.11, 115);
        tone(175, 0.14, 'square', 0.06, 95, 0.06);
        break;
      case 'destroy':
        tone(190, 0.22, 'sawtooth', 0.15, 55);
        tone(130, 0.26, 'square', 0.1, 42, 0.08);
        break;
      case 'neutralize':
        tone(420, 0.12, 'triangle', 0.12, 260);
        break;
      case 'vaccinate':
        tone(440, 0.12, 'sine', 0.12, 587);
        tone(587, 0.16, 'triangle', 0.1, 660, 0.07);
        break;
      case 'cure':
        tone(523, 0.11, 'sine', 0.12, 659);
        tone(659, 0.12, 'sine', 0.12, 784, 0.08);
        tone(1046, 0.2, 'triangle', 0.1, 1046, 0.16);
        break;
      case 'immunize':
        tone(523, 0.12, 'triangle', 0.14, 659);
        tone(659, 0.12, 'triangle', 0.14, 784, 0.09);
        tone(1046, 0.28, 'sine', 0.14, 1046, 0.18);
        break;
      case 'steal':
        tone(340, 0.14, 'triangle', 0.12, 680);
        tone(660, 0.1, 'sine', 0.08, 480, 0.09);
        break;
      case 'swap':
      case 'body_swap':
        tone(320, 0.12, 'sine', 0.12, 520);
        tone(520, 0.14, 'sine', 0.12, 300, 0.1);
        tone(420, 0.16, 'triangle', 0.1, 620, 0.2);
        break;
      case 'contagion':
        tone(250, 0.1, 'sawtooth', 0.09, 170);
        tone(280, 0.1, 'sawtooth', 0.09, 160, 0.09);
        tone(230, 0.15, 'sawtooth', 0.1, 120, 0.18);
        break;
      case 'discard':
        tone(260, 0.08, 'triangle', 0.09, 180);
        break;
      case 'turn':
        tone(587, 0.09, 'sine', 0.08, 740);
        break;
      case 'click':
        tone(520, 0.045, 'triangle', 0.07, 600);
        break;
      case 'win':
        tone(523, 0.14, 'triangle', 0.14, 523, 0);
        tone(659, 0.14, 'triangle', 0.14, 659, 0.12);
        tone(784, 0.16, 'triangle', 0.14, 784, 0.24);
        tone(1046, 0.42, 'sine', 0.16, 1046, 0.36);
        break;
      default:
        break;
    }
  }

  window.VirusAudio = {
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      if (enabled) playFx('click');
      return enabled;
    },
    play: playFx,
  };
})();
