/** Создано командой npm run tokens:build. Изменяйте tokens.json, не этот файл. */
export const coreTokens = {
  color: {
    white: "#ffffff",
    black: "#000000",
    blackAlpha50: "rgba(0, 0, 0, 0.5)",
    neutral: {
      "50": "#f6f5f3",
      "100": "#f4f5f6",
      "150": "#e8e8e8",
      "200": "#e8e7e5",
      "300": "#d9d9d9",
      "350": "#d0cece",
      "400": "#cfcfcf",
      "450": "#b0b0b0",
      "500": "#acacac",
      "600": "#797979",
      "650": "#6b7280",
      "700": "#696969",
      "750": "#4e4e4e",
      "800": "#4b4949",
      "850": "#313131",
      "900": "#1a1a1a",
      "950": "#181818",
    },
    purple: {
      "200": "#d9b6ff",
      "400": "#b672ff",
      "500": "#ad61ff",
      "800": "#3f007d",
      "900": "#271a58",
    },
  },
  radius: {
    none: "0px",
    sm: "calc(var(--radius) - 4px)",
    md: "calc(var(--radius) - 2px)",
    lg: "var(--radius)",
    auth: "6px",
    pill: "10px",
    full: "9999px",
  },
  typography: {
    fontSize: { xs: "0.75rem", sm: "0.875rem", base: "1rem", auth: "1.125rem" },
    lineHeight: { tight: "1.15", snug: "1.33", normal: "1.5" },
    letterSpacing: { auth: "-0.003em", search: "0.001em" },
  },
  spacing: {
    authButtonY: "14px",
    searchFieldY: "15px",
    searchFieldLeft: "28px",
    sliderCrossSize: "36px",
    sliderTrackThickness: "2px",
    menuRadioSize: "19px",
    menuRadioIndicatorSize: "11px",
  },
} as const;

export const semanticTokens = {
  light: {
    appBg: "#ffffff",
    sidebarBg: "#f6f5f3",
    fg: "#181818",
    fgMuted: "#4e4e4e",
    borderStrong: "#181818",
    borderMuted: "#4e4e4e",
    surfaceElevated: "#ffffff",
    surfaceMuted: "#f4f5f6",
    accentHover: "#d9b6ff",
    accentActive: "#ad61ff",
    accentSelected: "#b672ff",
    badge: "#ad61ff",
    skeleton: "#e8e7e5",
  },
  dark: {
    appBg: "#181818",
    sidebarBg: "#181818",
    fg: "#ffffff",
    fgMuted: "#4e4e4e",
    borderStrong: "#ffffff",
    borderMuted: "#4e4e4e",
    surfaceElevated: "#313131",
    surfaceMuted: "#313131",
    accentHover: "#d9b6ff",
    accentActive: "#ad61ff",
    accentSelected: "#b672ff",
    badge: "#ad61ff",
    skeleton: "#313131",
  },
} as const;

export const componentTokens = {
  authControl: {
    border: "#d0cece",
    borderHover: "#3f007d",
    borderFocus: "#271a58",
    disabledBg: "#d9d9d9",
    disabledFg: "#ffffff",
    outlineBg: "#ffffff",
    outlineFg: "#000000",
    outlineHoverBg: "#f4f5f6",
    outlineActiveBg: "#d9d9d9",
    radius: "6px",
    fontSize: "1.125rem",
    lineHeight: "1.33",
    letterSpacing: "-0.003em",
    paddingY: "14px",
  },
  scrollbar: { radius: "10px" },
  staleRefetch: { fallback: "#b0b0b0", highlight: "#ffffff" },
  sheet: { overlay: "rgba(0, 0, 0, 0.5)" },
  dropdownMenu: { radioSize: "19px", radioIndicatorSize: "11px" },
  slider: { crossSize: "36px", trackThickness: "2px" },
} as const;

export const designTokens = {
  core: coreTokens,
  semantic: semanticTokens,
  component: componentTokens,
} as const;
export type CoreTokens = typeof coreTokens;
export type SemanticTokens = typeof semanticTokens;
export type ComponentTokens = typeof componentTokens;
export type DesignTokens = typeof designTokens;
