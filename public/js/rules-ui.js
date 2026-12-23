(function () {
  'use strict';

  function renderRulesContent() {
    const el = document.getElementById('rules-body');
    if (!el) return;

    el.innerHTML = `
      <p><strong>Goal:</strong> Be the first player to assemble a body with all <strong>4 different healthy organs</strong> — <strong>Brain, Heart, Stomach, and Bone</strong>. Vaccinated and immunized organs count as healthy!</p>

      <div class="rules-grid">
        <div class="rule-box">
          <h4>Your Turn</h4>
          <p>Hold 3 cards. Either <strong>play 1 card</strong> or <strong>discard 1–3 cards</strong>, then automatically draw back up to 3.</p>
        </div>
        <div class="rule-box">
          <h4>Organs (4 Types)</h4>
          <p>Place matching organs in your own body. You can never hold two of the same organ at once.</p>
        </div>
        <div class="rule-box">
          <h4>Viruses &amp; Medicines</h4>
          <p>Viruses infect or destroy <em>rivals’</em> matching organs. Medicines cure, vaccinate, or immunize <em>your own</em>.</p>
        </div>
      </div>

      <div>
        <h4 style="margin:0 0 8px;font-family:var(--font-display)">Organ States</h4>
        <div class="rule-states">
          <span class="state-chip">Healthy (0 cards)</span>
          <span class="state-chip" style="background:#fee2e2">Infected (1 Virus)</span>
          <span class="state-chip" style="background:#ccfbf1">Vaccinated (1 Med)</span>
          <span class="state-chip" style="background:#fef3c7">Immunized (2 Meds — Locked!)</span>
        </div>
        <p style="margin:8px 0 0;font-size:0.84rem;color:var(--ink-muted)">
          2nd Virus on an Infected organ <strong>destroys</strong> it (all discarded). A Virus + Med cancel each other back to Healthy. 2nd Med <strong>immunizes</strong> an organ against viruses, steals, transplants, and contagion.
        </p>
      </div>

      <div>
        <h4 style="margin:0 0 8px;font-family:var(--font-display)">Wild / Treatment Cards</h4>
        <div class="rules-grid">
          <div class="rule-box">
            <h4>Organ Thief</h4>
            <p>Steal a non-immunized organ from another player (must not duplicate one you already have).</p>
          </div>
          <div class="rule-box">
            <h4>Transplant</h4>
            <p>Swap one of your non-immunized organs with a rival’s — great for trading away an infected organ!</p>
          </div>
          <div class="rule-box">
            <h4>Contagion</h4>
            <p>Move viruses off your infected organs onto rivals’ healthy matching organs.</p>
          </div>
          <div class="rule-box">
            <h4>Body Swap</h4>
            <p>Swap your entire body of organs (including immunized ones!) with another player.</p>
          </div>
        </div>
      </div>
    `;
  }

  window.VirusRulesUI = { renderRulesContent };
})();
