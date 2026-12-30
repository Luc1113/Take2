# Email design

Requested and approved by Luca on 2026-12-30: Amazon for sending and for the server, prepaid emails close to cost through Stripe,
no monthly fees, and Firebase billing stays off. There's no deadline.

## Intent

Take 2 writes an email in the admin and sends it to everyone on the mailing list, from their own Take 2 address. They pay
for the emails they use, up front, at cost plus about 25 cents a purchase, so Luca never ends up paying for it.

## What Take 2 sees

A new **Email** tab under Outreach, after Mailing List.

    EMAIL                                              4,857 emails left  [Buy more]

    To        (o) Everyone, 143 people   ( ) Choose people
    Subject   [ January workshop is open                         ]
    Message   [ Hi everyone, ...                                 ]
    Button    [ Sign up ]  opens [ https://take2company.com/...  ]   (optional)

    [Preview]  [Send a test]                                 [Send to 143 people]
    Tests go to connect@take2company.com. Change

    Past emails
    Holiday hours          Dec 18, 2026 · 139 sent · 1 didn't go through · by Ana

**Buy more** opens a window:

    How many emails?
    ( ) 1,000     $0.50
    (o) 5,000     $0.83
    ( ) 10,000    $1.34
    ( ) Custom    [ 25,000 ]   $2.89
                                                     [Check out for $0.83]

- Checkout is Stripe's own page in a new tab, so a half-written email isn't lost. "Emails left" updates when they come back.
- One email to one person uses one. A test uses one too.
- Sending asks first: "Send to 143 people? This uses 143 emails and leaves 4,714. It can't be undone."
- **Choose people** lists the mailing list with a search box and a checkbox each. Send then says "Send to 3 people". (Added by
  Luca on 2026-12-30.)
- The message has bold, italic, underline, font (Arial, Impact), four sizes, three colors, left/center/right and links. Pasted
  formatting that emails don't support is dropped. The server rebuilds the message from known parts. (Added by Luca on 2026-12-30.)
- Signatures are shared by all admins, and any admin can add, change or delete one. Each has a sign-off line, formatted text, and
  optionally the logo beside it with a line between, like the one Take 2 uses in Outlook. Each email picks one or none.
- The half-written email is saved in the browser for each admin. The chosen people aren't, so addresses don't stay behind.
- After a lost connection, sending again never sends twice, even from a new window or after a reload.
- A send with no progress for 45 minutes says "Stopped partway" and offers "Send the rest".
- Without enough left, Send is replaced by "You need 43 more" and Buy more.

## Price

`price in cents = round up((emails x 0.011 + 30 + 25) / 0.956)`

That is Amazon's $0.10 per 1,000 plus a cent for data, Stripe's 30 cents plus up to 4.4% (foreign cards; US cards are 2.9%), and a
25 cent cushion Luca asked for on 2026-12-30. Refunds and disputes aren't covered: Stripe keeps its fee on a refund. Amazon's rate
is the one without a plan. Its plans cost more per email. The server works out the price. The page only shows it.
Custom takes any whole number from 1,000 to 100,000.

## Approaches

- **Prepaid emails at cost, on Luca's accounts (picked by Luca).** Take 2 only ever sees a price and a checkout. It needs
  Stripe and a balance, and the Amazon bill goes to Luca's card, already covered by what they paid.
- Take 2's own Amazon and Google accounts: no store to build, but they'd have to set up and look after both.
- A flat monthly fee: simplest to bill, but it's a profit model, and Luca doesn't want one here.

- Resend: no approval wait, and free up to 1,000 people, but a monthly fee after that. Luca doesn't want monthly costs.

Where the server runs:

- **AWS Lambda (picked by Luca).** The emails need an AWS account anyway, and Firebase stays on its free plan, which stops at its
  limits instead of charging. It needs a Google key to reach the database, and its own check of who is signed in.
- Firebase Cloud Functions: a little less to build, but they need Firebase billing, and then public site traffic could cost money too.

## How it works

The public site is on Vercel (moved from GitHub Pages on 2026-12-30; pushing to `main` publishes it) and the database stays on Firebase's free plan. A new `server/` folder holds AWS Lambda
functions in `us-east-2`, the only region Luca's AWS account can use. Every function the admin calls checks the person's Google sign-in token, then that they are an active
entry in `admins`, the same test `firestore.rules` uses.

The Stripe key, the webhook secret, the unsubscribe secret and the Google key are kept encrypted in AWS Parameter Store. The Google
key belongs to a service account made for this, with access to the database only. Sending needs no key, because the functions
have Amazon's permission directly.

**Future clients** use the same AWS and Stripe accounts. Each gets its own copy of the server from one settings file in
`server/clients/`, so balances, keys and lists never mix.

| Part | Called by | Does |
|---|---|---|
| Web: `/buy` | Admin | Works out the price and opens a Stripe Checkout Session |
| Web: `/stripe` | Stripe | Checks the signature, then adds the emails once the payment is really paid |
| Web: `/test` | Admin | Sends the draft to up to five addresses chosen under "Tests go to". Each uses one email |
| Web: `/send` | Admin | Picks the recipients, takes the emails off the balance, starts the send |
| Web: `/resume` | Admin | Carries on with a send that stopped partway |
| Web: `/unsubscribe` | Recipients | Takes someone off future emails |
| Worker | Queue | Sends to a group of people at a time, within Amazon's speed limit |
| Events | Amazon | Notes bounces and spam complaints. Amazon calls it directly, so it has no public address |

### Database

| Where | Holds | Who can write |
|---|---|---|
| `email/account` | `left` | Functions only |
| `emailPurchases/{Stripe session id}` | emails, price, buyer, time | Functions only |
| `emailSends/{id}` | subject, message, button, sender, status, counts, time | Functions only |
| `emailSettings/tests` | up to five addresses the test button sends to; empty means whoever presses it | Admins |
| `emailSignatures/{id}` | name, sign-off, logo or not, formatted text | Admins |
| `emailSends/{id}/people/{number}` | up to 500 emails, and how far the send has got | Functions only |
| `emailBlocked/{hash of email}` | email, reason, time | Functions only |

Admins can read all of it and visitors none of it. The backup in the danger zone includes it. Deleting the mailing list keeps
`emailBlocked`, so nobody who unsubscribed gets emailed because the list was rebuilt.

### Rules that must hold

- **A payment counts once.** The purchase is saved under Stripe's session id in the same transaction that raises `left`, so a
  repeated notification changes nothing. Both `checkout.session.completed` and `checkout.session.async_payment_succeeded` are
  handled, and only a paid session counts.
- **`left` never goes below zero.** Taking emails off and creating the send are one transaction.
- **Nobody gets the same email twice.** Each group is marked before it goes to Amazon. If one is cut off before Amazon answers,
  it is not sent again. Up to 50 people could miss out, and Past emails says so.
- **Pressing Send twice sends once.** The page makes the send's id, so a repeat finds the first one.
- **Amazon's own limits are checked first.** Nothing is taken off the balance if Amazon hasn't approved the account yet, or if
  the send is bigger than what's left of its daily limit.
- **A big send can't use up the database's free day.** Firebase's free plan allows 50,000 reads and 20,000 writes a day, shared with
  the public site. Progress is saved per group, so 10,000 people take about 1,500 writes at Amazon's usual starting speed.
- **Emails Amazon refuses are given back** when the send finishes. Bounces aren't, because Amazon charges for them.
- **The number they confirmed is the number sent.** If the list changed in the meantime, the server sends nothing and the
  page asks again with the new number.
- Chosen people must be on the mailing list. The server checks, so nobody who unsubscribed can be picked.
- Recipients are one per email address, minus anyone in `emailBlocked`. Someone who unsubscribed and later signs up again is
  back on. Bounces and complaints stay blocked.

### The email

- From `Take 2 <connect@take2company.com>`. This is fixed on the server and doesn't follow the contact email in General,
  because Amazon only sends from an approved domain. Replies go to that inbox.
- Take 2's logo, the message, the optional button, then an unsubscribe link. A plain text version goes with it.
- The unsubscribe link is signed, so it can't be used to remove other people. Opening it shows a button rather than acting
  straight away, because mail scanners open links. The one-click headers Gmail and Yahoo use are included.

## Not in this version

Scheduling, saved groups of people, sending to someone who isn't on the mailing list, images or attachments in the message, open and click tracking, automatic emails such as
new schedule alerts, saved cards, and automatic refunds. A refund made in Stripe doesn't change `left`.

**Postal address:** left out for now, as Luca asked. US law requires one in marketing email, so it needs adding before the first
real send.

## Known risks

- **AWS pauses everything at the spending limit Luca set**, and can start pausing a few days before it. Emails would stop until
  the limit is raised. The functions should stay inside Lambda's free monthly allowance, so this should only happen if
  something goes wrong.
- **The Google key can read and change the whole database**, so it must never be in the repo or the website. It can be replaced
  at any time in the Google console.
- **Anyone can put any address on the mailing list** through the homepage form. Junk addresses use up emails and cause bounces,
  and too many bounces can get sending paused. Bounced addresses are blocked after the first one.

## Setup

Done on 2026-12-30: the AWS account (Paid plan, spending limit, $0.10 per 1,000), `take2company.com` verified, and the request to
email anyone, which is waiting for Amazon. Until it's granted, only verified addresses can be emailed.

Still needed from Luca:

1. **Google:** nothing to pay for. A service account key for `take2-company`, made once.
2. **Stripe:** an account, a key that can only create Checkout Sessions, and the webhook.

Building and testing don't have to wait for these. They can use the Firebase emulators, a Stripe sandbox and a stand-in for Amazon.

## Calls made by the builder

- Editors can buy and send, in line with "editors can do everything except manage users".
- Stripe's fee is part of the price, or every purchase would cost Luca about 30 cents.
- A test uses one email.
- Custom amounts run from 1,000 to 100,000.

## Testing

- Unit tests for the price, recipient list, unsubscribe signature and wording.
- Against the emulators: a repeated payment notification, two sends at once with emails for only one, a send cut off halfway,
  a removed editor calling a function directly, and a visitor trying to write to `email/account`.
- Until launch the server has a test lock: it refuses to email anyone except Luca's address, which is a server setting and not in
  the repo.
- Before launch: one real purchase, and test sends to Luca only.
- The functions go out to AWS and the rules with `firebase deploy`, both before the page that uses them. Nothing is deployed,
  pushed or committed without Luca's OK.
