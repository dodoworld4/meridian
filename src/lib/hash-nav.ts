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

/** Route hashes (and a bare "#") can never be valid CSS selectors. */
function isRouteHashSelector(selector: string) {
  return selector === "#" || selector.startsWith("#/");
}

let routeHashQueryGuardInstalled = false;

/**
 * Embedded preview hosts still resolve the current hash with
 * document.querySelector after every URL change (pushState, hashchange, plain
 * anchor clicks). "#/signup?plan=solo" and "#/" are not valid selectors, so
 * that lookup throws and surfaces as an uncaught SyntaxError. No element can
 * match a route hash, so treat those selectors as an empty match. Every other
 * selector, valid or malformed, is passed through untouched.
 */
function installRouteHashQueryGuard() {
  if (typeof document === "undefined" || routeHashQueryGuardInstalled) return;
  routeHashQueryGuardInstalled = true;

  const { querySelector, querySelectorAll } = Document.prototype;

  Document.prototype.querySelector = function querySelectorSafe<E extends Element = Element>(
    this: Document,
    selectors: string
  ): E | null {
    if (typeof selectors === "string" && isRouteHashSelector(selectors)) return null;
    return querySelector.call(this, selectors) as E | null;
  };

  Document.prototype.querySelectorAll = function querySelectorAllSafe<E extends Element = Element>(
    this: Document,
    selectors: string
  ): NodeListOf<E> {
    if (typeof selectors === "string" && isRouteHashSelector(selectors)) {
      return document.createDocumentFragment().childNodes as NodeListOf<E>;
    }
    return querySelectorAll.call(this, selectors) as NodeListOf<E>;
  };
}

installRouteHashQueryGuard();
