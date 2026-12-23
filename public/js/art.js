(function () {
  'use strict';

  const ORGAN_META = {
    brain: { label: 'Brain', color: '#2563eb', dark: '#1d4ed8', light: '#93c5fd' },
    heart: { label: 'Heart', color: '#dc2626', dark: '#991b1b', light: '#fca5a5' },
    stomach: { label: 'Stomach', color: '#16a34a', dark: '#15803d', light: '#86efac' },
    bone: { label: 'Bone', color: '#d97706', dark: '#92400e', light: '#fde68a' },
  };

  const TREATMENT_META = {
    thief: { label: 'Organ Thief', short: 'Steal an organ', tag: 'WILD' },
    transplant: { label: 'Transplant', short: 'Swap two organs', tag: 'WILD' },
    contagion: { label: 'Contagion', short: 'Spread your viruses', tag: 'WILD' },
    body_swap: { label: 'Body Swap', short: 'Swap whole body', tag: 'WILD' },
  };

  function organMiniSvg(organ) {
    const m = ORGAN_META[organ];
    if (!m) return '';
    if (organ === 'brain') {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9.5 4.5a3 3 0 0 0-3 2.5A3 3 0 0 0 4 10c0 1.2.7 2.3 1.7 2.8A3 3 0 0 0 6.5 17a3 3 0 0 0 3 2.5h1.5V4.5H9.5zm5 0h-1.5v15h1.5a3 3 0 0 0 3-2.5 3 3 0 0 0 .8-4.2A3 3 0 0 0 20 10a3 3 0 0 0-2.5-3 3 3 0 0 0-3-2.5z" fill="${m.color}" stroke="#1a2629" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    }
    if (organ === 'heart') {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.7-7.5-10.1A4.4 4.4 0 0 1 12 7.5a4.4 4.4 0 0 1 7.5 2.9c0 5.4-7.5 10.1-7.5 10.1z" fill="${m.color}" stroke="#1a2629" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    }
    if (organ === 'stomach') {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 3.5v4c0 2.5-5 2-5 7 0 4.5 3.6 6.2 7.4 5.5 3.8-.7 6.4-3.7 6.1-7.6-.3-3.4-2.8-5.4-5.2-5.4-.9 0-1.3-.4-1.3-1.2V3.5H11z" fill="${m.color}" stroke="#1a2629" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 24 24" aria-hidden="true">
      <g transform="rotate(-45 12 12)">
        <rect x="6" y="9.8" width="12" height="4.4" rx="1.6" fill="${m.color}" stroke="#1a2629" stroke-width="1.5"/>
        <circle cx="6.2" cy="9.4" r="2.2" fill="${m.color}" stroke="#1a2629" stroke-width="1.5"/>
        <circle cx="6.2" cy="14.6" r="2.2" fill="${m.color}" stroke="#1a2629" stroke-width="1.5"/>
        <circle cx="17.8" cy="9.4" r="2.2" fill="${m.color}" stroke="#1a2629" stroke-width="1.5"/>
        <circle cx="17.8" cy="14.6" r="2.2" fill="${m.color}" stroke="#1a2629" stroke-width="1.5"/>
        <rect x="5.4" y="10.4" width="13.2" height="3.2" rx="1" fill="${m.color}"/>
      </g>
    </svg>`;
  }

  function organArtSvg(organ) {
    if (organ === 'brain') {
      return `<svg viewBox="0 0 96 96" aria-hidden="true">
        <ellipse cx="48" cy="82" rx="24" ry="5.5" fill="rgba(26,38,41,0.12)"/>
        <!-- Brain lobes -->
        <path d="M46 18c-8-4-19-1-22 8-7 2-12 10-9 18-6 6-5 17 2 22 2 8 11 13 20 11 4 3 9 3 11 0 9 2 18-3 20-11 7-5 8-16 2-22 3-8-2-16-9-18-3-9-14-12-22-8z"
          fill="#3b82f6" stroke="#1a2629" stroke-width="3.6" stroke-linejoin="round"/>
        <!-- Center fissure -->
        <path d="M48 18v58" stroke="#1a2629" stroke-width="3" stroke-linecap="round"/>
        <!-- Sulci squiggles -->
        <path d="M35 28c-4 1-6 5-4 9s7 2 9-1M24 44c4-2 9 0 11 4M28 60c5-1 9-4 10-8M61 28c4 1 6 5 4 9s-7 2-9-1M72 44c-4-2-9 0-11 4M68 60c-5-1-9-4-10-8"
          fill="none" stroke="#1d4ed8" stroke-width="3" stroke-linecap="round"/>
        <!-- Highlight -->
        <ellipse cx="32" cy="28" rx="6" ry="3.2" transform="rotate(-24 32 28)" fill="#bfdbfe" opacity="0.9"/>
        <!-- Cute expressive eyes -->
        <circle cx="38" cy="51" r="3.3" fill="#1a2629"/>
        <circle cx="58" cy="51" r="3.3" fill="#1a2629"/>
        <circle cx="37" cy="49.7" r="1.2" fill="#fff"/>
        <circle cx="57" cy="49.7" r="1.2" fill="#fff"/>
        <path d="M43 58c2.8 2.6 7.2 2.6 10 0" fill="none" stroke="#1a2629" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
    }

    if (organ === 'heart') {
      return `<svg viewBox="0 0 96 96" aria-hidden="true">
        <ellipse cx="48" cy="83" rx="20" ry="5" fill="rgba(26,38,41,0.12)"/>
        <!-- Top vessels -->
        <path d="M40 24V12c0-2 2-3 4-3h4c2 0 4 1 4 3v12" fill="#ef4444" stroke="#1a2629" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M54 20l6-7c1.4-1.5 4-1.5 5.4 0l2.2 2.4" fill="none" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>
        <path d="M54 20l6-7c1.4-1.5 4-1.5 5.4 0l2.2 2.4" fill="none" stroke="#1a2629" stroke-width="2.2" stroke-linecap="round"/>
        <!-- Heart body -->
        <path d="M48 79C33 69 16 55 16 37c0-11 8.5-19 19-19 6 0 11 3 13 7.5C50 21 55 18 61 18c10.5 0 19 8 19 19 0 18-17 32-32 42z"
          fill="#ef4444" stroke="#1a2629" stroke-width="3.6" stroke-linejoin="round"/>
        <!-- Rim shade -->
        <path d="M62 24c8 1 13 8 12 17-1 11-10 21-20 29" fill="none" stroke="#b91c1c" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
        <!-- Specular shine -->
        <ellipse cx="30" cy="33" rx="6.5" ry="3.8" transform="rotate(-32 30 33)" fill="#fecaca"/>
        <!-- Eyes & smile -->
        <circle cx="38" cy="46" r="3.4" fill="#1a2629"/>
        <circle cx="58" cy="46" r="3.4" fill="#1a2629"/>
        <circle cx="37" cy="44.7" r="1.2" fill="#fff"/>
        <circle cx="57" cy="44.7" r="1.2" fill="#fff"/>
        <path d="M43 54c3 2.8 7 2.8 10 0" fill="none" stroke="#1a2629" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
    }

    if (organ === 'stomach') {
      return `<svg viewBox="0 0 96 96" aria-hidden="true">
        <ellipse cx="48" cy="83" rx="22" ry="5" fill="rgba(26,38,41,0.12)"/>
        <!-- Esophagus & main J-curve -->
        <path d="M40 12h11v18c0 5 5 5 11 7 13 4 20 17 15 30-5 12-20 17-36 12-16-5-23-18-20-32 2-10 8-13 15-15 3-1 4-3 4-7V12z"
          fill="#22c55e" stroke="#1a2629" stroke-width="3.6" stroke-linejoin="round"/>
        <!-- Inner highlight -->
        <path d="M35 42c-7 4-9 13-5 21" fill="none" stroke="#bbf7d0" stroke-width="4.5" stroke-linecap="round"/>
        <!-- Bottom shade -->
        <path d="M40 73c12 4 25 2 30-7" fill="none" stroke="#15803d" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
        <!-- Face -->
        <circle cx="44" cy="51" r="3.3" fill="#1a2629"/>
        <circle cx="62" cy="51" r="3.3" fill="#1a2629"/>
        <circle cx="43" cy="49.7" r="1.2" fill="#fff"/>
        <circle cx="61" cy="49.7" r="1.2" fill="#fff"/>
        <path d="M49 59c2.5 2.4 6.5 2.4 9 0" fill="none" stroke="#1a2629" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
    }

    // Bone
    return `<svg viewBox="0 0 96 96" aria-hidden="true">
      <ellipse cx="48" cy="83" rx="22" ry="5" fill="rgba(26,38,41,0.12)"/>
      <g transform="rotate(-42 48 48)">
        <rect x="24" y="38" width="48" height="20" rx="6" fill="#f59e0b" stroke="#1a2629" stroke-width="3.6"/>
        <circle cx="24" cy="36" r="10" fill="#fbbf24" stroke="#1a2629" stroke-width="3.4"/>
        <circle cx="24" cy="60" r="10" fill="#fbbf24" stroke="#1a2629" stroke-width="3.4"/>
        <circle cx="72" cy="36" r="10" fill="#fbbf24" stroke="#1a2629" stroke-width="3.4"/>
        <circle cx="72" cy="60" r="10" fill="#fbbf24" stroke="#1a2629" stroke-width="3.4"/>
        <rect x="21" y="39.5" width="54" height="17" rx="4" fill="#fbbf24"/>
        <path d="M28 43h38" stroke="#fef3c7" stroke-width="4" stroke-linecap="round"/>
        <circle cx="42" cy="48" r="3" fill="#1a2629"/>
        <circle cx="56" cy="48" r="3" fill="#1a2629"/>
        <path d="M46 53c2 2 5 2 7 0" fill="none" stroke="#1a2629" stroke-width="2.2" stroke-linecap="round"/>
      </g>
    </svg>`;
  }

  function virusArtSvg(organ) {
    const m = ORGAN_META[organ];
    return `<svg viewBox="0 0 96 96" aria-hidden="true">
      <ellipse cx="48" cy="83" rx="22" ry="5" fill="rgba(26,38,41,0.14)"/>
      <!-- Floating spores -->
      <circle cx="16" cy="24" r="4" fill="${m.color}" stroke="#1a2629" stroke-width="2.2"/>
      <circle cx="80" cy="28" r="3.5" fill="${m.light}" stroke="#1a2629" stroke-width="2"/>
      <circle cx="82" cy="70" r="3" fill="${m.color}" stroke="#1a2629" stroke-width="2"/>
      <!-- Spikes -->
      <g stroke="#1a2629" stroke-width="3.2" stroke-linecap="round">
        <line x1="48" y1="12" x2="48" y2="26"/>
        <line x1="48" y1="70" x2="48" y2="82"/>
        <line x1="14" y1="48" x2="26" y2="48"/>
        <line x1="70" y1="48" x2="82" y2="48"/>
        <line x1="23" y1="23" x2="32" y2="32"/>
        <line x1="73" y1="23" x2="64" y2="32"/>
        <line x1="23" y1="73" x2="32" y2="64"/>
        <line x1="73" y1="73" x2="64" y2="64"/>
      </g>
      <circle cx="48" cy="12" r="4.5" fill="${m.color}" stroke="#1a2629" stroke-width="2.5"/>
      <circle cx="48" cy="81" r="4.5" fill="${m.color}" stroke="#1a2629" stroke-width="2.5"/>
      <circle cx="14" cy="48" r="4.5" fill="${m.color}" stroke="#1a2629" stroke-width="2.5"/>
      <circle cx="82" cy="48" r="4.5" fill="${m.color}" stroke="#1a2629" stroke-width="2.5"/>
      <circle cx="23" cy="23" r="4" fill="${m.light}" stroke="#1a2629" stroke-width="2.4"/>
      <circle cx="73" cy="23" r="4" fill="${m.light}" stroke="#1a2629" stroke-width="2.4"/>
      <circle cx="23" cy="73" r="4" fill="${m.light}" stroke="#1a2629" stroke-width="2.4"/>
      <circle cx="73" cy="73" r="4" fill="${m.light}" stroke="#1a2629" stroke-width="2.4"/>
      <!-- Germ body -->
      <circle cx="48" cy="48" r="24" fill="${m.color}" stroke="#1a2629" stroke-width="3.6"/>
      <circle cx="38" cy="36" r="5" fill="${m.light}" opacity="0.65"/>
      <!-- Mischievous eyes -->
      <path d="M33 41l10 4" stroke="#1a2629" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M63 41l-10 4" stroke="#1a2629" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="39" cy="48" r="3.2" fill="#fff" stroke="#1a2629" stroke-width="2"/>
      <circle cx="57" cy="48" r="3.2" fill="#fff" stroke="#1a2629" stroke-width="2"/>
      <path d="M38 59c3.5-3 7 2 10 0s6.5-3 10 0" fill="none" stroke="#1a2629" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`;
  }

  function medicineArtSvg(organ) {
    const m = ORGAN_META[organ];
    return `<svg viewBox="0 0 96 96" aria-hidden="true">
      <ellipse cx="48" cy="83" rx="22" ry="5" fill="rgba(26,38,41,0.12)"/>
      <!-- Sparkles -->
      <path d="M19 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="${m.color}" stroke="#1a2629" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M77 20l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#fbbf24" stroke="#1a2629" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- Glossy capsule pill -->
      <g transform="rotate(-38 48 48)">
        <rect x="20" y="30" width="56" height="36" rx="18" fill="#ffffff" stroke="#1a2629" stroke-width="3.8"/>
        <path d="M48 30h10a18 18 0 0 1 0 36H48V30z" fill="${m.color}" stroke="#1a2629" stroke-width="3.8" stroke-linejoin="round"/>
        <line x1="48" y1="30" x2="48" y2="66" stroke="#1a2629" stroke-width="3.5"/>
        <!-- Glossy reflection -->
        <path d="M29 39h13" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>
        <path d="M54 39h9" stroke="${m.light}" stroke-width="4" stroke-linecap="round"/>
      </g>
      <!-- Medical cross badge -->
      <circle cx="70" cy="68" r="13" fill="#ffffff" stroke="#1a2629" stroke-width="3"/>
      <path d="M70 61v14M63 68h14" stroke="${m.color}" stroke-width="4.5" stroke-linecap="round"/>
    </svg>`;
  }

  function treatmentArtSvg(treatment) {
    if (treatment === 'thief') {
      return `<svg viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r="34" fill="#dbeafe" stroke="#1a2629" stroke-width="3" stroke-dasharray="6 5"/>
        <!-- Snatched Heart -->
        <path d="M48 63C39 57 30 49 30 39c0-6 4.7-10.5 10.5-10.5 3.3 0 6.1 1.6 7.5 4.2 1.4-2.6 4.2-4.2 7.5-4.2C61.3 28.5 66 33 66 39c0 10-9 18-18 24z"
          fill="#ef4444" stroke="#1a2629" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Thief latex glove hand grabbing -->
        <path d="M16 74l18-18c3-3 7-1 8 2l5-5c3-3 7-1 8 3l6-5c3-2 7 0 7 4l-13 18c-3 4-9 8-16 8H24z"
          fill="#f8fafc" stroke="#1a2629" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M12 72l12-12 14 14-12 12z" fill="#0f766e" stroke="#1a2629" stroke-width="3" stroke-linejoin="round"/>
      </svg>`;
    }

    if (treatment === 'transplant') {
      return `<svg viewBox="0 0 96 96" aria-hidden="true">
        <!-- Top swap arrow -->
        <path d="M24 30c14-14 34-14 48 0" fill="none" stroke="#0f766e" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M62 29l11 2-3-11" fill="none" stroke="#0f766e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Bottom swap arrow -->
        <path d="M72 66c-14 14-34 14-48 0" fill="none" stroke="#d97706" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M34 67l-11-2 3 11" fill="none" stroke="#d97706" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Left Organ Badge (infected hint) -->
        <circle cx="24" cy="48" r="14" fill="#ef4444" stroke="#1a2629" stroke-width="3.2"/>
        <path d="M19 43l10 10M29 43L19 53" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
        <!-- Right Organ Badge (healthy check) -->
        <circle cx="72" cy="48" r="14" fill="#16a34a" stroke="#1a2629" stroke-width="3.2"/>
        <path d="M66 48l4.5 4.5 8.5-9" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }

    if (treatment === 'contagion') {
      return `<svg viewBox="0 0 96 96" aria-hidden="true">
        <!-- Radiating arcs -->
        <path d="M48 48L20 24M48 48l28-24M48 48L20 72M48 48l28 24" stroke="#dc2626" stroke-width="3.5" stroke-dasharray="5 4" stroke-linecap="round"/>
        <!-- Center bio virus -->
        <circle cx="48" cy="48" r="17" fill="#dc2626" stroke="#1a2629" stroke-width="3.5"/>
        <circle cx="42" cy="46" r="2.6" fill="#fff"/>
        <circle cx="54" cy="46" r="2.6" fill="#fff"/>
        <path d="M42 54c3-2 9-2 12 0" fill="none" stroke="#1a2629" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Spreading satellites -->
        <circle cx="20" cy="24" r="9" fill="#2563eb" stroke="#1a2629" stroke-width="2.8"/>
        <circle cx="76" cy="24" r="9" fill="#16a34a" stroke="#1a2629" stroke-width="2.8"/>
        <circle cx="20" cy="72" r="9" fill="#d97706" stroke="#1a2629" stroke-width="2.8"/>
        <circle cx="76" cy="72" r="9" fill="#ef4444" stroke="#1a2629" stroke-width="2.8"/>
      </svg>`;
    }

    // Body Swap
    return `<svg viewBox="0 0 96 96" aria-hidden="true">
      <!-- Left silhouette -->
      <circle cx="26" cy="30" r="8" fill="#2563eb" stroke="#1a2629" stroke-width="3"/>
      <path d="M13 62c0-10 6-18 13-18s13 8 13 18v6H13v-6z" fill="#3b82f6" stroke="#1a2629" stroke-width="3" stroke-linejoin="round"/>
      <!-- Right silhouette -->
      <circle cx="70" cy="30" r="8" fill="#d97706" stroke="#1a2629" stroke-width="3"/>
      <path d="M57 62c0-10 6-18 13-18s13 8 13 18v6H57v-6z" fill="#f59e0b" stroke="#1a2629" stroke-width="3" stroke-linejoin="round"/>
      <!-- Big double swap arrows -->
      <path d="M35 20h26l-7-7M61 76H35l7 7" fill="none" stroke="#1a2629" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M35 20h26l-7-7" fill="none" stroke="#0f766e" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M61 76H35l7 7" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  function cardBackSvg() {
    return `<svg viewBox="0 0 96 134" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="96" height="134" fill="#133438"/>
      <rect x="6" y="6" width="84" height="122" rx="8" fill="none" stroke="#f59e0b" stroke-width="2.5"/>
      <rect x="12" y="12" width="72" height="110" rx="5" fill="#1b464a" stroke="rgba(253,248,239,0.28)" stroke-width="1.5"/>
      <circle cx="48" cy="67" r="24" fill="#fdf8ef" stroke="#1a2629" stroke-width="2.5"/>
      <path d="M48 48v38M29 67h38" stroke="#133438" stroke-width="2" opacity="0.18"/>
      <circle cx="48" cy="67" r="12" fill="#dc2626" stroke="#1a2629" stroke-width="2.4"/>
      <circle cx="48" cy="49" r="3.5" fill="#f59e0b" stroke="#1a2629" stroke-width="2"/>
      <circle cx="48" cy="85" r="3.5" fill="#f59e0b" stroke="#1a2629" stroke-width="2"/>
      <circle cx="30" cy="67" r="3.5" fill="#f59e0b" stroke="#1a2629" stroke-width="2"/>
      <circle cx="66" cy="67" r="3.5" fill="#f59e0b" stroke="#1a2629" stroke-width="2"/>
      <circle cx="44" cy="65" r="2" fill="#fff"/>
      <circle cx="52" cy="65" r="2" fill="#fff"/>
    </svg>`;
  }

  function brandIconSvg() {
    return `<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
      <circle cx="16" cy="16" r="11" fill="#dc2626" stroke="#fdf8ef" stroke-width="2"/>
      <line x1="16" y1="2" x2="16" y2="6" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="16" y1="26" x2="16" y2="30" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="2" y1="16" x2="6" y2="16" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="26" y1="16" x2="30" y2="16" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="12.5" cy="15" r="2" fill="#fff"/>
      <circle cx="19.5" cy="15" r="2" fill="#fff"/>
    </svg>`;
  }

  function trophySvg() {
    return `<svg viewBox="0 0 96 96" width="76" height="76" aria-hidden="true">
      <path d="M26 20h44v20c0 14-10 24-22 24S26 54 26 40V20z" fill="#fbbf24" stroke="#1a2629" stroke-width="4" stroke-linejoin="round"/>
      <path d="M26 26H14c0 14 6 20 14 20M70 26h12c0 14-6 20-14 20" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
      <path d="M48 64v12M32 82h32l-4-8H36l-4 8z" fill="#f59e0b" stroke="#1a2629" stroke-width="3.6" stroke-linejoin="round"/>
      <path d="M48 31l3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z" fill="#fff7ed" stroke="#92400e" stroke-width="2" stroke-linejoin="round"/>
    </svg>`;
  }

  function renderCardHtml(card, opts = {}) {
    const sizeClass = opts.size ? `size-${opts.size}` : '';
    let theme = 'treatment';
    let pill = 'CARD';
    let title = '';
    let desc = '';
    let art = '';
    let corner = '';

    if (card.kind === 'organ') {
      theme = card.organ;
      pill = 'ORGAN';
      title = ORGAN_META[card.organ].label;
      desc = 'Add to your body';
      art = organArtSvg(card.organ);
      corner = organMiniSvg(card.organ);
    } else if (card.kind === 'virus') {
      theme = card.organ;
      pill = 'VIRUS';
      title = `${ORGAN_META[card.organ].label} Virus`;
      desc = 'Infect or destroy';
      art = virusArtSvg(card.organ);
      corner = organMiniSvg(card.organ);
    } else if (card.kind === 'medicine') {
      theme = card.organ;
      pill = 'MED';
      title = `${ORGAN_META[card.organ].label} Med`;
      desc = 'Cure or immunize';
      art = medicineArtSvg(card.organ);
      corner = organMiniSvg(card.organ);
    } else if (card.kind === 'treatment') {
      const t = TREATMENT_META[card.treatment];
      theme = 'treatment';
      pill = t.tag;
      title = t.label;
      desc = t.short;
      art = treatmentArtSvg(card.treatment);
      corner = '';
    }

    return `<div class="vcard kind-${card.kind} theme-${theme} ${sizeClass}">
      <div class="vcard-head">
        <span class="vcard-type-pill">${pill}</span>
        <span class="vcard-corner-icon">${corner}</span>
      </div>
      <div class="vcard-art-well">${art}</div>
      <div class="vcard-foot">
        <div class="vcard-title">${title}</div>
        <div class="vcard-desc">${desc}</div>
      </div>
    </div>`;
  }

  function renderModifierChip(modCard) {
    const cls = modCard.kind === 'virus' ? 'mod-virus' : 'mod-medicine';
    const svg = modCard.kind === 'virus' ? virusArtSvg(modCard.organ) : medicineArtSvg(modCard.organ);
    const label = modCard.kind === 'virus' ? 'Virus' : 'Medicine';
    return `<span class="mod-chip ${cls}" title="${label}">${svg}</span>`;
  }

  window.VirusArt = {
    ORGAN_META,
    TREATMENT_META,
    organMiniSvg,
    organArtSvg,
    virusArtSvg,
    medicineArtSvg,
    treatmentArtSvg,
    cardBackSvg,
    brandIconSvg,
    trophySvg,
    renderCardHtml,
    renderModifierChip,
  };
})();
