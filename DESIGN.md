---
name: High-Performance Data Scout
colors:
  surface: '#111413'
  surface-dim: '#111413'
  surface-bright: '#373a38'
  surface-container-lowest: '#0c0f0e'
  surface-container-low: '#191c1b'
  surface-container: '#1d201f'
  surface-container-high: '#282b29'
  surface-container-highest: '#323534'
  on-surface: '#e1e3e1'
  on-surface-variant: '#b9cbb9'
  inverse-surface: '#e1e3e1'
  inverse-on-surface: '#2e3130'
  outline: '#849585'
  outline-variant: '#3b4b3d'
  surface-tint: '#00e479'
  primary: '#f1ffef'
  on-primary: '#003919'
  primary-container: '#00ff88'
  on-primary-container: '#007139'
  inverse-primary: '#006d37'
  secondary: '#c3c7c6'
  on-secondary: '#2c3130'
  secondary-container: '#454a49'
  on-secondary-container: '#b5b9b7'
  tertiary: '#fffaf9'
  on-tertiary: '#68000b'
  tertiary-container: '#ffd5d1'
  on-tertiary-container: '#c01c27'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#60ff99'
  primary-fixed-dim: '#00e479'
  on-primary-fixed: '#00210c'
  on-primary-fixed-variant: '#005228'
  secondary-fixed: '#dfe3e1'
  secondary-fixed-dim: '#c3c7c6'
  on-secondary-fixed: '#181d1c'
  on-secondary-fixed-variant: '#434847'
  tertiary-fixed: '#ffdad7'
  tertiary-fixed-dim: '#ffb3ae'
  on-tertiary-fixed: '#410004'
  on-tertiary-fixed-variant: '#930014'
  background: '#111413'
  on-background: '#e1e3e1'
  surface-variant: '#323534'
typography:
  h1:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  h2:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  body-md:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  table-cell:
    fontFamily: Space Grotesk
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1'
  label-caps:
    fontFamily: Space Grotesk
    fontSize: 11px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.05em
  rating-digit:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  sidebar_width: 72px
  container_padding: 32px
  gutter: 16px
  row_height: 48px
  element_gap: 8px
---

## Brand & Style

The brand identity of this design system is built for elite sports professionals, data analysts, and scouts who demand precision and high-performance throughput. The personality is clinical, authoritative, and forward-leaning, evoking the atmosphere of a digital war room or a high-tech tactical center.

The design style is **Minimalist-Athletic**. It focuses on maximizing data density without sacrificing readability. By utilizing a deep charcoal canvas, the system creates a high-contrast environment where the neon green accents act as critical "pings" of information, highlighting top-tier performance metrics and active tactical states. The transition to geometric typography adds a sophisticated, tech-forward edge to the utilitarian aesthetic.

## Colors

The color palette is engineered for a low-eye-strain dark environment. The primary background (#0B0E0D) provides a near-black base, while nested surfaces use a slightly lighter charcoal (#141817) to create subtle depth. 

- **Primary Neon Green (#00FF88):** Reserved for the highest priority information, active selection states, and "good" performance ratings (7.0+).
- **Secondary Surface (#1A1F1E):** Used for input fields and non-active button states.
- **Data Visualization:** Use a semantic spectrum. High performance/Positive trend = #00FF88. Neutral/Average = #8E9593. Low performance/Negative trend = #FF4D4D. 
- **Borders:** Subtle greys (#242928) define the grid without creating visual noise.

## Typography

The typography system relies exclusively on **Space Grotesk** to maintain a modern, technical, and slightly futuristic feel. The hierarchy is designed for "glanceability"—the ability to scan large tables and find specific outliers quickly.

- **Headlines:** Use the geometric terminals of Space Grotesk with tighter letter spacing and semi-bold weights for a compact, professional look.
- **Tabular Data:** Use the `table-cell` style with medium weights to ensure numbers remain legible even at smaller scales.
- **Labels:** Use uppercase for table headers and metadata categories to distinguish them from dynamic data.
- **Hierarchy:** Contrast is achieved primarily through weight and color (white vs. secondary grey) rather than massive size differences.

## Layout & Spacing

This design system uses a **Fluid Dashboard Grid** with a fixed vertical navigation sidebar. 

- **Sidebar:** A narrow 72px sidebar maximizes horizontal space for data-heavy tables.
- **Data Density:** Table rows are kept to a strict 48px height to allow for high volume scanning.
- **Grouping:** Use a 16px gutter between major dashboard cards and an 8px gap for internal element spacing (e.g., icons next to text).
- **Margins:** Large 32px outer margins give the dense content room to breathe, preventing the interface from feeling cluttered.

## Elevation & Depth

Hierarchy is established through **Tonal Layering** and **Low-Contrast Outlines** rather than traditional shadows.

- **Level 0 (Background):** #0B0E0D.
- **Level 1 (Cards/Containers):** Subtle #242928 borders define the edges of content blocks.
- **Level 2 (Inputs/Hover states):** Elements slightly lighten to #1A1F1E when interactive or nested.
- **Focus States:** Active items (selected tabs, active navigation) utilize a primary neon green glow or solid border-left to indicate focus.
- **Data Highlight:** Small, translucent neon green backgrounds (10-15% opacity) are used behind high-performing metric cells to draw the eye without obscuring text.

## Shapes

The shape language follows a **Defined-Rounded** approach. All standard components (cards, buttons, input fields) utilize a more pronounced radius to balance the sharp geometric edges of the typography.

- **Containers:** 16px (`rounded-lg`) for major modules and dashboard cards.
- **Elements:** 8px (`rounded-DEFAULT`) for buttons, badges, and table row highlights.
- **Avatars:** Circular (pill) for player photos to provide a soft contrast to the otherwise rigid, rectangular grid.
- **Indicators:** Small circular dots for status indicators (online, fit, scouted).

## Components

- **Buttons:** Primary buttons use a solid neon green fill with black text. Secondary buttons are outlined with grey borders and white text. All interactive elements use an 8px corner radius.
- **Data Tables:** Headers are sticky, using uppercase labels. Rows feature a subtle hover state change to #1A1F1E.
- **Metric Chips:** Small badges with a low-opacity background color (Green/Red/Grey) based on the value's performance tier.
- **Navigation Sidebar:** Vertical icon-only layout. Active states are indicated by a primary green vertical bar and a high-brightness icon.
- **Search Bar:** Large, full-width field with 8px corners and a dark background (#141817), prioritizing quick filter access.
- **Progress Bars:** Thin, horizontal bars used for "Suitability" or "Fitness." The fill color must reflect the metric's health (Green to Red gradient).
- **Tactical Map:** A specialized component utilizing circular player nodes on a dark field, with lines indicating passing lanes or movement.