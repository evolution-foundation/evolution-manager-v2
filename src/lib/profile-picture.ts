/**
 * WhatsApp profile picture URLs (`pps.whatsapp.net`) carry their own expiry in the `oe` query
 * parameter (a Unix time in hexadecimal). Requesting an expired one answers 403, and the browser
 * logs that network error even when the UI then falls back to the initials, so an expired URL is
 * discarded before it is requested.
 *
 * When in doubt the URL is kept: without `oe`, or when it cannot be read, it counts as valid, so
 * this check never hides a picture that would load.
 */
export const isPictureUrlValid = (url?: string | null): boolean => {
  if (!url) return false;

  try {
    const oe = new URL(url).searchParams.get("oe");
    // Only a value made entirely of hexadecimal digits is read: `parseInt` would also accept a
    // "0x" prefix or a valid prefix followed by other characters.
    if (!oe || !/^[0-9a-f]+$/i.test(oe)) return true;

    return parseInt(oe, 16) * 1000 > Date.now();
  } catch {
    return true;
  }
};

/** The URL if it has not expired; otherwise `undefined`, so the fallback (initials, icon) is shown. */
export const validPictureUrl = (url?: string | null): string | undefined => (isPictureUrlValid(url) ? (url as string) : undefined);
