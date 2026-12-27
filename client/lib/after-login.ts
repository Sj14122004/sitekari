/** Remembers that someone came to the login page from the checkout, so they return there. */
const KEY = "sitekari-after-login";
export const returnToCheckout = () => { try { sessionStorage.setItem(KEY, "checkout"); } catch { /* they open the profile instead */ } };
export const reachedCheckout = () => { try { sessionStorage.removeItem(KEY); } catch { /* nothing was saved */ } };
export const afterLogin = () => { try { if (sessionStorage.getItem(KEY)) return "/checkout"; } catch { /* no storage */ } return "/profile"; };
