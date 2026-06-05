// Proxy /__/auth/* to the Firebase Auth helper hosted on firebaseapp.com
// so it appears same-origin with the app. Required for iOS WebKit, which
// partitions storage between cross-origin contexts and otherwise breaks
// signInWithRedirect / signInWithPopup.
export async function onRequest({ request }) {
  const url = new URL(request.url);
  url.protocol = 'https:';
  url.hostname = 'habit-tracker-41eaf.firebaseapp.com';
  url.port = '';
  return fetch(url.toString(), request);
}
