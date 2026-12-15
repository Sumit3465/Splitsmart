# SplitSmart | Level 3 demonstration and code review

SplitSmart records group expenses in rupees. A shared bill identifies who paid and who participated. Each person's balance is the amount they paid minus their assigned share. The app proposes transfers to clear those balances. It does not move money.

## Start the project

Use a current Node.js 22 LTS installation and MongoDB locally or through Atlas. Run commands from the SplitSmart folder that contains both client and server. For a fresh checkout install dependencies with `npm ci` and `npm --prefix client ci`. The React entry point is client/src/main.jsx. Root HTML files belong to the earlier project.

Keep an existing working .env private. For a new development setup, create .env beside the root package.json using these keys.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/splitsmart
JWT_SECRET=replace-with-a-random-value
PORT=5001
CLIENT_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Generate a private value with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Never commit .env. Use a separate database for tests.

1. Run `npm start` and confirm MongoDB connects. Check http://127.0.0.1:5001/ for the API status.
2. In a second terminal run `npm run client`. Open http://localhost:5173/.
3. Check http://localhost:5173/api/auth/me in a new tab. A request without the bearer token should return 401.
4. For a production build run `npm --prefix client run build`. A deployed host must direct React routes to index.html and route /api to Express.

## Five-minute live demonstration

Use a fresh test account and group. Prepare a second registered demo user before presenting. Keep passwords, tokens and database credentials off screen.

| Time | Action | What to point out |
| --- | --- | --- |
| 0:00 | On the homepage split ₹4,800 between four people. Open /dashboard while signed out. | ₹1,200 each. The protected route redirects to login. |
| 0:30 | Show mismatched registration passwords, correct them, sign in and refresh. | Validation, auth context and session restoration through /api/auth/me. |
| 1:15 | Create a Delhi group with yourself, a registered friend found by search and one guest. | Guest participation requires no login. The creator can edit the group. |
| 2:00 | Add a ₹3,000 hotel paid by you and a ₹600 dinner paid by the guest. Select all three both times. | Each person has a ₹1,200 share. You are owed ₹1,800. Your friend owes ₹1,200 and the guest owes ₹600. |
| 2:45 | Click Settle Up, then open Edit group. | Two suggested payments to you. Members with expense history are locked. Avoid deleting the demo group. |
| 3:20 | In Expenses select Delhi and filter Food. Open Analytics and select the same group. | Food totals ₹600. Reset the category to show ₹3,600 group spend and ₹3,000 paid by you. |
| 4:05 | Edit your name in Profile and refresh. Resize to mobile width. | The navbar reflects the saved name. Mobile navigation moves to the bottom. |
| 4:35 | Log out and reopen the group URL. | React redirects unauthenticated users. Express independently checks credentials and membership. |

## Syllabus map

Client paths below start at client/src. Server paths start at the project root.

| Topic | Open this code | Explain or demonstrate |
| --- | --- | --- |
| 49 | pages/ExpenseHistory.jsx | Empty, loading, error and results branches. Filtering precedes map. MongoDB IDs remain stable when sorting. |
| 50–51 | components/CreateGroupModal.jsx, pages/Analytics.jsx | A 300 ms search delay resets on input change. Effect cleanup clears timers and ignores stale results. Analytics aborts an outstanding request on cleanup. |
| 52 | App.jsx, components/Navbar.jsx | BrowserRouter tracks browser history. Routes chooses a match. NavLink shows the current section. |
| 53 | layouts/AppLayout.jsx, pages/GroupDetails.jsx | Outlet renders nested pages. useParams reads the id in /groups/:id. |
| 54 | context/AuthContext.jsx | AuthProvider supplies user and auth actions. useAuth reads context. A profile change updates other consumers. |
| 55 | services/api.js, pages/ExpenseHistory.jsx | Axios attaches a bearer token, extracts response data and normalizes errors. Retry changes an effect dependency. |
| 56 | components/CreateGroupModal.jsx, components/navigation.css | Identify Tailwind utilities such as grid, gap-3 and flex-wrap. Show the CSS breakpoint that moves navigation to the bottom. |
| 57 | pages/Login.jsx, pages/Register.jsx, pages/Profile.jsx | Controlled inputs, confirmation checks and server-side password verification. |
| 58–59 | components/FormDialog.jsx, components/LoadingSpinner.jsx, components/CreateGroupModal.jsx | Reuse a dialog and form for creating and editing groups. Pass data and callbacks through props. |
| 60 | client/vite.config.js from the root, services/api.js, server/server.js, server/middleware/authMiddleware.js | Vite proxies /api. CORS controls browser access for direct cross-origin requests. JWT validation and server authorization protect data. |

## Trace one request during code review

Follow Save Expense from components/AddExpenseModal.jsx through api.expenses.create in services/api.js. The POST reaches /api/expenses. Express verifies the JWT, then server/controllers/expenseController.js checks the group, payer and participants. Mongoose stores the expense. GroupDetails reloads the expense list and balances. server/controllers/settlementController.js calculates shares and server/algorithms/settlement.js matches debtors to creditors.

## Viva practice

**Why use integer paise?** ₹4,000 is 400,000 paise. Division by three gives 133,333 paise each and one remaining paisa. The first participant gets the extra paisa, so the shares sum to exactly ₹4,000.

**Does the settlement algorithm guarantee the fewest possible transfers?** No. It sorts debtors and creditors by amount and repeatedly transfers the smaller remaining balance. Each step clears at least one balance. Sorting takes O(n log n) for n members. Matching takes O(n).

**What happens when a user changes a password?** The server checks the current password, hashes the replacement through the User model, increments the session version and issues a fresh JWT. Older tokens fail the version check on subsequent requests.

**Why check permissions twice?** React hides unavailable actions and redirects visitors. The Express API enforces the rules even if a request arrives outside the UI. Group editing and deletion require the creator.

**How do guests differ from registered members?** A guest record belongs to one group and has a generated internal email. It cannot log in or appear in registered-user search. It can be selected as a payer or participant.

**What triggers a new API call?** Route changes, explicit actions and selected effect dependencies. Changing the category or month in analytics filters the already loaded data in memory.

**What do 401, 403 and 409 mean here?** Missing or invalid authentication, insufficient permission, and a conflicting change such as removing a participant with expense history.

**Why use CORS with a development proxy?** The default browser request to /api is same-origin. A separate frontend origin calling Express directly needs an allowed origin. CORS alone never grants access to private data.

## Verification and limits

- Run the existing integration suite only against a disposable database. With local MongoDB on macOS use `MONGODB_URI=mongodb://127.0.0.1:27017/splitsmart_test npm test`. The suite writes and removes records and uses its own Express app. Test the running server's CORS separately.
- Check registration, refresh, an empty account, guest and registered users, adding and removing an unused member, a locked participant, expense saving, settlement recalculation, search, profile changes and logout.
- For a separate rounding test, split ₹4,000 three ways. Check ₹1,333.34 plus two shares of ₹1,333.33 before and after saving.
- The app stores JWTs in localStorage, accessible to page scripts. For production, review XSS protection, token storage, CORS configuration and npm advisories. Earlier dependency audits reported unresolved findings. A passing build does not establish security.
- Dashboard totals cover all available groups. Compare them with an individual group only when the account has no other expenses.
