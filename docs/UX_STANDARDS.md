# Non-Negotiable UI/UX Engineering Standards (SA Luxury Platform)

Every page, component, and screen built across `apps/web`, `apps/admin`, and `apps/mobile` MUST adhere to the following rules:

## 1. Mobile-First Responsiveness
- **Zero Horizontal Overflow**: Root shells use `overflow-x-clip`; grids, tables, and flex children use `min-w-0` and responsive breakpoints (`320px` small phone → `390px` phone → `768px` tablet → `1024px` laptop → `1440px+` desktop).
- **Adaptive Navigation**: Desktop mega-menus and admin sidebars automatically collapse into touch-friendly fixed drawers on smaller screens.
- **Touch Targets**: All interactive buttons, swatch selectors, size pills, and nav items meet a minimum `44px × 44px` tap target on mobile.
- **Fluid Typography & Grids**: Product grids adapt smoothly (`grid-cols-2` on mobile → `md:grid-cols-3` → `lg:grid-cols-4`), matching luxury retail standards.

## 2. Zero Cumulative Layout Shift (CLS = 0.00)
- **Aspect-Locked Media Slots**: Every product photo, lookbook image, and hero banner MUST render inside an explicit aspect-ratio container (`aspect-[3/4]` for apparel, `aspect-[16/9]` / `aspect-[4/5]` for editorial heroes) with `object-cover` — never un-dimensioned images that push content down on load.
- **Reserved Chrome & Section Heights**: Announcement bars (`h-9`), headers (`h-16`), hero blocks (`min-h-[420px]+`), and card metadata lines reserve their height before async data arrives.
- **Dimension-Matched Skeletons**: Loading states MUST mirror the exact pixel geometry of loaded cards, galleries, and tables.
- **Font Fallback Calibration**: All web fonts use `next/font` with `display: "swap"` and `adjustFontFallback: true` to prevent text reflow jumps.
- **Overlay Drawers Only**: Slide-over shopping bags, mobile menus, filter drawers, modals, and toasts render in fixed overlay layers—never injecting DOM elements above the fold that shift content downward.
- **Tabular Numerals**: All prices (`₦`), cart counts, stock badges, and KPI figures use `tabular-nums` so dynamic updates never jitter neighboring elements.
