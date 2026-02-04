# Client Demo Script — Bolne ke liye (jaise aap demo de rahe hon)

Har section mein wahi lines hain jo aap bol sakte ho. Jitna comfortable ho utna use karo.

---

## Intro (1 min)

"Hi, main aaj is repo ka short demo dunga. Isme do cheezein hain jo aapne maangi thi.

Pehla: **tenant isolation** — matlab ek hi Strapi app par multiple tenants, aur har tenant ko sirf apna data dikhe. Tenant ki identity sirf **JWT** se aati hai; koi alag Strapi user login ki zaroorat nahi. Aur saari filtering **service layer** mein hai, reads aur writes dono.

Doosra: **queue** — BullMQ se background jobs, **deterministic job IDs** taake duplicate run na ho, **retries plus exponential backoff**, aur **failure visibility** — matlab har fail aur jab retries khatam ho jayein toh clear logging, jaise dead-letter handling.

Repo minimal hai, run karke aap khud dekh sakte ho. Chalo pehle tenant part dikhata hoon."

---

## Part 1: Tenant isolation (4–5 min)

### 1.1 Structure / code

"Tenant logic teen jagah hai.

**Pehli:** middleware. Ye request aate hi JWT leta hai — header se, jaise X-Tenant-Token — decode karta hai, aur andar se tenant_id nikal ke context mein daal deta hai. Isi se poora request us tenant ke context mein chalega. Koi Strapi user auth yahan use nahi ho raha; sirf JWT.

**Doosri:** service layer. Saari read-write yahi se hoti hai. List API sirf us tenant ki entries laati hai. Create karte waqt tenant_id request body se nahi leta, balki context se set karta hai — isse koi doosre tenant ke liye data create nahi kar sakta. Ye scoping service layer mein hai, isliye har API consistently tenant-scoped rehta hai.

**Teesri:** config — middleware ko global register kiya hai, lekin sirf un routes par enforce hota hai jahan tenant chahiye; baaki admin ya auth break nahi hote.

Agar aapke paas relations hain — jaise Article ka Venue se — toh create/update se pehle ek helper se validate karte hain ke related record bhi usi tenant ka hai. Pattern code mein hai."

### 1.2 Token

"Ab token kaise banta hai dikhata hoon."

[Run: `npm run generate-tokens`]

"Ye script JWT bana deti hai jisme tenant_id hota hai — jaise tenant-a, tenant-b. Har tenant ka alag token. API call karte waqt ye token header mein dete ho; body mein tenant_id bhejne ki zaroorat nahi."

### 1.3 API — create & list

"Ab API se create aur list karte hain."

[Postman/curl]

"Pehle tenant-a ke token se ek article create karta hoon. Body mein sirf title aur content; tenant_id andar se set ho jata hai."

[POST with tenant-a token]

"Doosra article tenant-b ke token se create karta hoon."

[POST with tenant-b token]

"Ab list karta hoon tenant-a token se — dekho, sirf tenant-a ke articles aa rahe hain."

[GET with tenant-a token]

"Ab same list tenant-b token se — sirf tenant-b ke. Isse clearly dikh raha hai ke service-layer scoping kaam kar rahi hai aur tenant sirf JWT se aa raha hai."

"Response header mein X-Tenant-Id bhi bhej rahe hain taake client verify kar sake ke request kis tenant se process hui."

### 1.4 Roles

"Roles aur permissions Strapi Admin se set hote hain — Settings, Users & Permissions, Roles. Is demo mein humne Article API ko Public role ke liye open rakha hai taake sirf tenant token se kaam ho; production mein aap ise apne auth ke hisaab se restrict kar lena."

---

## Part 2: Queue (3–4 min)

### 2.1 Code overview

"Ab queue wala part. Ek hi file mein queue, worker aur events hain."

"**Job IDs:** Har job ko hum khud se ID dete hain — tenant, recipient, aur timestamp jaisi cheezein mila ke. Isse same kaam dobara add karne par duplicate process nahi hota; idempotency maintain rehti hai.

**Retries:** Job fail ho toh automatically 3 baar try hota hai, exponential backoff ke saath — pehli retry 2 second baad, phir 4, phir 8. Transient errors ke liye kaam aata hai.

**Failure visibility:** Har failure log hoti hai — job id, attempt number, error. Aur jab saari retries khatam ho jayein toh ek baar aur log — pura job data ke saath — taake aap use dead-letter ya replay kar sako. Code mein failed event listener aur exhausted-retries wala block yahi karta hai."

### 2.2 Run karke dikhana

"Ab run karke dikhata hoon."

[Ensure Redis running, then: `npm run queue:demo`]

"Ye script kuch sample jobs add karti hai — kuch successful, kuch intentionally fail — taake retry aur logging dikh jaye. Yahan dekho: jobs add ho rahe hain, status aa raha hai — delayed, active, completed, failed. Agar koi job fail hoti hai toh attempt 1/3, 2/3 dikhega, phir retry ke baad success ya phir exhausted all retries ke saath final log. Isse deterministic IDs, retries, backoff aur failure visibility teeno clear ho jati hain."

---

## Wrap-up (1 min)

"To summarize: is repo mein **tenant** ke liye aapko JWT-only context milta hai, service-layer scoping reads aur writes dono par, aur relation validate karne ka pattern bhi hai. **Queue** ke liye BullMQ worker, deterministic job IDs, retries with exponential backoff, aur failure logging plus exhausted-retries wala dead-letter-style handling.

Setup aur details README mein hain; agar koi requirement-mapping doc hai toh woh bhi share kar sakta hoon. Kisi part par aur depth mein jaana ho toh bata dena, ya repo/zip bhej dunga."

---

## Quick reference — commands

```bash
npm run install:all
docker run -d -p 6379:6379 redis:alpine
npm run develop:strapi
npm run generate-tokens
npm run queue:demo
```

**API:** `http://localhost:1337/api/articles`  
**Header:** `X-Tenant-Token: <token>`
