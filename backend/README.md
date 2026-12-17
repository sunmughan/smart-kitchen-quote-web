# Backend, VPS test.codeair.tech

Live backend: `https://test.codeair.tech/smart-kitchen-api/health`
Service `smart-kitchen-backend`, PM2, `127.0.0.1:3017`, nginx `/smart-kitchen-api/` proxy.
Database MySQL `smart_kitchen`, tables leads, clients, quotations, invoices, payments.

Frontend data sirf backend database se aata hai aur wahi save hota hai.
Local save nahi hai.

Frontend API:
- `GET https://test.codeair.tech/smart-kitchen-api/state` jawab `{ok:true, state:{...}}`
- `POST https://test.codeair.tech/smart-kitchen-api/state` body `{state:{...}}`

Secured auth hai, login bina app open nahi hota aur state API bhi bina
session ke 401 deti hai.
- `POST /auth/login` body `{username, password}`, httpOnly session cookie set hoti hai
- `GET /auth/me` session check
- `POST /auth/logout` session database se delete

Deploy ke liye VPS par:
1. Database `smart_kitchen` me `app_state`, `users`, `sessions` tables banao,
   SQL `state-route.js` aur `auth-route.js` ke upar likha hai.
2. Backend env me `SK_ADMIN_USER` aur `SK_ADMIN_PASSWORD` rakho, pehla admin
   users table khali hone par banega. Password repo me kabhi nahi.
3. Backend app me `registerAuthRoutes(app, db)`, `seedAdmin(db)` aur
   `registerStateRoute(app, db, requireAuth)` jodo.
4. PM2 restart `smart-kitchen-backend`, phir health, login, me, state test karo.

CORS origin sirf `https://skfurniture-six.vercel.app`, credentials true rakho.
