# picasso-frontend
Frontend Repo of Picasso Project

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deployment

The frontend is hosted on Railway. Netlify production deploys are paused.

Set these as service variables on Railway. All are read at build time, so redeploy after changing them.

- `BACKEND_URL`: the API to talk to (production: `https://picasso-backend-production.up.railway.app`).
  **Without it a Railway build uses the staging backend.** The build log prints the one chosen:
  `[picasso] API backend: ...`.
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (optional): shows the Google sign-in button.
- `NEXT_PUBLIC_CONTACT_EMAIL`: the address on `/privacy` and `/terms`. Set it before publishing Google sign-in.
