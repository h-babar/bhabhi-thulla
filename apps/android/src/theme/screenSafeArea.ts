type ScreenSafeArea = {
  width: number;
  height: number;
  inTabs: boolean;
  insets: { left: number; right: number };
};

/** The landscape tab rail already reserves the device's left safe area. */
export function getAppScreenSideInsets({ width, height, inTabs, insets }: ScreenSafeArea) {
  return { left: inTabs && width > height ? 0 : insets.left, right: insets.right };
}
