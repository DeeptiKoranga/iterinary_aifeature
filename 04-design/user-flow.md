# User flow: Saved to Plate (draft v0, 2026-10-28)

## Where AI is and isn't
```mermaid
flowchart LR
  subgraph OFF["Offline · team, once per reel"]
    R[Real reel video<br/>Drive, not git] --> G1[["AI · Gemini<br/>reads video + audio"]]
    G1 --> V{Schema check<br/>code}
    V -->|valid| C[(Recipe cards)]
    V -->|invalid| X[Retry once → else<br/>caption + link only]
  end
  subgraph ON["Live · user"]
    P[Onboarding<br/>hard filters] --> Q[Request<br/>text or voice]
    Q --> G2[["AI · parse request<br/>→ fields"]]
    G2 --> CH[Editable chips<br/>user can fix]
    CH --> F{Hard filters<br/>+ max time + not cooked recently<br/>code}
    C --> F
    F --> G3[["AI · rank remaining cards<br/>+ why it fits"]]
    G3 --> K{Reel IDs exist?<br/>code}
    K --> T[Top 3 with X factor]
    T --> D[Recipe view]
    D --> I[Instamart cart · mock]
    D --> S[Steps → reel timestamps]
    D --> Y[Cooked it ✓]
  end
```
Purple boxes (`[[ ]]`) are the only AI calls. Every AI output passes a code
check before the user sees it.

## Happy path, screen by screen
| # | Screen | User does | System does |
|---|---|---|---|
| 1 | **Onboarding** (once) | Picks diet, never-include, allergies, kitchen equipment | Saves as hard filters; editable only in Settings |
| 2 | **Ask** | Types or says a request, or taps a sample: *"Running late, need something quick and cheesy"* · *"Kuch chatpata khana hai, 20 min hain"* · *"Rainy day… comfort food"* · *"Have leftover rice and paneer"* · *"Something new, not too spicy, kids are eating too"* | Parses the request into fields |
| 3 | **Check chips** | Sees `⏱ ~15 min (from "running late") · 🧀 cheesy · 🌶 mild · 🥬 veg`; taps to fix any | Inferred chips are marked as inferred |
| 4 | **Top 3** | Reads each card: dish · **✨ X factor** · "why it fits" (✓ cheesy ✓ 18 min) | Filters by code, ranks by AI, checks IDs |
| 5 | **Recipe** | Sees ingredients with labels (from reel / not shown / ⚠ unclear), toggles have / need | "AI-read from the reel, check the video if unsure" |
| 6 | **Cook** | Missing items → Instamart (mock); steps jump to the reel moment; "watch original @creator" | Creator always credited |
| 7 | **After** | Taps "Cooked it" + "Was this why you saved it? Yes / partly / no" | Hides it for N days; logs the X-factor match |

## Mockup
Earlier screen mockup (cook mode): `.superpowers/brainstorm/.../cook-mode-v1.html`
on Deepti's machine. Recreate here before customer sessions.
