/**
 * Move between hash routes without assigning `window.location.hash`.
 *
 * Assigning a hash such as "#/login" makes the browser resolve "/login" as a
 * fragment id. Embedded preview hosts do that lookup with
 * document.querySelector, which throws SyntaxError because "#/login" is not a
 * valid CSS selector. pushState updates the URL without fragment lookup, and
 * the synthetic hashchange keeps route listeners (root router, settings tab
 * sync) working.
 */
export function navigateHash(hash: string) {
  if (window.location.hash === hash) return;
  window.history.pushState(null, "", hash);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
