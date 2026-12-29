# Smart Business Manager → SaaS রূপান্তর: বাস্তবায়ন পরিকল্পনা

**অবস্থা:** পরিকল্পনা ও নিরাপদ প্রস্তুতি; production পরিবর্তন অনুমোদিত নয়।  
**মূল পণ্য:** Smart Business Manager  
**প্রথম পরীক্ষামূলক ব্যবসা:** Rubaiya Garments  
**নীতি:** বর্তমান অর্ডার, কাস্টমার, পেমেন্ট, লাভ-ক্ষতি ও লগইন ডেটা অক্ষত থাকবে। কোনো stock/inventory tracking যোগ হবে না।

## ১. লক্ষ্য

Smart Business Manager-কে বাংলাদেশের Facebook/online seller, ছোট দোকান ও service business-এর জন্য ব্যবহারযোগ্য Business Operating System এবং পরবর্তীতে subscription SaaS-এ রূপান্তর করা।

প্রথমে একটি নির্ভরযোগ্য single-business product তৈরি হবে। তারপরে tenant isolation, business onboarding, team access ও subscription যুক্ত হবে। SaaS billing বা multi-tenant migration আগে করা হবে না।

## ২. বর্তমান repository-তে আগে থেকেই থাকা ভিত্তি

- `manager/index.html`: বর্তমান Manager UI।
- `firestore.rules` এবং `scripts/test-firestore-rules.mjs`: rules ও emulator test ভিত্তি।
- `manager/modules/`: customer, finance, targets, reminders, orders, courier, notifications, purchases ও HR-এর কিছু isolated domain helper।
- `saas/`: tenant model, schema, API contract, security plan ও migration plan-এর design baseline।
- `docs/PROFESSIONAL_PLATFORM_AUDIT.md`: আগের source audit ও release gate।

এই ফাইল/ডকুমেন্ট থাকা মানেই সংশ্লিষ্ট feature production-ready নয়। UI, persistence, authorization, automated test এবং বাস্তব ব্যবহারের যাচাই ছাড়া feature complete বলা যাবে না।

## ৩. Feature rationalization — কী থাকবে, কী একীভূত হবে

### Core product — থাকবে এবং নির্ভরযোগ্য করতে হবে
1. Dashboard ও sales overview
2. New Order, Order List, order status ও return handling
3. Customer Accounts, due ledger ও customer history
4. Cashbook, income/expense, payment ledger ও profit/loss
5. Reports
6. Invoice/receipt
7. Backup/restore
8. Authentication, roles, settings ও audit trail

### Merge / simplify — আলাদা আলাদা duplicate entry নয়
1. AI Assistant, Business Intelligence ও Smart Tools → একটি **Business Intelligence & Assistant** workspace; প্রতিটি tool-এর কাজ স্পষ্ট হবে।
2. Growth Hub, sales target ও growth suggestions → Dashboard-এর **Growth & Performance** অংশ।
3. Notifications ও reminders → একটি **Notification Center**।
4. Supplier/purchase, courier, HR-এর helper → বাস্তব UI ও দরকারি workflow তৈরি হলে dedicated module; তার আগে hidden prototype হিসেবে থাকবে।

### Retire candidates — প্রমাণ ছাড়া delete নয়
- একই কাজের duplicate AI/Smart tool।
- শুধু decorative বা static metric দেখায় এমন panel।
- কোনো data source, calculation বা action নেই এমন demo widget।
- ব্যবহারহীন navigation shortcut।

প্রতিটি candidate-এর জন্য usage, dependency, data impact ও replacement পরীক্ষা করে তারপর retire করতে হবে। প্রথম পর্যায়ে শুধু navigation থেকে লুকানো/একীভূত করা যাবে; source ও data destructiveভাবে delete করা যাবে না।

## ৪. নতুন ব্যবসায়িক পার্থক্য (প্রাধান্যক্রম)

### P0 — Trustworthy operations
- Order lifecycle ও return review
- Customer 360: contact, address, order history, notes ও due ledger
- Finance: collected cash, receivable, expense, profit ও cashflow আলাদা করে দেখানো
- Export/backup/restore
- Audit trail ও safe permissions

### P1 — বাংলাদেশের online seller-এর জন্য কার্যকর সুবিধা
- Courier performance ও delivery exception review (শুধু recorded data; fake live tracking নয়)
- Repeat-order draft
- Manual due reminder draft; send করার আগে user confirmation
- Campaign/source tagging ও sales conversion report
- Bangla-first mobile workflow, shareable invoice ও customer message templates

### P2 — Decision support
- Business Health Score ও explainable audit checks
- Profit leak / margin anomaly detection
- Pricing what-if simulator
- Sales forecast with sample size and confidence warning
- Customer repeat-purchase/value segments
- Weekly growth missions

AI কোনো হিসাব বানিয়ে বলবে না; verified business data থেকে ব্যাখ্যাযোগ্য insight দেবে। Payment, message, courier booking, delete বা financial edit কখনো silent automation হবে না।

## ৫. SaaS foundation — পরে চালু হবে

- Server-generated immutable `businessId`
- User-to-business membership mapping
- Roles: owner, admin, manager, staff
- Backend verifies Firebase ID token + active membership on every protected request
- Firestore rules ও backend উভয় স্তরে tenant isolation
- Business switcher ও owner-controlled invitations
- Subscription plans, limits, billing ও onboarding — tenant security প্রমাণের পর
- Export, closure, retention ও recovery flow

বর্তমান UID-scoped data-কে সরাসরি tenant data হিসেবে ধরে নেওয়া যাবে না। Migration-এর আগে staging project, backup/restore, financial reconciliation এবং rollback rehearsal বাধ্যতামূলক।

## ৬. ধাপে ধাপে delivery

| ধাপ | কাজ | গ্রহণযোগ্যতার শর্ত |
|---|---|---|
| 0 | Source/feature inventory, branch & deployment mapping, baseline tests | সব page, handler, data source, dependency ও known blocker তালিকাভুক্ত |
| 1 | Core reliability: auth, orders, customers, payment, cashbook | regression + emulator + mobile/desktop checks pass |
| 2 | Feature cleanup: duplicate tools merge, navigation simplify | কোনো core workflow বা stored data হারায়নি |
| 3 | Customer/Courier/Finance workflows | UI + persistence + rules + tests complete |
| 4 | Explainable Business Intelligence | calculation tests, source labels, low-data warnings |
| 5 | SaaS tenant foundation in staging | cross-tenant read/write denial tests pass |
| 6 | Subscription, onboarding & controlled beta | billing/security/export/closure tests pass; owner approval |

## ৭. Release safety gates

- Production `main`-এ বড় refactor সরাসরি নয়; feature branch + preview + review।
- Live Firebase rules বা project settings repository দেখে অনুমান করে বদলানো যাবে না।
- Service-account key, API secret বা customer private data Git/chat-এ রাখা যাবে না।
- Destructive migration বা restore test production data-তে নয়।
- Backup-এর restore বাস্তবে যাচাই না হলে migration শুরু নয়।
- Cross-user/cross-tenant denial, payment math, return math ও order regression tests pass না হলে release নয়।
- Vercel/Pages deployment success মানেই login/Firebase/backend runtime success নয়।
- প্রতিটি release-এর exact commit, preview URL, test result ও rollback plan নথিভুক্ত করতে হবে।

## ৮. প্রথম execution sprint

1. Current main থেকে feature inventory তৈরি: page, navigation, buttons, event handlers, data reads/writes, duplicate destinations।
2. প্রতিটি item-কে Keep / Merge / Retire candidate / Not implemented হিসেবে শ্রেণিবদ্ধ করা।
3. Existing tests ও CI চালিয়ে baseline ফল নথিভুক্ত করা।
4. Firebase project/rules/API origin/deployment mapping read-only যাচাইয়ের checklist তৈরি করা।
5. Core workflows-এর জন্য acceptance tests নির্ধারণ করা।
6. এই audit শেষ না হওয়া পর্যন্ত কোনো business feature delete বা live schema migration নয়।

**এই ডকুমেন্ট কেবল execution plan। এটি কোনো feature বাস্তবায়িত, Firebase production-এ যাচাইকৃত, বা production deploy হয়েছে—এমন দাবি করে না।**


## ৯. SaaS tenant security baseline — isolated staging artefacts

এই working branch-এ legacy firestore.rules না বদলে আলাদা SaaS ruleset যোগ করা হয়েছে:

- saas/firestore.rules: tenant membership ও business status যাচাই করে scoped read/write policy।
- saas/test-tenant-rules.mjs: cross-tenant access, disabled membership, suspended business, role boundary, audit log immutability এবং default-deny path পরীক্ষা।
- firebase.saas.json: আলাদা emulator config; port 8081 ব্যবহার করে, legacy rules emulator-এর 8080 port থেকে পৃথক।
- npm run test:saas:rules: SaaS rules test চালানোর command।

### প্রাথমিক role policy

| Role | Orders / Customers | Expenses | Membership |
|---|---|---|---|
| owner / admin | read/write | read/write | read; client mutation নিষিদ্ধ |
| manager | read/write | read-only | self membership only |
| staff | read-only | read-only | self membership only |
| inactive / outsider | denied | denied | denied |

Audit log client থেকে read-only (owner/admin); client create/update/delete সম্পূর্ণ নিষিদ্ধ। Business create, member invitation, role mutation ও billing এখনো trusted backend-এর দায়িত্ব—এই ruleset সেগুলো implement করে না।

**গুরুত্বপূর্ণ:** এটি isolated design/staging baseline, production firestore.rules নয়। Emulator test command যোগ হয়েছে, কিন্তু এই environment-এ test execute হয়নি। Ruleset-কে staging-এ চালিয়ে Firebase Emulator-এর ফল, backend authorization এবং app integration যাচাই না করা পর্যন্ত production-এ ব্যবহার করা যাবে না।


## ১০. প্রথম Business Onboarding API যোগ করা হয়েছে

- `api/saas/businesses.js` — `POST /api/saas/businesses` endpoint যোগ করা হয়েছে।
- Firebase ID token যাচাই করে UID নির্ধারণ করে; request body থেকে UID/owner/role/businessId নেয় না।
- Server-generated Firestore business document ID ব্যবহার করে।
- একটি Firestore transaction-এ business, প্রথম owner membership এবং unique slug reservation তৈরি করে।
- Bangla business name-এর জন্য slug না দিলে server-generated slug ব্যবহার করে।
- Slug conflict হলে `409`; invalid input/token হলে `400`/`401`।
- Hosting environment-এ `FIREBASE_SERVICE_ACCOUNT` secret লাগবে; secret repository-তে রাখা যাবে না।

**এখনো বাকি:** endpoint-এর automated backend tests, rate limiting, business listing/switching, invitation flow, subscription enforcement এবং staging Firebase integration। Endpoint-টি এই session-এ execute করা হয়নি; তাই live creation সফল বলে দাবি করা হচ্ছে না।
