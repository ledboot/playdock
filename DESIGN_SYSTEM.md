# PlayDock 3.0 Design System — Tactical Industrial Deck

## 1. Visual Direction & Philosophy
Inspired by precision handheld gaming hardware (**Steam Deck OLED**, **Teenage Engineering OP-1 Field**, **Analogue Pocket**), PlayDock 3.0 eliminates generic AI-purple gradients in favor of **Anodized Gunmetal Carbon**, **Arcade Signal Orange**, and **Glacier Teal**.

- **Zero Purple / Violet**: No `#6842FF`, `#7C3AED`, or indigo washes anywhere in the interface.
- **Hardware Materiality**: Machined dark carbon chassis (`#101317`), brushed titanium rails (`#15191F`), crisp 1px hairline bevels (`#27303D`), tactile physical trigger buttons (`#FF6B1A` Signal Orange), and Glacier Teal (`#14C8B0`) status LEDs.
- **Ultrawide Full-Bleed Canvas**: Fluid widescreen grid scaling up to 7–8 columns on 2K/4K displays (`2xl` / `min-[1800px]` / `min-[2200px]`), letting high-saturation `16:9` game key art fill the viewport edge-to-edge.
- **Chamfered Geometric Iconography**: Unified 2px stroke + 45° chamfered corner geometry derived directly from the Nano Banana 2 PlayDock cartridge-dock emblem, paired with a secondary two-tone Signal Orange / Glacier Teal accent detail.

## 2. Semantic Color Tokens

| Token | Dark Mode (Default — Tactical Carbon) | Light Mode (Field Aluminum) | Role |
| --- | --- | --- | --- |
| `--background` | `#101317` | `#EEF1F5` | Main widescreen deck canvas |
| `--sidebar` | `#15191F` | `#E4E9F0` | Dock rail & top command deck |
| `--card` | `#191E26` | `#FFFFFF` | Cartridge / module surface |
| `--secondary` | `#222933` | `#DCE3EC` | Tactile keycap / active slot |
| `--border` | `#28313E` | `#CBD4E1` | Machined seam & hairline bevel |
| `--primary` | `#FF6B1A` | `#E05200` | Primary physical trigger CTA (Signal Orange) |
| `--primary-foreground` | `#FFFFFF` | `#FFFFFF` | Crisp high-contrast label on trigger |
| `--signal` | `#14C8B0` | `#0D9488` | Glacier Teal LED / Touch-ready / Live indicator |
| `--amber` | `#FFB020` | `#D97706` | Rank trophy & star rating accent |
| `--foreground` | `#F2F5F8` | `#11161D` | Primary Titanium typography |
| `--muted-foreground` | `#94A0B2` | `#526071` | Secondary steel label |

## 3. Motion Choreography (GSAP 3 + `@gsap/react`)
- **Reduced Motion First**: All GSAP timelines run inside `gsap.matchMedia()` checking `(prefers-reduced-motion: no-preference)`.
- **Hero & Swimlane Entrance**: Crisp hardware power-on stagger (`power3.out`, `y: 14 -> 0`, `opacity: 0 -> 1`, `stagger: 0.035`).
- **Tactile Cartridge Hover & Magnetic CTA**: 60fps `gsap.quickTo` 3D micro-tilt + glare sweep on hero/featured cards and subtle magnetic pull on the primary Play trigger.
- **Command Deck & Sidebar Transitions**: Smooth spring-like slot indicator glide when switching active categories or discovery modes.
