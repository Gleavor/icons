// The icons site's Worker. It runs on the route gleavor.com/icons* only; the rest of gleavor.com
// (the studio site, robots.txt, the analytics proxy at /gx/, www) is served by the "gleavor" Worker
// from the private Gleavor/site repository. Files under dist/icons/ are served before this code runs,
// so it only sees requests that do not match a file.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/icons") {
      return Response.redirect(`${url.origin}/icons/${url.search}`, 301);
    }
    // Anything else gets the assets 404 ("not_found_handling": "none").
    return env.ASSETS.fetch(request);
  },
};
