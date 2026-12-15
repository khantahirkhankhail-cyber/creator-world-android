# Creator World (`com.creatorworld.app`)

Android-first React + TypeScript + Vite + Capacitor 8 application focused on **Facebook Pages** and local creator tools.

## Free & Local Boundaries
- **Facebook Pages Only:** Uses Meta Graph API (`v26.0` by default, configurable in `src/services/metaGraphService.ts`). Instagram is not included.
- **No Paid Services Required:** Built with free/open-source tooling and GitHub Actions (`ubuntu-latest`, Node.js 22, Java 21 Temurin).
- **Local / DEMO Modules:** Authentication, feed/reels samples, messages, and Creator Bank ledger entries are local/DEMO unless you connect your own backend and valid Meta Page token.
- **Token Security:** Access tokens entered in the app are stored locally on the device (`localStorage`) for client-side testing; in production, exchange and refresh tokens via a secure server rather than exposing app secrets in frontend code.

## Commands
npm install
npm run build
npx cap add android
npx cap sync android
