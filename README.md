# Flicksell app starter

A React Router app that runs inside Flicksell admin.

## Run it

```
flicksell app dev
```

That starts the dev server, tunnels Flicksell to it, and installs the app on the
store you pick. Open the app from **Apps** in that store's admin.

## How it works

- `flicksell.app.toml` — the app's identity and the scopes it asks for.
- `flicksell.web.toml` — how to run it locally.
- `app/flicksell.server.ts` — the one place Flicksell is configured.
- `app/root.tsx` — loads the app bridge and lists the app's pages in admin's sidebar.
- `app/routes/home.tsx` — a todo list: authenticates the request, calls the Admin API, and uses admin's
  title bar, loading bar, toasts and picker.
- `app/routes/settings.tsx` — a form that uses admin's save bar.
- `app/routes/session-token.ts` — gets a fresh session token when a page is reloaded.
- `app/db/` — where access tokens are kept (SQLite by default; set `DB_URL` for another database).
- `app/routes/api.events.ts` — receives events: what Flicksell tells the app when a store changes.
- `app/routes/proxy.ts` — answers a store's own pages through the app proxy.
- `app/signed.server.ts` — checks that those two kinds of request really come from Flicksell.

Every request from admin carries a session token. `flicksell.authenticate.admin(request)`
checks it and gives you an Admin API client:

```ts
const { admin, session } = await flicksell.authenticate.admin(request);
const { data } = await admin.graphql(`{ products(first: 10) { nodes { id title } } }`);
```

For work with nobody looking at the app (a scheduled job, a webhook):

```ts
const offline = await flicksell.offline("store-name.myflicksell.com");
```

## Events and the app proxy

Both are in the app and switched off. `flicksell.app.toml` has an example of each
as comments: take the comment marks off, and run `flicksell app dev` again.

- **Events.** With an `[[events.subscription]]` whose `uri` is `/api/events`, a change
  in a store is posted to `app/routes/api.events.ts`. Change a product's title to see one
  in the terminal.
- **App proxy.** With `[app_proxy]` and the `write_app_proxy` scope, a store's
  `/apps/<app id>/hello` reaches `app/routes/proxy.ts` as `/proxy/hello`. In a theme app
  extension, `{{ routes.app_proxy_url }}` is that address on the store.

Neither request carries a session token. Flicksell signs both with the app's secret, and
`receiveEvent` and `receiveProxyRequest` check that before anything is believed.

## Publish

```
flicksell app deploy
```
