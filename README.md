{
  "project_name": "A Little Christmas World (Thế Giới Giáng Sinh Nhỏ Của Chúng Mình)",
  "app_type": "3d_experience",
  "theme": "dark",
  "locale": "vi-VN",
  "archetype": "ARCHETYPE 1: ORGANIC & EARTHY & COZY FESTIVE (Warm Fireplace Pine & Deep Night Sky)",
  "typography": {
    "font_heading": "'Playfair Display Variable', serif",
    "font_body": "'Plus Jakarta Sans Variable', sans-serif",
    "font_mono": "'JetBrains Mono Variable', monospace",
    "scale_px": {
      "display": 56,
      "h1": 44,
      "h2": 32,
      "h3": 24,
      "body": 16,
      "caption": 14
    },
    "pairing_rationale": "Playfair Display gives a storybook Christmas fairy-tale warmth for titles, while Plus Jakarta Sans delivers crisp, rounded, highly legible Vietnamese diacritic support for in-game HUDs, chat messages, and mobile controls."
  },
  "colors": {
    "surfaces": [
      {
        "name": "page",
        "kind": "solid",
        "bg": "#0B1522",
        "on_bg": "#F5F8FC",
        "on_bg_muted": "#A2B4CB",
        "roles": {
          "link": "#64D2FF",
          "error": "#FF6B6B",
          "success": "#4CD964",
          "warning": "#FFD166"
        }
      },
      {
        "name": "panel",
        "kind": "solid",
        "bg": "#132338",
        "on_bg": "#FFFFFF",
        "on_bg_muted": "#BACCDD",
        "roles": {
          "link": "#64D2FF",
          "error": "#FF7B7B",
          "success": "#5AE375",
          "warning": "#FFE17D"
        }
      },
      {
        "name": "panel_gold_card",
        "kind": "solid",
        "bg": "#1C2F48",
        "on_bg": "#FFF9E6",
        "on_bg_muted": "#C2D3E8",
        "roles": {
          "link": "#FFD166",
          "error": "#FF6B6B",
          "success": "#4CD964",
          "warning": "#FFD166"
        }
      },
      {
        "name": "hud_glass",
        "kind": "glass",
        "contrast_against": "#08111D",
        "guarantee": "backdrop-blur-xl bg-slate-950/80 border border-amber-400/20 shadow-lg text-white",
        "on_bg": "#FFFFFF",
        "on_bg_muted": "#BFD3E6",
        "roles": {
          "link": "#FFD166",
          "error": "#FF6B6B",
          "success": "#4CD964",
          "warning": "#FFD166"
        }
      },
      {
        "name": "hero",
        "kind": "image",
        "contrast_against": "#09121E",
        "guarantee": "scrim: linear-gradient(to bottom, rgba(11,21,34,0.75), rgba(11,21,34,0.92))",
        "on_bg": "#FFFFFF",
        "on_bg_muted": "#BACCDD",
        "roles": {
          "link": "#FFD166",
          "error": "#FF6B6B",
          "success": "#4CD964",
          "warning": "#FFD166"
        }
      },
      {
        "name": "inverse",
        "kind": "solid",
        "bg": "#F5F8FC",
        "on_bg": "#0B1522",
        "on_bg_muted": "#3A4D66",
        "roles": {
          "link": "#C81E1E",
          "error": "#C81E1E",
          "success": "#1E7E34",
          "warning": "#B8860B"
        }
      }
    ],
    "accent": "#C81E1E",
    "on_accent": "#FFFFFF",
    "festive_gold": "#FFD166",
    "pine_green": "#1E4B38",
    "cozy_amber": "#FF9F1C",
    "snow_white": "#F8FAFC"
  },
  "entry_surfaces": {
    "/": "split hero — warm storybook introduction + character creator panel on left with quick guest entry, live 3D preview & room select cards (0605 Phong's Sanctuary & 10A7 Class Commons) on right",
    "/room/0605": "full-viewport 3D cozy winter village canvas with floating HUD (mini-map, player list, chat sheet, decoration tray, weather toggle, Vietnamese touch controls)",
    "/room/10A7": "full-viewport 3D class village canvas with active classmate badges, shared Christmas tree light-up event, and interactive house doors"
  },
  "instructions_to_main_agent": [
    "1. LINGUISTIC & LOCALE FIDELITY: Every single string, tooltip, error message, button label, dialog, and chat command MUST be in natural, friendly Vietnamese (Tiếng Việt) suitable for Vietnamese classmates (e.g. 'Tham gia Làng Tuyết', 'Phòng 0605 - Không Gian Riêng Của Phong', 'Lớp 10A7 - Làng Chung', 'Trang trí nhà', 'Ghé thăm nhà', 'Đèn Giáng Sinh', 'Cây Thông Noel', 'Trò chuyện', 'Gửi lời chúc').",
    "2. NO FAKE BUTTONS ('Không tạo nút giả'): Every clickable element must execute genuine logic. The furniture decoration system must let users place, rotate, delete, and save items (Stored in MongoDB and LocalStorage). The room approval modal for Room 0605 must genuinely let Phong (or owner PIN mode) approve/reject pending guests. The chat bad-word filter, message deletion by room owner, and player blocking must be active with real-time UI updates.",
    "3. THREE.JS 3D ENGINE & LOW-END OPTIMIZATION: Install `three` and `@types/three` (`yarn add three @types/three`). Build a lightweight procedural Low-Poly winter village with an elliptical central plaza, illuminated central Christmas tree with sparkling particle fairy lights, cozy houses around the perimeter, falling snow particles, and responsive third-person camera controls. Provide automatic graphics quality scale: 'Tự động' (Auto), 'Tiết kiệm / Máy yếu' (Dell XPS 13 9350 / Low-end Mobile: no shadows, simplified mesh, 400 snow particles), 'Vừa' (Medium), 'Rực rỡ' (High: dynamic point lights, soft shadows, 1200 snow particles, bloom).",
    "4. DESKTOP & MOBILE DUAL CONTROLS: Implement WASD + Space (Jump) + Shift (Sprint) + E (Interact) + Pointer Lock mouse camera rotation for desktop. For mobile, render a translucent virtual analog joystick on bottom-left, camera swipe zone on right half, and dedicated floating touch action buttons (Nhảy, Chạy, Tương tác E) that do not clutter the viewport.",
    "5. HOUSE & INTERIOR DECORATION SYSTEM: Players own their designated house in the village. Clicking or pressing E near their house opens the interior or decoration mode. 100% Free Catalog: Cây thông Noel, Lò sưởi ấm cúng, Ghế bành bọc nhung, Bàn tiệc gà tây, Hộp quà sắc màu, Dây đèn lấp lánh, Người tuyết bông, Bánh gừng trang trí, Thảm len Bắc Âu. Saved layouts persist across visits.",
    "6. MULTIPLAYER PRESENCE & CHAT: Sync player positions and chat via FastAPI WebSocket / polling fallback. Include real-time player list with active status, nickname badge over 3D avatars, safety filter for Vietnamese profanity, blocking system, and owner message deletion tool.",
    "7. ZERO PAYMENTS & ZERO ADS: Strictly no tokens, no subscriptions, no locked items. The app should feel like a pure, heartwarming holiday gift to friends and classmates."
  ],
  "visual_enhancers": {
    "snow_particles": "Procedural GPU point particles with gentle wind drift and ground accumulation shimmer",
    "warm_lighting": "Point lights placed at house windows, streetlamps, and Christmas trees with warm golden amber tint (#FFAA33)",
    "soundscape": "Web Audio API procedural sound synthesizer or gentle ambient holiday chimes and cozy fireplace crackle with easy mute toggle in the top bar",
    "glassmorphism": "HUD cards use `backdrop-blur-xl bg-slate-900/80 border border-amber-400/20` with rounded-2xl corners"
  },
  "grids_and_layouts": {
    "landing": "Asymmetric 2-column hero: Left col (w-full lg:w-5/12) character customizer & guest launcher; Right col (w-full lg:w-7/12) interactive 3D preview & room cards (0605 Private Sanctuary + 10A7 Class Commons)",
    "game_hud": "Non-obstructive perimeter overlay: Top-bar (Room code, player count, audio mute, graphics quality selector, settings), Bottom-left (Virtual joystick on mobile / WASD guide on desktop), Bottom-center (Interaction prompt 'Nhấn E để vào nhà'), Bottom-right (Touch action buttons on mobile, chat expander button, inventory/decoration tray toggle)",
    "decoration_drawer": "Bottom slide-up drawer with categorized tabs (Nội thất, Giáng sinh, Ánh sáng, Quà tặng) with draggable/clickable item cards"
  },
  "motion": {
    "transitions": "transition-transform duration-200 ease-out, transition-opacity duration-200 ease-out",
    "avatar_movement": "Smooth lerp interpolation for remote players; procedural bobbing run animation for local avatar",
    "dialog_animation": "Subtle scale up (from 0.95 to 1.0) with gentle fade in using Framer Motion",
    "reduced_motion": "Respect `prefers-reduced-motion` by reducing particle count and disabling camera shakes"
  },
  "accessibility": {
    "data_testids": "Every button, input, tab, dialog, joystick zone, and player card MUST have role-based `data-testid` (e.g. `data-testid=\"btn-enter-room-10A7\"`, `data-testid=\"input-guest-nickname\"`, `data-testid=\"chat-input-field\"`)",
    "contrast_guarantee": "All text over HUD glass overlays has at least 4.5:1 contrast against dark scrim backgrounds (#08111D)",
    "touch_targets": "All mobile buttons have at least 48x48px tap targets with generous margin"
  },
  "media_assets": {
    "image_urls": [
      {
        "category": "hero_and_backgrounds",
        "description": "Snowy village with glowing streetlamps and decorated Christmas tree",
        "url": "https://images.unsplash.com/photo-1768209911442-770f3df80dc2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxODd8MHwxfHNlYXJjaHwxfHxjaHJpc3RtYXMlMjB2aWxsYWdlJTIwc25vd3xlbnwwfHx8fDE3OTcwNTMyMjh8MA&ixlib=rb-4.1.0&q=85"
      },
      {
        "category": "room_previews_0605",
        "description": "Miniature cozy winter village illuminated houses and bridge",
        "url": "https://images.unsplash.com/photo-1763463607950-a303d0a41a6e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxODd8MHwxfHNlYXJjaHw0fHxjaHJpc3RtYXMlMjB2aWxsYWdlJTIwc25vd3xlbnwwfHx8fDE3OTcwNTMyMjh8MA&ixlib=rb-4.1.0&q=85"
      },
      {
        "category": "interior_and_fireplace",
        "description": "Cozy warm brick fireplace with glowing fire for house interior preview",
        "url": "https://images.unsplash.com/photo-1543393470-b2c833b98dce?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTJ8MHwxfHNlYXJjaHwxfHx3aW50ZXIlMjBjb3p5JTIwZmlyZXBsYWNlfGVufDB8fHx8MTc5NzA1MzIyOHww&ixlib=rb-4.1.0&q=85"
      },
      {
        "category": "festive_decorations",
        "description": "Christmas tree with warm twinkling string fairy lights",
        "url": "https://images.unsplash.com/photo-1543258103-a62bdc069871?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzV8MHwxfHNlYXJjaHwxfHxjaHJpc3RtYXMlMjB0cmVlJTIwbGlnaHRzfGVufDB8fHx8MTc5NzA1MzIyOHww&ixlib=rb-4.1.0&q=85"
      }
    ]
  },
  "component_structure": {
    "pages": [
      "/app/frontend/src/pages/Lobby.tsx",
      "/app/frontend/src/pages/GameWorld.tsx",
      "/app/frontend/src/pages/HouseInterior.tsx"
    ],
    "game_components": [
      "/app/frontend/src/components/game/VillageCanvas.tsx",
      "/app/frontend/src/components/game/CharacterAvatar.tsx",
      "/app/frontend/src/components/game/SnowParticleSystem.tsx",
      "/app/frontend/src/components/game/MobileTouchControls.tsx",
      "/app/frontend/src/components/game/GameHUD.tsx",
      "/app/frontend/src/components/game/ChatBox.tsx",
      "/app/frontend/src/components/game/PlayerListModal.tsx",
      "/app/frontend/src/components/game/DecorationTray.tsx",
      "/app/frontend/src/components/game/RoomAccessModal.tsx"
    ],
    "css_entry": "/app/frontend/src/index.css"
  }
}