const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ICONS_DIR = path.join(__dirname, "..", "..", "..", "uploads", "icons");

const wrapSvg = ({ bgStart, bgEnd, badgeFill, body }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgStart}" />
      <stop offset="100%" stop-color="${bgEnd}" />
    </linearGradient>
  </defs>
  <rect width="256" height="256" fill="url(#bg)" />
  <circle cx="128" cy="128" r="92" fill="${badgeFill}" />
  ${body}
</svg>
`;

const WORKOUT_ICONS = {
  "running.png": wrapSvg({
    bgStart: "#E8FAF0",
    bgEnd: "#D1F5E2",
    badgeFill: "#FFFFFF",
    body: `
      <circle cx="152" cy="72" r="15" fill="#1E9E5A" />
      <path d="M98 110 L132 98 L150 116 L176 112" fill="none" stroke="#1E9E5A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M134 102 L120 140 L146 158 L138 192" fill="none" stroke="#27AE60" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M120 140 L94 166 L76 162" fill="none" stroke="#1E9E5A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="68" y1="126" x2="90" y2="126" stroke="#82E0AA" stroke-width="9" stroke-linecap="round" />
      <line x1="60" y1="144" x2="82" y2="144" stroke="#82E0AA" stroke-width="9" stroke-linecap="round" />
    `,
  }),

  "cycling.png": wrapSvg({
    bgStart: "#E6F4FE",
    bgEnd: "#CFEAFD",
    badgeFill: "#FFFFFF",
    body: `
      <circle cx="84" cy="156" r="28" fill="none" stroke="#1D7AFC" stroke-width="11" />
      <circle cx="172" cy="156" r="28" fill="none" stroke="#1D7AFC" stroke-width="11" />
      <circle cx="84" cy="156" r="6" fill="#1D7AFC" />
      <circle cx="172" cy="156" r="6" fill="#1D7AFC" />
      <path d="M84 156 L116 112 L156 112 L172 156 M116 112 L128 156 L84 156 M156 112 L144 92 L162 92" fill="none" stroke="#0C56C9" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="104" y1="98" x2="124" y2="98" stroke="#0C56C9" stroke-width="11" stroke-linecap="round" />
    `,
  }),

  "walking.png": wrapSvg({
    bgStart: "#E6FBF5",
    bgEnd: "#CCF4EA",
    badgeFill: "#FFFFFF",
    body: `
      <ellipse cx="102" cy="108" rx="16" ry="26" transform="rotate(-10 102 108)" fill="#0D9488" />
      <ellipse cx="107" cy="146" rx="12" ry="13" transform="rotate(-8 107 146)" fill="#14B8A6" />
      <ellipse cx="152" cy="128" rx="16" ry="26" transform="rotate(8 152 128)" fill="#0F766E" />
      <ellipse cx="148" cy="166" rx="12" ry="13" transform="rotate(6 148 166)" fill="#0D9488" />
      <circle cx="94" cy="74" r="5" fill="#14B8A6" />
      <circle cx="158" cy="94" r="5" fill="#0F766E" />
    `,
  }),

  "gym.png": wrapSvg({
    bgStart: "#FFF3E0",
    bgEnd: "#FFE2B8",
    badgeFill: "#FFFFFF",
    body: `
      <line x1="76" y1="128" x2="180" y2="128" stroke="#B45309" stroke-width="12" stroke-linecap="round" />
      <rect x="76" y="96" width="18" height="64" rx="8" fill="#EA580C" />
      <rect x="162" y="96" width="18" height="64" rx="8" fill="#EA580C" />
      <rect x="58" y="106" width="14" height="44" rx="6" fill="#F59E0B" />
      <rect x="184" y="106" width="14" height="44" rx="6" fill="#F59E0B" />
    `,
  }),

  "yoga.png": wrapSvg({
    bgStart: "#F3E8FF",
    bgEnd: "#E6D0FF",
    badgeFill: "#FFFFFF",
    body: `
      <circle cx="128" cy="76" r="15" fill="#7C3AED" />
      <path d="M128 96 L128 142" stroke="#7C3AED" stroke-width="15" stroke-linecap="round" />
      <path d="M90 120 Q108 104 128 108 Q148 104 166 120" fill="none" stroke="#8B5CF6" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M74 162 Q100 138 128 152 Q156 138 182 162 Q156 176 128 168 Q100 176 74 162 Z" fill="#6D28D9" />
      <circle cx="88" cy="126" r="6" fill="#A78BFA" />
      <circle cx="168" cy="126" r="6" fill="#A78BFA" />
    `,
  }),

  "treadmill.png": wrapSvg({
    bgStart: "#FFECEB",
    bgEnd: "#FFD6D3",
    badgeFill: "#FFFFFF",
    body: `
      <path d="M68 164 L182 138" stroke="#E11D48" stroke-width="16" stroke-linecap="round" />
      <path d="M76 178 L188 152" stroke="#FDA4AF" stroke-width="8" stroke-linecap="round" />
      <path d="M164 140 L176 88 L148 82" fill="none" stroke="#9F1239" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="134" y="72" width="24" height="14" rx="5" fill="#E11D48" />
      <line x1="92" y1="168" x2="86" y2="184" stroke="#9F1239" stroke-width="10" stroke-linecap="round" />
      <line x1="168" y1="150" x2="174" y2="176" stroke="#9F1239" stroke-width="10" stroke-linecap="round" />
    `,
  }),

  "swimming.png": wrapSvg({
    bgStart: "#E0F7FA",
    bgEnd: "#BCEEF5",
    badgeFill: "#FFFFFF",
    body: `
      <circle cx="156" cy="92" r="14" fill="#0284C7" />
      <path d="M78 126 L122 104 L148 122" fill="none" stroke="#0369A1" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M64 152 Q86 136 108 152 T152 152 T194 152" fill="none" stroke="#0EA5E9" stroke-width="12" stroke-linecap="round" />
      <path d="M64 176 Q86 160 108 176 T152 176 T194 176" fill="none" stroke="#38BDF8" stroke-width="10" stroke-linecap="round" />
    `,
  }),

  "hiking.png": wrapSvg({
    bgStart: "#ECFDF5",
    bgEnd: "#D1FAE5",
    badgeFill: "#FFFFFF",
    body: `
      <circle cx="164" cy="84" r="14" fill="#F59E0B" />
      <polygon points="62,172 114,90 154,172" fill="#059669" />
      <polygon points="118,172 154,112 194,172" fill="#10B981" />
      <polyline points="98,116 114,90 128,116 119,112 112,118 106,111" fill="#ECFDF5" />
    `,
  }),

  "jump_rope.png": wrapSvg({
    bgStart: "#FDF2F8",
    bgEnd: "#FCE7F3",
    badgeFill: "#FFFFFF",
    body: `
      <path d="M84 98 C84 190 172 190 172 98" fill="none" stroke="#EC4899" stroke-width="11" stroke-linecap="round" />
      <rect x="74" y="70" width="20" height="36" rx="9" fill="#BE185D" />
      <rect x="162" y="70" width="20" height="36" rx="9" fill="#BE185D" />
      <circle cx="128" cy="166" r="6" fill="#F472B6" />
    `,
  }),

  "strength_training.png": wrapSvg({
    bgStart: "#EEF2FF",
    bgEnd: "#E0E7FF",
    badgeFill: "#FFFFFF",
    body: `
      <path d="M100 104 V88 A28 28 0 0 1 156 88 V104" fill="none" stroke="#3730A3" stroke-width="14" stroke-linecap="round" />
      <circle cx="128" cy="144" r="44" fill="#4F46E5" />
      <circle cx="128" cy="144" r="20" fill="#818CF8" opacity="0.45" />
    `,
  }),

  "hiit.png": wrapSvg({
    bgStart: "#FFF7ED",
    bgEnd: "#FFEDD5",
    badgeFill: "#FFFFFF",
    body: `
      <polygon points="140,62 84,136 124,136 114,194 172,116 132,116" fill="#EA580C" stroke="#C2410C" stroke-width="6" stroke-linejoin="round" />
    `,
  }),

  "rowing.png": wrapSvg({
    bgStart: "#ECFEFF",
    bgEnd: "#CFFAFE",
    badgeFill: "#FFFFFF",
    body: `
      <line x1="78" y1="84" x2="178" y2="164" stroke="#0E7490" stroke-width="11" stroke-linecap="round" />
      <line x1="178" y1="84" x2="78" y2="164" stroke="#0891B2" stroke-width="11" stroke-linecap="round" />
      <ellipse cx="176" cy="162" rx="16" ry="9" transform="rotate(38 176 162)" fill="#06B6D4" />
      <ellipse cx="80" cy="162" rx="16" ry="9" transform="rotate(-38 80 162)" fill="#06B6D4" />
      <path d="M68 180 Q98 168 128 180 T188 180" fill="none" stroke="#22D3EE" stroke-width="10" stroke-linecap="round" />
    `,
  }),

  "elliptical.png": wrapSvg({
    bgStart: "#F5F3FF",
    bgEnd: "#EDE9FE",
    badgeFill: "#FFFFFF",
    body: `
      <ellipse cx="118" cy="156" rx="46" ry="20" fill="none" stroke="#7C3AED" stroke-width="11" />
      <circle cx="152" cy="152" r="22" fill="#8B5CF6" />
      <circle cx="152" cy="152" r="8" fill="#FFFFFF" />
      <path d="M160 132 L176 76 L154 72" fill="none" stroke="#5B21B6" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="94" y1="156" x2="112" y2="90" stroke="#A78BFA" stroke-width="11" stroke-linecap="round" />
    `,
  }),

  "stair_climbing.png": wrapSvg({
    bgStart: "#F0FDF4",
    bgEnd: "#DCFCE7",
    badgeFill: "#FFFFFF",
    body: `
      <polyline points="68,174 100,174 100,148 130,148 130,122 160,122 160,96 190,96" fill="none" stroke="#16A34A" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M84 126 L136 74" fill="none" stroke="#22C55E" stroke-width="11" stroke-linecap="round" />
      <polyline points="112,74 136,74 136,98" fill="none" stroke="#22C55E" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
    `,
  }),

  "custom_workout.png": wrapSvg({
    bgStart: "#F0F9FF",
    bgEnd: "#E0F2FE",
    badgeFill: "#FFFFFF",
    body: `
      <circle cx="128" cy="136" r="46" fill="none" stroke="#10B981" stroke-width="12" />
      <line x1="112" y1="74" x2="144" y2="74" stroke="#059669" stroke-width="12" stroke-linecap="round" />
      <line x1="128" y1="74" x2="128" y2="90" stroke="#059669" stroke-width="12" stroke-linecap="round" />
      <line x1="128" y1="136" x2="128" y2="110" stroke="#059669" stroke-width="11" stroke-linecap="round" />
      <line x1="128" y1="136" x2="148" y2="146" stroke="#10B981" stroke-width="11" stroke-linecap="round" />
    `,
  }),
};

/**
 * Generates any missing workout PNG icons into uploads/icons/ using sharp.
 * Safe to call at server startup or standalone during build/deployment.
 */
async function ensureWorkoutIcons({ overwrite = false } = {}) {
  fs.mkdirSync(ICONS_DIR, { recursive: true });

  const entries = Object.entries(WORKOUT_ICONS);
  let generatedCount = 0;

  for (const [filename, svgMarkup] of entries) {
    const filePath = path.join(ICONS_DIR, filename);
    if (!overwrite && fs.existsSync(filePath)) {
      continue;
    }

    await sharp(Buffer.from(svgMarkup.trim()))
      .png({ compressionLevel: 9 })
      .toFile(filePath);
    generatedCount += 1;
  }

  if (generatedCount > 0) {
    console.log(`Generated ${generatedCount} workout icon(s) in ${ICONS_DIR}`);
  }
  return { iconsDir: ICONS_DIR, total: entries.length, generatedCount };
}

module.exports = {
  ICONS_DIR,
  WORKOUT_ICON_FILENAMES: Object.keys(WORKOUT_ICONS),
  ensureWorkoutIcons,
};
