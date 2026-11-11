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

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Run with Docker

Build and start the production container from this folder:

```powershell
 docker build -t kwthailand .
 docker run --rm -p 3000:3000 --name kwthailand kwthailand
```

Then open http://localhost:3000. Stop the container with `Ctrl+C`. To run it in the background, add `-d` to `docker run`; stop it with `docker stop kwthailand`.

## Run app and MySQL with Docker Compose

Copy `.env.example` to `.env` and replace both password values with long random passwords. Then run:

```powershell
 docker compose up --build -d
 docker compose ps
```

The app is at http://localhost:3000. MySQL is available on `localhost:3306`; the `users` table is created on the first database startup. Database data persists in the `mysql_data` volume. To stop the stack, run `docker compose down`; to also delete the database data, run `docker compose down -v`.

This prepares the database and table and passes `DATABASE_URL` to the app container. The current app does not yet have user-management screens or code that reads/writes the database.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# KW-Thailand
