# Shakti The Sandwich Shop

A website for Shakti The Sandwich Shop in Devendra Nagar, Raipur, with a menu, cart and order tracker for
customers, and kitchen and owner screens for staff. This is a preview, not the shop's official site.

Built with React, TypeScript, Vite, Tailwind CSS and Firebase.

## See it live

- https://shakti-sandwich-shop.onrender.com
- https://ayush280911.github.io/shakti-sandwich-shop/

The Render site rebuilds by itself after each push to `main`. The GitHub Pages copy is updated by hand on the `gh-pages` branch.

## Run it

You need Node.js.

```
npm install
npm run dev
```

Then open http://localhost:3000.

- Customer menu: `/`
- Kitchen screen: `/?view=kitchen`
- Owner screen: `/?view=owner`

The staff screens have a demo login that shows sample data only. Its ID and password are in
`src/lib/demoLogin.ts`. It is not a security feature: anyone can read it.

## Connect a database

Without a database the site runs on its built-in menu. For live orders, create a Firebase project, put its
settings in `firebase-applet-config.json`, and replace `owner@example.com` with the owner's Google account in
`src/lib/firebase.ts` and `firestore.rules`.

## Photos and menu

The food and shop photos, the menu and the name belong to the shop. Ask the shop before reusing them.
