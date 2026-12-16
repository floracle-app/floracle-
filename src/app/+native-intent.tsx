// Rewrites incoming deep links before Expo Router turns them into screens.
// https://docs.expo.dev/router/advanced/native-intent/

// Google sign-in returns to floracle://auth/callback#access_token=... There is no screen for
// it: WebBrowser.openAuthSessionAsync reads the URL itself (services/googleAuth.ts). Without
// this, the router also opens it and shows "Unmatched Route" over the login screen, hiding the
// ZIP prompt.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    if (/(^|[/:])auth\/callback(?=$|[/?#])/.test(path)) {
      if (__DEV__) console.log("[googleAuth] router ignoring OAuth callback link", { initial });
      // Already running: stay on the current screen. Cold start from the link: go to login.
      return initial ? "/" : null;
    }
    return path;
  } catch {
    return path;
  }
}
