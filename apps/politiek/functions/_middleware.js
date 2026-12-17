const LEGACY_HOST = "politiek-duiding.pages.dev";
const CANONICAL_ORIGIN = "https://politiek.duiding.tech";

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);

  if (url.hostname === LEGACY_HOST) {
    return Response.redirect(
      `${CANONICAL_ORIGIN}${url.pathname}${url.search}`,
      301,
    );
  }

  return next();
}