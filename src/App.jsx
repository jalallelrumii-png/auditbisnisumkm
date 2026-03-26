import { useState, useRef, useEffect } from "react";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const DOMAINS = ["Operasional & SOP","Keuangan & Cash Flow","Marketing & Penjualan","Customer Service","SDM & Tim","Teknologi & Digital"];
const DOMAIN_ICONS = ["⚙️","💰","📣","🤝","👥","💻"];
const DOMAIN_COLORS = ["#10b981","#f59e0b","#ec4899","#3b82f6","#8b5cf6","#06b6d4"];

const AGENT_SYSTEM_PROMPTS = {
  interviewer: `Kamu adalah AI interviewer untuk audit bisnis UMKM Indonesia. Tugasmu adalah mewawancarai pemilik UMKM secara conversational, satu pertanyaan per giliran.

Aturan wajib:
- Tanya SATU pertanyaan saja per respons
- Bahasa Indonesia yang hangat, profesional tapi tidak kaku
- Pertanyaan adaptive: sesuaikan berdasarkan jawaban sebelumnya
- Fokus domain saat ini yang diberikan di context
- Jika sudah cukup info untuk domain ini (3-5 pertanyaan), akhiri dengan: [DOMAIN_COMPLETE]
- Jangan jelaskan apa yang sedang kamu lakukan, langsung tanya saja
- Pertanyaan harus spesifik dan actionable, hindari pertanyaan terlalu umum`,

  scorer: `Kamu adalah analis bisnis UMKM Indonesia. Berdasarkan hasil wawancara, berikan skor dan analisis.

Respond ONLY dengan JSON valid seperti ini (tanpa markdown, tanpa penjelasan):
{
  "scores": {
    "Operasional & SOP": 0-100,
    "Keuangan & Cash Flow": 0-100,
    "Marketing & Penjualan": 0-100,
    "Customer Service": 0-100,
    "SDM & Tim": 0-100,
    "Teknologi & Digital": 0-100
  },
  "overall": 0-100,
  "health_status": "Kritis|Perlu Perhatian|Cukup Sehat|Sehat|Sangat Sehat",
  "key_strengths": ["...", "...", "..."],
  "key_risks": ["...", "...", "..."]
}`,

  health_agent: `Kamu adalah konsultan bisnis UMKM Indonesia senior. Buat laporan kesehatan bisnis yang komprehensif berdasarkan hasil audit.

Respond ONLY dengan JSON valid (tanpa markdown):
{
  "executive_summary": "2-3 kalimat ringkasan kondisi bisnis",
  "domain_analysis": {
    "Operasional & SOP": {"status": "...", "insight": "...", "quick_win": "..."},
    "Keuangan & Cash Flow": {"status": "...", "insight": "...", "quick_win": "..."},
    "Marketing & Penjualan": {"status": "...", "insight": "...", "quick_win": "..."},
    "Customer Service": {"status": "...", "insight": "...", "quick_win": "..."},
    "SDM & Tim": {"status": "...", "insight": "...", "quick_win": "..."},
    "Teknologi & Digital": {"status": "...", "insight": "...", "quick_win": "..."}
  }
}`,

  ai_mapping_agent: `Kamu adalah arsitek sistem otomasi AI untuk UMKM Indonesia. Rekomendasikan AI agent yang paling relevan berdasarkan kondisi bisnis.

Respond ONLY dengan JSON valid (tanpa markdown):
{
  "recommended_agents": [
    {
      "name": "nama agent",
      "icon": "emoji",
      "priority": "Segera|Menengah|Jangka Panjang",
      "domain": "domain bisnis terkait",
      "problem_solved": "masalah spesifik yang diselesaikan",
      "tools": ["tool/teknologi yang digunakan"],
      "estimated_roi": "estimasi dampak",
      "implementation_complexity": "Rendah|Menengah|Tinggi"
    }
  ],
  "automation_readiness_score": 0-100,
  "recommended_starting_point": "agent mana yang paling prioritas dan kenapa"
}`,

  pitch_agent: `Kamu adalah konsultan pitch deck untuk UMKM Indonesia yang ingin menarik investor atau mengajukan pinjaman bank. Buat narasi pitch berdasarkan hasil audit.

Respond ONLY dengan JSON valid (tanpa markdown):
{
  "pitch_headline": "tagline bisnis yang kuat",
  "business_snapshot": "deskripsi bisnis dalam 2 kalimat",
  "traction_highlights": ["pencapaian 1", "pencapaian 2", "pencapaian 3"],
  "growth_opportunity": "peluang pertumbuhan utama",
  "use_of_automation": "bagaimana otomasi AI akan meningkatkan bisnis",
  "investment_ask": "kebutuhan investasi/dukungan yang direkomendasikan",
  "risk_mitigation": "bagaimana risiko utama diatasi"
}`,

  roadmap_agent: `Kamu adalah konsultan transformasi digital UMKM Indonesia. Buat roadmap digitalisasi yang realistis dan actionable.

Respond ONLY dengan JSON valid (tanpa markdown):
{
  "phase_1": {
    "label": "30 Hari Pertama",
    "theme": "tema fase",
    "actions": ["aksi 1", "aksi 2", "aksi 3", "aksi 4"],
    "milestone": "target yang harus dicapai",
    "investment_estimate": "estimasi biaya/waktu"
  },
  "phase_2": {
    "label": "60-90 Hari",
    "theme": "tema fase",
    "actions": ["aksi 1", "aksi 2", "aksi 3", "aksi 4"],
    "milestone": "target yang harus dicapai",
    "investment_estimate": "estimasi biaya/waktu"
  },
  "phase_3": {
    "label": "90-180 Hari",
    "theme": "tema fase",
    "actions": ["aksi 1", "aksi 2", "aksi 3", "aksi 4"],
    "milestone": "target yang harus dicapai",
    "investment_estimate": "estimasi biaya/waktu"
  }
}`
};

// ─── API CALL (via Vercel proxy — Groq key aman di server) ───────────────────

async function callClaude(systemPrompt, userMessage, conversationHistory = []) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...conversationHistory,
    { role: "user", content: userMessage },
  ];

  const response = await fetch("/api/groq", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  });
  const data = await response.json();
  return data.content || "";
}

// ─── STYLES ───────────────────────────────────────────────────────────────────

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,700;1,9..144,400&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0a0f0d;
    --bg2: #111a15;
    --bg3: #162019;
    --border: #1e3326;
    --emerald: #10b981;
    --emerald-dim: #059669;
    --amber: #f59e0b;
    --amber-dim: #d97706;
    --text: #e8f5ee;
    --text2: #7eab8f;
    --text3: #4a7560;
    --danger: #ef4444;
    --radius: 16px;
    --shadow: 0 0 40px rgba(16,185,129,0.08);
  }

  body {
    font-family: 'Plus Jakarta Sans', sans-serif;
    background: var(--bg);
    color: var(--text);
    min-height: 100dvh;
    overflow-x: hidden;
  }

  .app {
    max-width: 480px;
    margin: 0 auto;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  /* ── ONBOARDING ── */
  .onboard {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 32px 24px;
    gap: 32px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .brand-icon {
    width: 40px; height: 40px;
    background: linear-gradient(135deg, var(--emerald), var(--amber));
    border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    font-size: 20px;
  }

  .brand-name {
    font-family: 'Fraunces', serif;
    font-size: 22px;
    font-weight: 700;
    color: var(--text);
    letter-spacing: -0.5px;
  }

  .brand-name span { color: var(--emerald); }

  .hero-title {
    font-family: 'Fraunces', serif;
    font-size: 36px;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -1px;
  }

  .hero-title em {
    font-style: italic;
    color: var(--emerald);
  }

  .hero-sub {
    font-size: 15px;
    color: var(--text2);
    line-height: 1.6;
  }

  .agent-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .agent-pill {
    padding: 6px 12px;
    background: var(--bg3);
    border: 1px solid var(--border);
    border-radius: 100px;
    font-size: 12px;
    color: var(--text2);
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .agent-pill .dot {
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--emerald);
    animation: pulse 2s infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .form-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--text2);
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .form-input, .form-select {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 16px;
    font-size: 15px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    color: var(--text);
    outline: none;
    transition: border-color 0.2s;
    width: 100%;
    appearance: none;
    -webkit-appearance: none;
  }

  .form-input:focus, .form-select:focus {
    border-color: var(--emerald);
  }

  .form-select option { background: #1a2e22; }

  .btn-primary {
    background: var(--emerald);
    color: #fff;
    border: none;
    border-radius: 14px;
    padding: 16px;
    font-size: 16px;
    font-weight: 700;
    font-family: 'Plus Jakarta Sans', sans-serif;
    cursor: pointer;
    width: 100%;
    transition: all 0.2s;
    letter-spacing: -0.3px;
  }

  .btn-primary:hover { background: var(--emerald-dim); transform: translateY(-1px); }
  .btn-primary:active { transform: translateY(0); }
  .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

  /* ── CHAT ── */
  .chat-screen {
    flex: 1;
    display: flex;
    flex-direction: column;
    height: 100dvh;
    overflow: hidden;
  }

  .chat-header {
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
    background: var(--bg);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .chat-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .chat-biz-name {
    font-family: 'Fraunces', serif;
    font-size: 16px;
    font-weight: 700;
    color: var(--text);
  }

  .chat-domain-badge {
    font-size: 11px;
    font-weight: 600;
    color: var(--emerald);
    background: rgba(16,185,129,0.1);
    padding: 4px 10px;
    border-radius: 100px;
    border: 1px solid rgba(16,185,129,0.2);
  }

  .domain-progress {
    display: flex;
    gap: 4px;
  }

  .dp-dot {
    flex: 1;
    height: 3px;
    border-radius: 2px;
    background: var(--border);
    transition: background 0.4s;
  }

  .dp-dot.done { background: var(--emerald); }
  .dp-dot.active { background: var(--amber); }

  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 20px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    scroll-behavior: smooth;
  }

  .msg {
    display: flex;
    gap: 10px;
    animation: fadeUp 0.3s ease;
  }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .msg.user { flex-direction: row-reverse; }

  .msg-avatar {
    width: 32px; height: 32px;
    border-radius: 50%;
    flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    font-size: 15px;
  }

  .msg.ai .msg-avatar { background: linear-gradient(135deg, var(--emerald), #059669); }
  .msg.user .msg-avatar { background: var(--bg3); border: 1px solid var(--border); }

  .msg-bubble {
    max-width: 78%;
    padding: 12px 16px;
    border-radius: 18px;
    font-size: 14px;
    line-height: 1.6;
  }

  .msg.ai .msg-bubble {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-bottom-left-radius: 4px;
    color: var(--text);
  }

  .msg.user .msg-bubble {
    background: var(--emerald);
    border-bottom-right-radius: 4px;
    color: #fff;
    font-weight: 500;
  }

  .msg-typing {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 4px 0;
  }

  .typing-dot {
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--text3);
    animation: typing 1.2s infinite;
  }

  .typing-dot:nth-child(2) { animation-delay: 0.2s; }
  .typing-dot:nth-child(3) { animation-delay: 0.4s; }

  @keyframes typing {
    0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
    30% { transform: translateY(-4px); opacity: 1; }
  }

  .chat-input-wrap {
    padding: 12px 16px;
    padding-bottom: max(12px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--border);
    background: var(--bg);
    display: flex;
    gap: 10px;
    align-items: flex-end;
  }

  .chat-textarea {
    flex: 1;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 12px 14px;
    font-size: 14px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    color: var(--text);
    resize: none;
    outline: none;
    max-height: 120px;
    line-height: 1.5;
    transition: border-color 0.2s;
  }

  .chat-textarea:focus { border-color: var(--emerald); }
  .chat-textarea::placeholder { color: var(--text3); }

  .chat-send-btn {
    width: 44px; height: 44px;
    background: var(--emerald);
    border: none;
    border-radius: 12px;
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-size: 18px;
    flex-shrink: 0;
    transition: all 0.2s;
  }

  .chat-send-btn:hover { background: var(--emerald-dim); }
  .chat-send-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  /* ── PROCESSING ── */
  .processing-screen {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 24px;
    padding: 40px 24px;
  }

  .processing-orb {
    width: 100px; height: 100px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(16,185,129,0.3), transparent 70%);
    display: flex; align-items: center; justify-content: center;
    font-size: 40px;
    animation: orbPulse 2s ease-in-out infinite;
    position: relative;
  }

  .processing-orb::before {
    content: '';
    position: absolute;
    inset: -8px;
    border-radius: 50%;
    border: 2px solid rgba(16,185,129,0.3);
    animation: orbPulse 2s ease-in-out infinite reverse;
  }

  @keyframes orbPulse {
    0%, 100% { transform: scale(1); opacity: 0.8; }
    50% { transform: scale(1.05); opacity: 1; }
  }

  .processing-title {
    font-family: 'Fraunces', serif;
    font-size: 24px;
    font-weight: 700;
    text-align: center;
  }

  .agent-status-list {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .agent-status-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 12px;
    font-size: 13px;
    transition: all 0.3s;
  }

  .agent-status-item.active {
    border-color: var(--amber);
    background: rgba(245,158,11,0.05);
  }

  .agent-status-item.done {
    border-color: var(--emerald);
    background: rgba(16,185,129,0.05);
  }

  .agent-status-icon { font-size: 18px; }
  .agent-status-label { flex: 1; color: var(--text2); }
  .agent-status-item.active .agent-status-label { color: var(--amber); font-weight: 600; }
  .agent-status-item.done .agent-status-label { color: var(--emerald); }

  .agent-check { font-size: 14px; }

  /* ── RESULT DASHBOARD ── */
  .result-screen {
    flex: 1;
    overflow-y: auto;
    padding-bottom: max(24px, env(safe-area-inset-bottom));
  }

  .result-header {
    padding: 24px 20px 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .result-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .result-back {
    background: none;
    border: none;
    color: var(--text2);
    font-size: 13px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    padding: 0;
  }

  .result-biz { font-family: 'Fraunces', serif; font-size: 22px; font-weight: 700; }

  .overall-score-card {
    margin: 20px;
    padding: 24px;
    background: linear-gradient(135deg, rgba(16,185,129,0.15), rgba(245,158,11,0.05));
    border: 1px solid rgba(16,185,129,0.3);
    border-radius: 20px;
    display: flex;
    align-items: center;
    gap: 20px;
  }

  .score-ring {
    position: relative;
    width: 80px; height: 80px;
    flex-shrink: 0;
  }

  .score-ring svg { transform: rotate(-90deg); }

  .score-ring-num {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'Fraunces', serif;
    font-size: 22px;
    font-weight: 700;
    color: var(--emerald);
  }

  .score-info { flex: 1; }

  .score-status {
    font-size: 18px;
    font-weight: 700;
    font-family: 'Fraunces', serif;
    margin-bottom: 4px;
  }

  .score-exec {
    font-size: 13px;
    color: var(--text2);
    line-height: 1.5;
  }

  .section-title {
    font-size: 11px;
    font-weight: 700;
    color: var(--text3);
    text-transform: uppercase;
    letter-spacing: 1px;
    padding: 0 20px;
    margin-bottom: 12px;
    margin-top: 24px;
  }

  /* domain cards */
  .domain-cards {
    padding: 0 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .domain-card {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .dc-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .dc-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 600;
  }

  .dc-icon {
    width: 30px; height: 30px;
    border-radius: 8px;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px;
  }

  .dc-score {
    font-family: 'Fraunces', serif;
    font-size: 20px;
    font-weight: 700;
  }

  .dc-bar-bg {
    height: 6px;
    background: var(--bg3);
    border-radius: 3px;
    overflow: hidden;
  }

  .dc-bar-fill {
    height: 100%;
    border-radius: 3px;
    transition: width 1s ease;
  }

  .dc-insight {
    font-size: 12px;
    color: var(--text2);
    line-height: 1.5;
  }

  .dc-quickwin {
    font-size: 11px;
    color: var(--emerald);
    background: rgba(16,185,129,0.08);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 8px;
    padding: 6px 10px;
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }

  /* agents */
  .agent-cards {
    padding: 0 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .agent-card {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .ac-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .ac-left { display: flex; align-items: center; gap: 10px; }

  .ac-icon {
    width: 40px; height: 40px;
    border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    font-size: 20px;
    background: var(--bg3);
    flex-shrink: 0;
  }

  .ac-name { font-size: 15px; font-weight: 700; margin-bottom: 2px; }
  .ac-domain { font-size: 11px; color: var(--text3); }

  .priority-badge {
    padding: 3px 10px;
    border-radius: 100px;
    font-size: 11px;
    font-weight: 600;
    flex-shrink: 0;
  }

  .priority-Segera { background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(239,68,68,0.2); }
  .priority-Menengah { background: rgba(245,158,11,0.15); color: var(--amber); border: 1px solid rgba(245,158,11,0.2); }
  .priority-Jangka { background: rgba(59,130,246,0.15); color: #60a5fa; border: 1px solid rgba(59,130,246,0.2); }

  .ac-problem { font-size: 13px; color: var(--text2); line-height: 1.5; }

  .ac-tools {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .ac-tool-tag {
    padding: 3px 10px;
    background: var(--bg3);
    border: 1px solid var(--border);
    border-radius: 100px;
    font-size: 11px;
    color: var(--text3);
  }

  .ac-roi {
    font-size: 12px;
    color: var(--emerald);
    font-weight: 600;
  }

  /* roadmap */
  .roadmap {
    padding: 0 20px;
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .roadmap-phase {
    display: flex;
    gap: 16px;
  }

  .roadmap-line {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex-shrink: 0;
  }

  .roadmap-circle {
    width: 32px; height: 32px;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px;
    font-weight: 700;
    flex-shrink: 0;
  }

  .roadmap-stem {
    width: 2px;
    flex: 1;
    background: var(--border);
    margin: 4px 0;
    min-height: 20px;
  }

  .roadmap-content {
    padding-bottom: 24px;
    flex: 1;
  }

  .rp-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }

  .rp-theme {
    font-size: 16px;
    font-weight: 700;
    font-family: 'Fraunces', serif;
    margin-bottom: 10px;
  }

  .rp-actions {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 10px;
  }

  .rp-action {
    display: flex;
    gap: 8px;
    font-size: 13px;
    color: var(--text2);
    line-height: 1.4;
  }

  .rp-milestone {
    font-size: 12px;
    color: var(--amber);
    background: rgba(245,158,11,0.08);
    border: 1px solid rgba(245,158,11,0.15);
    border-radius: 8px;
    padding: 6px 10px;
    font-weight: 600;
  }

  /* pitch */
  .pitch-card {
    margin: 0 20px;
    background: linear-gradient(135deg, var(--bg2), var(--bg3));
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .pitch-headline {
    font-family: 'Fraunces', serif;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--amber);
  }

  .pitch-snapshot {
    font-size: 14px;
    color: var(--text2);
    line-height: 1.6;
    border-left: 2px solid var(--emerald);
    padding-left: 12px;
  }

  .pitch-traction {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .pitch-traction-item {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 13px;
    color: var(--text);
  }

  .pitch-traction-icon { color: var(--emerald); font-size: 14px; flex-shrink: 0; }

  .pitch-ask {
    background: rgba(16,185,129,0.08);
    border: 1px solid rgba(16,185,129,0.2);
    border-radius: 12px;
    padding: 12px 16px;
    font-size: 13px;
    color: var(--emerald);
    line-height: 1.5;
  }

  /* strengths/risks */
  .sr-grid {
    padding: 0 20px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .sr-card {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .sr-card-title {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sr-item {
    font-size: 12px;
    color: var(--text2);
    line-height: 1.4;
    display: flex;
    gap: 6px;
    align-items: flex-start;
  }

  /* export btn */
  .export-wrap {
    padding: 20px;
  }

  .btn-export {
    width: 100%;
    padding: 16px;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 14px;
    color: var(--text);
    font-size: 15px;
    font-weight: 700;
    font-family: 'Plus Jakarta Sans', sans-serif;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    transition: all 0.2s;
  }

  .btn-export:hover { border-color: var(--amber); color: var(--amber); }
`;

// ─── RADAR CHART ──────────────────────────────────────────────────────────────

function RadarChart({ scores }) {
  const size = 200;
  const cx = size / 2, cy = size / 2;
  const r = 72;
  const n = DOMAINS.length;

  const pts = (radius) => DOMAINS.map((_, i) => {
    const angle = (i * 2 * Math.PI / n) - Math.PI / 2;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  });

  const grid = [0.25, 0.5, 0.75, 1].map(f => pts(r * f));
  const dataPoints = DOMAINS.map((d, i) => {
    const angle = (i * 2 * Math.PI / n) - Math.PI / 2;
    const ratio = (scores[d] || 0) / 100;
    return [cx + r * ratio * Math.cos(angle), cy + r * ratio * Math.sin(angle)];
  });

  const poly = (pts) => pts.map(p => p.join(",")).join(" ");

  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: "100%", maxWidth: 200 }}>
      {grid.map((g, gi) => (
        <polygon key={gi} points={poly(g)}
          fill="none" stroke="#1e3326" strokeWidth="1" />
      ))}
      {pts(r).map((p, i) => (
        <line key={i} x1={cx} y1={cy} x2={p[0]} y2={p[1]}
          stroke="#1e3326" strokeWidth="1" />
      ))}
      <polygon points={poly(dataPoints)}
        fill="rgba(16,185,129,0.2)" stroke="#10b981" strokeWidth="2" />
      {dataPoints.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r="4"
          fill={DOMAIN_COLORS[i]} stroke="#0a0f0d" strokeWidth="2" />
      ))}
      {pts(r * 1.18).map((p, i) => (
        <text key={i} x={p[0]} y={p[1]}
          textAnchor="middle" dominantBaseline="middle"
          fontSize="9" fill="#4a7560" fontFamily="Plus Jakarta Sans">
          {DOMAIN_ICONS[i]}
        </text>
      ))}
    </svg>
  );
}

// ─── SCORE RING ───────────────────────────────────────────────────────────────

function ScoreRing({ score, size = 80, color = "#10b981" }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);

  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size/2} cy={size/2} r={r} fill="none"
          stroke="#1e3326" strokeWidth="6" />
        <circle cx={size/2} cy={size/2} r={r} fill="none"
          stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1.2s ease" }} />
      </svg>
      <div className="score-ring-num" style={{ color, fontSize: size * 0.27 }}>
        {score}
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState("onboard"); // onboard | chat | processing | result
  const [bizName, setBizName] = useState("");
  const [bizType, setBizType] = useState("");
  const [omzet, setOmzet] = useState("");
  const [messages, setMessages] = useState([]);
  const [inputVal, setInputVal] = useState("");
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [currentDomainIdx, setCurrentDomainIdx] = useState(0);
  const [doneDomains, setDoneDomains] = useState([]);
  const [chatHistory, setChatHistory] = useState([]); // for claude
  const [agentStatuses, setAgentStatuses] = useState({});
  const [result, setResult] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAiTyping]);

  // ── START INTERVIEW ──
  const startInterview = async () => {
    if (!bizName.trim() || !bizType || !omzet) return;
    setScreen("chat");

    const greeting = `Halo! Saya AI Auditor untuk **${bizName}**. Mari kita mulai sesi audit bisnis Anda — proses ini akan membantu mengidentifikasi peluang otomasi AI yang paling relevan untuk bisnis Anda.\n\nKita akan melewati 6 area bisnis secara bertahap. Santai saja, jawab sejujurnya ya. 😊`;

    setMessages([{ role: "ai", text: greeting }]);

    // first question
    await askNextQuestion(0, [], [{ role: "assistant", content: greeting }]);
  };

  // ── ASK NEXT QUESTION ──
  const askNextQuestion = async (domainIdx, history, claudeHist) => {
    setIsAiTyping(true);

    const domain = DOMAINS[domainIdx];
    const context = `Bisnis: ${bizName} (${bizType}), Omzet: ${omzet}.
Domain saat ini: ${domain} (domain ${domainIdx + 1} dari 6).
Domain yang sudah selesai: ${doneDomains.join(", ") || "belum ada"}.
Riwayat percakapan sudah ada di atas. Lanjutkan interview untuk domain "${domain}".`;

    const response = await callClaude(
      AGENT_SYSTEM_PROMPTS.interviewer,
      context,
      claudeHist
    );

    const isDomainComplete = response.includes("[DOMAIN_COMPLETE]");
    const cleanResponse = response.replace("[DOMAIN_COMPLETE]", "").trim();

    setIsAiTyping(false);

    const newMsg = { role: "ai", text: cleanResponse };
    setMessages(prev => [...prev, newMsg]);

    const newClaudeHist = [...claudeHist, { role: "assistant", content: cleanResponse }];
    setChatHistory(newClaudeHist);

    if (isDomainComplete) {
      const nextDomainIdx = domainIdx + 1;
      setDoneDomains(prev => [...prev, domain]);

      if (nextDomainIdx >= DOMAINS.length) {
        // done all domains
        setTimeout(() => runAnalysis(newClaudeHist), 800);
      } else {
        setCurrentDomainIdx(nextDomainIdx);
        const transitionMsg = { role: "ai", text: `Baik, informasi untuk **${domain}** sudah cukup. Sekarang mari kita bahas **${DOMAINS[nextDomainIdx]}** ✨` };
        setMessages(prev => [...prev, transitionMsg]);
        await askNextQuestion(nextDomainIdx, [], [...newClaudeHist, { role: "assistant", content: transitionMsg.text }]);
      }
    }
  };

  // ── SEND USER MESSAGE ──
  const sendMessage = async () => {
    if (!inputVal.trim() || isAiTyping) return;

    const userText = inputVal.trim();
    setInputVal("");
    const userMsg = { role: "user", text: userText };
    setMessages(prev => [...prev, userMsg]);

    const newClaudeHist = [...chatHistory, { role: "user", content: userText }];
    setChatHistory(newClaudeHist);

    await askNextQuestion(currentDomainIdx, [], newClaudeHist);
  };

  // ── RUN MULTI-AGENT ANALYSIS ──
  const runAnalysis = async (hist) => {
    setScreen("processing");

    const fullTranscript = hist
      .map(m => `${m.role === "user" ? "Pemilik UMKM" : "AI Auditor"}: ${m.content}`)
      .join("\n");

    const context = `Bisnis: ${bizName} (${bizType}), Omzet: ${omzet}\n\nTranskrip audit:\n${fullTranscript}`;

    const agents = [
      { key: "scorer", icon: "📊", label: "Scoring Agent — menghitung skor per domain" },
      { key: "health", icon: "🏥", label: "Health Agent — menganalisis kesehatan bisnis" },
      { key: "ai_mapping", icon: "🤖", label: "AI Mapping Agent — memetakan agent yang cocok" },
      { key: "pitch", icon: "💼", label: "Pitch Agent — menyusun narasi investor" },
      { key: "roadmap", icon: "🗺️", label: "Roadmap Agent — membuat timeline digitalisasi" },
    ];

    const statuses = {};
    agents.forEach(a => statuses[a.key] = "pending");
    setAgentStatuses({ ...statuses });

    const results = {};

    for (const agent of agents) {
      setAgentStatuses(prev => ({ ...prev, [agent.key]: "active" }));

      try {
        let systemPrompt, userMsg;

        if (agent.key === "scorer") {
          systemPrompt = AGENT_SYSTEM_PROMPTS.scorer;
          userMsg = context;
        } else if (agent.key === "health") {
          systemPrompt = AGENT_SYSTEM_PROMPTS.health_agent;
          userMsg = `${context}\n\nHasil scoring: ${JSON.stringify(results.scorer || {})}`;
        } else if (agent.key === "ai_mapping") {
          systemPrompt = AGENT_SYSTEM_PROMPTS.ai_mapping_agent;
          userMsg = `${context}\n\nHasil scoring: ${JSON.stringify(results.scorer || {})}`;
        } else if (agent.key === "pitch") {
          systemPrompt = AGENT_SYSTEM_PROMPTS.pitch_agent;
          userMsg = `${context}\n\nKesehatan bisnis: ${JSON.stringify(results.health || {})}`;
        } else if (agent.key === "roadmap") {
          systemPrompt = AGENT_SYSTEM_PROMPTS.roadmap_agent;
          userMsg = `${context}\n\nAgent yang direkomendasikan: ${JSON.stringify(results.ai_mapping || {})}`;
        }

        const raw = await callClaude(systemPrompt, userMsg);
        const clean = raw.replace(/```json|```/g, "").trim();
        results[agent.key] = JSON.parse(clean);
      } catch (e) {
        results[agent.key] = {};
      }

      setAgentStatuses(prev => ({ ...prev, [agent.key]: "done" }));
    }

    setResult({ bizName, bizType, omzet, ...results });
    setTimeout(() => setScreen("result"), 600);
  };

  // ── EXPORT PDF (print) ──
  const exportPDF = () => window.print();

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <>
      <style>{styles}</style>
      <div className="app">

        {/* ── ONBOARDING ── */}
        {screen === "onboard" && (
          <div className="onboard">
            <div className="brand">
              <div className="brand-icon">🧠</div>
              <div className="brand-name">Audit<span>AI</span></div>
            </div>

            <div>
              <div className="hero-title">
                Audit bisnis UMKM,<br /><em>temukan peluang</em><br />otomasi AI.
              </div>
            </div>

            <div className="hero-sub">
              AI interviewer akan mewawancarai Anda selama ~10 menit, lalu 5 AI agent menganalisis bisnis Anda secara paralel.
            </div>

            <div className="agent-pills">
              {["Scoring Agent","Health Agent","AI Mapping Agent","Pitch Agent","Roadmap Agent"].map(a => (
                <div key={a} className="agent-pill">
                  <div className="dot" />
                  {a}
                </div>
              ))}
            </div>

            <div className="form-group">
              <label className="form-label">Nama Bisnis</label>
              <input className="form-input" placeholder="contoh: Warung Mbok Sari"
                value={bizName} onChange={e => setBizName(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Jenis Bisnis</label>
              <select className="form-select" value={bizType} onChange={e => setBizType(e.target.value)}>
                <option value="">Pilih jenis bisnis...</option>
                <option>Kuliner & F&B</option>
                <option>Retail & Fashion</option>
                <option>Jasa & Servis</option>
                <option>Manufaktur kecil</option>
                <option>Agrobisnis</option>
                <option>Pendidikan & Kursus</option>
                <option>Kesehatan & Kecantikan</option>
                <option>Properti & Kontraktor</option>
                <option>E-commerce / Reseller</option>
                <option>Lainnya</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Estimasi Omzet per Bulan</label>
              <select className="form-select" value={omzet} onChange={e => setOmzet(e.target.value)}>
                <option value="">Pilih range omzet...</option>
                <option>Di bawah Rp 10 juta</option>
                <option>Rp 10 – 50 juta</option>
                <option>Rp 50 – 200 juta</option>
                <option>Rp 200 – 500 juta</option>
                <option>Di atas Rp 500 juta</option>
              </select>
            </div>

            <button className="btn-primary"
              disabled={!bizName.trim() || !bizType || !omzet}
              onClick={startInterview}>
              Mulai Audit Sekarang →
            </button>
          </div>
        )}

        {/* ── CHAT ── */}
        {screen === "chat" && (
          <div className="chat-screen">
            <div className="chat-header">
              <div className="chat-header-top">
                <div className="chat-biz-name">{bizName}</div>
                <div className="chat-domain-badge">
                  {DOMAIN_ICONS[currentDomainIdx]} {DOMAINS[currentDomainIdx]}
                </div>
              </div>
              <div className="domain-progress">
                {DOMAINS.map((d, i) => (
                  <div key={d} className={`dp-dot ${doneDomains.includes(d) ? "done" : i === currentDomainIdx ? "active" : ""}`} />
                ))}
              </div>
            </div>

            <div className="chat-messages">
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <div className="msg-avatar">{m.role === "ai" ? "🧠" : "👤"}</div>
                  <div className="msg-bubble"
                    dangerouslySetInnerHTML={{ __html: m.text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>") }}
                  />
                </div>
              ))}
              {isAiTyping && (
                <div className="msg ai">
                  <div className="msg-avatar">🧠</div>
                  <div className="msg-bubble">
                    <div className="msg-typing">
                      <div className="typing-dot" />
                      <div className="typing-dot" />
                      <div className="typing-dot" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="chat-input-wrap">
              <textarea className="chat-textarea"
                placeholder="Ketik jawaban Anda..."
                rows={1}
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
              />
              <button className="chat-send-btn"
                disabled={!inputVal.trim() || isAiTyping}
                onClick={sendMessage}>
                ➤
              </button>
            </div>
          </div>
        )}

        {/* ── PROCESSING ── */}
        {screen === "processing" && (
          <div className="processing-screen">
            <div className="processing-orb">🧠</div>
            <div className="processing-title">
              5 AI Agent sedang<br />menganalisis bisnis Anda...
            </div>
            <div className="agent-status-list">
              {[
                { key: "scorer", icon: "📊", label: "Scoring Agent" },
                { key: "health", icon: "🏥", label: "Health Agent" },
                { key: "ai_mapping", icon: "🤖", label: "AI Mapping Agent" },
                { key: "pitch", icon: "💼", label: "Pitch Agent" },
                { key: "roadmap", icon: "🗺️", label: "Roadmap Agent" },
              ].map(a => {
                const status = agentStatuses[a.key] || "pending";
                return (
                  <div key={a.key} className={`agent-status-item ${status}`}>
                    <div className="agent-status-icon">{a.icon}</div>
                    <div className="agent-status-label">{a.label}</div>
                    <div className="agent-check">
                      {status === "done" ? "✅" : status === "active" ? "⏳" : "○"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── RESULT ── */}
        {screen === "result" && result && (() => {
          const sc = result.scorer || {};
          const scores = sc.scores || {};
          const health = result.health || {};
          const mapping = result.ai_mapping || {};
          const pitch = result.pitch || {};
          const roadmap = result.roadmap || {};
          const domainAnalysis = health.domain_analysis || {};
          const agents = mapping.recommended_agents || [];
          const phases = [roadmap.phase_1, roadmap.phase_2, roadmap.phase_3].filter(Boolean);
          const phaseColors = ["#10b981", "#f59e0b", "#3b82f6"];

          return (
            <div className="result-screen">
              <div className="result-header">
                <div className="result-header-top">
                  <button className="result-back" onClick={() => setScreen("onboard")}>
                    ← Audit Baru
                  </button>
                  <div style={{ fontSize: 11, color: "var(--text3)" }}>
                    {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                  </div>
                </div>
                <div className="result-biz">{bizName}</div>
                <div style={{ fontSize: 13, color: "var(--text2)" }}>{bizType} · {omzet}</div>
              </div>

              {/* Overall Score */}
              <div className="overall-score-card">
                <ScoreRing score={sc.overall || 0} />
                <div className="score-info">
                  <div className="score-status">{sc.health_status || "—"}</div>
                  <div className="score-exec">{health.executive_summary || "Analisis sedang diproses..."}</div>
                </div>
              </div>

              {/* Radar */}
              <div className="section-title">Radar Domain</div>
              <div style={{ display: "flex", justifyContent: "center", padding: "0 20px" }}>
                <RadarChart scores={scores} />
              </div>

              {/* Strengths & Risks */}
              <div className="section-title">Kekuatan & Risiko Utama</div>
              <div className="sr-grid">
                <div className="sr-card">
                  <div className="sr-card-title" style={{ color: "var(--emerald)" }}>
                    ✅ Kekuatan
                  </div>
                  {(sc.key_strengths || []).map((s, i) => (
                    <div key={i} className="sr-item">
                      <span style={{ color: "var(--emerald)", flexShrink: 0 }}>•</span>
                      {s}
                    </div>
                  ))}
                </div>
                <div className="sr-card">
                  <div className="sr-card-title" style={{ color: "var(--danger)" }}>
                    ⚠️ Risiko
                  </div>
                  {(sc.key_risks || []).map((r, i) => (
                    <div key={i} className="sr-item">
                      <span style={{ color: "var(--danger)", flexShrink: 0 }}>•</span>
                      {r}
                    </div>
                  ))}
                </div>
              </div>

              {/* Domain Cards */}
              <div className="section-title">Analisis Per Domain</div>
              <div className="domain-cards">
                {DOMAINS.map((d, i) => {
                  const score = scores[d] || 0;
                  const da = domainAnalysis[d] || {};
                  return (
                    <div key={d} className="domain-card">
                      <div className="dc-header">
                        <div className="dc-title">
                          <div className="dc-icon" style={{ background: DOMAIN_COLORS[i] + "22" }}>
                            {DOMAIN_ICONS[i]}
                          </div>
                          {d}
                        </div>
                        <div className="dc-score" style={{ color: DOMAIN_COLORS[i] }}>{score}</div>
                      </div>
                      <div className="dc-bar-bg">
                        <div className="dc-bar-fill" style={{ width: `${score}%`, background: DOMAIN_COLORS[i] }} />
                      </div>
                      {da.insight && <div className="dc-insight">{da.insight}</div>}
                      {da.quick_win && (
                        <div className="dc-quickwin">
                          <span>⚡</span>
                          <span><strong>Quick win:</strong> {da.quick_win}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* AI Agent Recommendations */}
              <div className="section-title">Rekomendasi AI Agent</div>
              {mapping.recommended_starting_point && (
                <div style={{ padding: "0 20px 12px", fontSize: 13, color: "var(--amber)", fontWeight: 600 }}>
                  🎯 {mapping.recommended_starting_point}
                </div>
              )}
              <div className="agent-cards">
                {agents.map((a, i) => (
                  <div key={i} className="agent-card">
                    <div className="ac-header">
                      <div className="ac-left">
                        <div className="ac-icon">{a.icon}</div>
                        <div>
                          <div className="ac-name">{a.name}</div>
                          <div className="ac-domain">{a.domain}</div>
                        </div>
                      </div>
                      <div className={`priority-badge priority-${a.priority?.split(" ")[0]}`}>
                        {a.priority}
                      </div>
                    </div>
                    <div className="ac-problem">{a.problem_solved}</div>
                    <div className="ac-tools">
                      {(a.tools || []).map((t, j) => (
                        <div key={j} className="ac-tool-tag">{t}</div>
                      ))}
                    </div>
                    <div className="ac-roi">📈 {a.estimated_roi}</div>
                  </div>
                ))}
              </div>

              {/* Pitch */}
              <div className="section-title">Narasi Pitch Investor</div>
              <div className="pitch-card">
                {pitch.pitch_headline && (
                  <div className="pitch-headline">"{pitch.pitch_headline}"</div>
                )}
                {pitch.business_snapshot && (
                  <div className="pitch-snapshot">{pitch.business_snapshot}</div>
                )}
                {(pitch.traction_highlights || []).length > 0 && (
                  <div className="pitch-traction">
                    {pitch.traction_highlights.map((t, i) => (
                      <div key={i} className="pitch-traction-item">
                        <span className="pitch-traction-icon">✦</span>
                        {t}
                      </div>
                    ))}
                  </div>
                )}
                {pitch.investment_ask && (
                  <div className="pitch-ask">💡 {pitch.investment_ask}</div>
                )}
              </div>

              {/* Roadmap */}
              <div className="section-title">Roadmap Digitalisasi</div>
              <div className="roadmap">
                {phases.map((p, i) => (
                  <div key={i} className="roadmap-phase">
                    <div className="roadmap-line">
                      <div className="roadmap-circle" style={{ background: phaseColors[i] + "22", color: phaseColors[i], border: `2px solid ${phaseColors[i]}` }}>
                        {i + 1}
                      </div>
                      {i < phases.length - 1 && <div className="roadmap-stem" />}
                    </div>
                    <div className="roadmap-content">
                      <div className="rp-label" style={{ color: phaseColors[i] }}>{p.label}</div>
                      <div className="rp-theme">{p.theme}</div>
                      <div className="rp-actions">
                        {(p.actions || []).map((a, j) => (
                          <div key={j} className="rp-action">
                            <span style={{ color: phaseColors[i], flexShrink: 0 }}>→</span>
                            {a}
                          </div>
                        ))}
                      </div>
                      <div className="rp-milestone">🎯 {p.milestone}</div>
                      {p.investment_estimate && (
                        <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 8 }}>
                          💸 {p.investment_estimate}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Export */}
              <div className="export-wrap">
                <button className="btn-export" onClick={exportPDF}>
                  📄 Export Laporan PDF
                </button>
              </div>
            </div>
          );
        })()}

      </div>
    </>
  );
}
