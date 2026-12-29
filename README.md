# Creator tasks app

| Folder | What it is |
|---|---|
| `server` | API: Node.js, Express, MongoDB |
| `mobile` | User app: React Native with Expo |
| `server/admin` | Admin website: React |

## What works now
- Login with mobile number and OTP (test mode, no SMS yet)
- Details form with an 18+ check
- Admin creates, pauses and restarts tasks
- Admin reviews proof, owner tasks, payouts, users, criteria and help requests
- Users see the task list and task details
- Creators choose earn or business, connect apps, take tasks, send proof, use wallet and UPI withdraw
- Profile includes level, invite, help, settings, notifications and the heart
- Business owners can add money, create a task, and see progress and results

## You need
- Node.js 22 or newer
- Yarn
- The Expo Go app on your phone, for testing

Local MongoDB is downloaded and started by `start.sh`. You can still use MongoDB Atlas later by changing `MONGO_URL` in `server/.env`.

## Quick start
From the project folder:
```
./start.sh
```
This starts local MongoDB, the API server, and the admin page. Open http://localhost:5173 and log in with `9000000001`. The OTP is shown in the same window. Press Ctrl+C to stop.

Then start the mobile app in another window:
```
cd mobile
yarn
yarn ios
```

## 1. Start the server
```
cd server
npm install
copy .env.example .env      (Mac or Linux: cp .env.example .env)
```
Open `.env` and set `MONGO_URL`, `JWT_SECRET` and `ADMIN_PHONE`. Then:
```
npm run seed
npm run dev
```
You should see "Server ready on http://localhost:4000". Leave this window open.

## 2. Start the admin page (second window)
```
cd server/admin
npm install
npm run dev
```
Open http://localhost:5173 and log in with your `ADMIN_PHONE` number.

## 3. Start the mobile app (third window)
```
cd mobile
npm install
npx expo start
```
Scan the QR code with Expo Go. The phone and computer must be on the same Wi-Fi.
Log in with any other 10-digit number. The OTP is shown on the screen.

## If something goes wrong
- **"Cannot reach the server" on the phone:** check the same Wi-Fi, and allow Node.js through your computer's firewall on port 4000. You can also set the address yourself: make a file `mobile/.env` with `EXPO_PUBLIC_API_URL=http://YOUR-COMPUTER-IP:4000/api`, then restart Expo.
- **The server stops with a MongoDB error:** MongoDB is not running, or `MONGO_URL` is wrong.
- **Expo Go says the project needs a different version:** update Expo Go, or run `npx expo install --fix` in `mobile`.

## Tests
With MongoDB running: `cd server` and `npm test`. They use a separate database named `creatorapp_test`, which is emptied each time.

## Before going live
- Add an SMS provider in `server/src/lib/sms.js`, and set `OTP_MODE=sms` and `NODE_ENV=production`
- Use your own long `JWT_SECRET`, and never put `.env` on GitHub
- Run the server on https and set `EXPO_PUBLIC_API_URL` to that address
- MongoDB must be a replica set (Atlas already is) before the wallet is built, so money updates cannot be half saved
