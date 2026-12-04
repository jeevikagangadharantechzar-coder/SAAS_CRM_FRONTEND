import { useTheme } from "./ThemeProvider";

/** Default Techzarinfo logo: same icon colours, white wording in dark theme. */
export const BRAND_LOGO_LIGHT = "/images/TZI_Logo-04_-_Copy-removebg-preview.png";
export const BRAND_LOGO_DARK = "/images/TZI_Logo-dark.png";

export const useBrandLogo = () => {
  const { isDark } = useTheme();
  return isDark ? BRAND_LOGO_DARK : BRAND_LOGO_LIGHT;
};
