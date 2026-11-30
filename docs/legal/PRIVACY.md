# Privacy Notice

**The Kepler Star Map: explorer accounts**
Draft 0.1 for review, 30 November 2026. Not yet in force: accounts exist only in a local test copy.

Items marked **[DECISION]** need the owner's answer before this notice can be published. This draft is not legal
advice; a short review by someone qualified is recommended before accounts go online.

---

## The short version

- **You can play without an account.** Your progress then stays in your own browser, and we never see it.
- **An account is optional.** It keeps your progress safe and lets you continue on another device.
- **We keep as little as we can:** your email (to sign in), an explorer name (what the game shows), a password we
  cannot read, and your game progress. No real name, no address, no phone, no payment details, no advertising,
  no tracking, no selling.
- **You are in charge.** You can download what we hold, change it, or delete your account at any time.

## 1. Who we are

The Kepler Star Map is a free, non-commercial student project. The person responsible for your data (the "data
controller") is **[DECISION: the owner's name or project name, and a contact email for privacy questions]**.

## 2. What we collect, and why

| What | Why we need it | Legal basis (GDPR art. 6) |
|---|---|---|
| Your **email address** | To sign you in, to confirm the account is yours, and to send a password reset when you ask. Never shown in the game, never used for news or marketing. | Contract: running the account you asked for |
| Your **password** | To sign you in. We store only a one-way scrambled version (a bcrypt hash): nobody, including us, can read it. | Contract |
| Your **explorer name** | What the game shows, chosen by you (3 to 20 letters, digits or dashes). Do not use your real name. | Contract |
| Your **game progress**: achievements and easter eggs found and when, systems opened, your predictions, favourite world, motto, outfits and settings | To keep your progress and bring it to your other devices. | Contract |
| **Sign-in records**: when you signed in or saved, and your account's technical identifier | To keep accounts secure (spotting abuse, limiting repeated attempts). | Legitimate interests: security |
| **Agreement record**: which version of the Terms and this notice you accepted, and when | To show what you agreed to. | Legal obligation and legitimate interests |

We do **not** collect your location, contacts, camera, microphone, device identifiers for advertising, or anything
about you from other companies. There is no analytics or advertising code on the site.

## 3. Where it is kept, and who helps us

- Accounts are run on **[DECISION: the hosting provider, e.g. Supabase, and the region, e.g. the EU or the US]**,
  which stores the data for us under a data processing agreement and may not use it for anything else.
- Emails (verification and password resets) are sent through **[DECISION: the email provider]**.
- We share your data with **no one else**, and never sell it. We would only disclose it if the law required us to.
- If the hosting region is outside your country, the transfer is protected by the provider's standard contractual
  clauses. **[DECISION: confirm once the provider and region are chosen]**

## 4. How long we keep it

- While your account exists.
- When you delete your account, your email, password hash, explorer name and progress are deleted at once from
  the live database, and from backups within **[DECISION: e.g. 30] days**.
- An account nobody has signed in to for **[DECISION: e.g. 2 years]** may be deleted after a warning email.
- Security records are kept for **[DECISION: e.g. 90 days]**.

## 5. Your rights

You can, at any time and for free:

- **see** what we hold about you (YOUR ACCOUNT, then DOWNLOAD MY DATA; or ask us);
- **correct** it (a new password from FORGOT PASSWORD; for a new email or explorer name, write to us: these
  are not self-service in the prototype yet);
- **delete** it (YOUR ACCOUNT, then DELETE MY ACCOUNT: immediate, and your browser keeps its own copy of your progress);
- **take it with you** (the download is a plain JSON file);
- **object** to or ask us to **limit** how we use it;
- **complain** to your data protection authority (in the UK, the ICO at ico.org.uk; in the EU, your country's
  authority). We would like the chance to fix it first, so please write to us.

Some places give you extra rights (for example California, under the CCPA). We give everyone the same rights,
wherever they live.

## 6. Children

Accounts are for people aged **[DECISION: 13]** and over. Younger explorers are welcome to play without an
account: nothing about them reaches us. If you believe a child under that age has made an account, tell us and we
will delete it. (In the US, COPPA covers children under 13; in parts of the EU the age of consent for online
services is up to 16, so a parent's agreement may be needed below that age there.)

## 7. Security

Passwords are stored only as bcrypt hashes. The connection to the server is always encrypted (HTTPS). Every player
can read and change only their own records, which the database itself enforces (row-level security). Sign-in links
expire after an hour and work once. Sign-in sessions expire and renew. If something ever went wrong with your data,
we would tell you and the authorities as the law requires (within 72 hours in the UK and EU).

## 8. Your browser

Playing stores your progress in your browser's local storage (`starmap.progress.v1`). If you choose **Remember me**,
a sign-in renewal token is kept there too; otherwise it is forgotten when you close the tab. We use no cookies for
tracking. Clearing your browser's site data removes all of this from your device.

## 9. Changes

If this notice changes in a way that matters, we will show the change when you next sign in and ask you to accept
it again. Older versions stay available in the project's history.

## 10. Contact

**[DECISION: the privacy contact email]**

---

*This notice is adapted from the [Basecamp open-source policies](https://github.com/basecamp/policies) (CC BY 4.0),
and follows the information list of GDPR articles 13 and 14 and the UK ICO's guidance on clear privacy information
for games and children's services (the Children's code, standard 4: transparency).*
