# Web Push operations

Moj Džemat uses one anonymous subscription per browser for obituaries, news,
event reminders and urgent messages. The app owns the schedule, SQLite queue,
recipient selection and delivery. The optional Cloudflare timer only wakes
the existing Fly Machine.

## Privacy and retention

The server stores the push endpoint, browser public key, and authentication secret together in a standard Compact JWE encrypted with AES-256-GCM.
The versioned SHA-256 endpoint hash supports synchronization and deletion. Four boolean choices are stored alongside it.
Application-managed browser storage keeps the last successfully synchronized endpoint hash, its synchronization time, confirmed choices, and at most one hash awaiting cleanup, plus the prompt-display and dismissal state described below. The browser's Push API manages the subscription itself.
The application does not record notification opens, clicks, engagement, or device fingerprints.
Subscription data is removed when the visitor unsubscribes or the push service reports that it is invalid. Expired subscriptions are removed during request-driven maintenance.
Terminal delivery rows become eligible for deletion 30 days after their last update. Request-driven maintenance removes them in batches, so quiet periods can extend retention beyond that cutoff.
Permanent decisions prevent repeat sends per post, banner, date occurrence or event reminder time.
Message bodies are cleared when work ends.

## Visitor behavior

`/obavijesti` is the only page with the notification controls. It explains every
state, including a browser that cannot receive notifications. The footer of each
public page links to it as **Postavke obavijesti**, unless sending is disabled
and the browser has no subscription left to remove.

| Choice                  | Sends                                                    | New visitor | Urgency |
| ----------------------- | -------------------------------------------------------- | ----------- | ------- |
| Smrtovnice              | Published obituaries                                     | On          | High    |
| Novosti iz džemata      | Every other published post, including project news       | On          | Normal  |
| Podsjetnici na događaje | Reminders of important dates and of event times in posts | Off         | Normal  |
| Hitne poruke            | Alerts an editor sends with the announcement banner      | Off         | High    |

High urgency lets the push service wake a phone that is saving its battery.

A short offer beside related content leads to `/obavijesti` with that choice
ticked: obituaries and news in the post archive, obituaries on an obituary,
news on a project, and reminders beside the homepage events and beside an event
time that still has a reminder ahead. Only a visitor who can receive that kind
and does not yet sees the offer. On a new device the offered choice is ticked
alone. On a subscribed one it is added to the existing choices. Nothing changes
until the visitor saves.

The homepage and public post pages may also show a compact prompt with a link
to the settings, after the visitor interacts with the page and keeps it visible
for 15 seconds. The prompt appears at most once per browser session, and
closing it or following its link suppresses it for 30 days.

Someone who subscribed to all posts before the choices existed keeps receiving
all of them, as **Smrtovnice** and **Novosti iz džemata**. The active service
worker advertises support for important dates and urgent messages in the
version 1 handshake. Visitors can choose any combination before enabling.
Editing refreshes the saved choices. Turning everything off unsubscribes. A routine
refresh preserves choices and an opt-out cancels pending work immediately.
Already accepted notifications cannot be recalled.

Permission is requested only after the visitor explicitly chooses to enable
notifications. Unsupported browsers and denied permission produce explanatory
states without affecting reading or navigation. On iPhone and iPad, the visitor
must install and open the PWA from the home screen before Web Push can be enabled.

An enabled subscription is synchronized with the server at most once per 24
hours unless its endpoint changes or the visitor opens settings, saves or retries.
Editing starts after the server returns the current choices. If both the
browser and server fail to unsubscribe, the card offers to retry the opt-out.
If server cleanup fails, the browser retains only
the endpoint hash required to retry cleanup on a later visit. When Web Push is
disabled server-side, an existing local subscription is shown as paused and can
still be removed.

## Generate stable keys

Generate one VAPID pair and keep it stable for the lifetime of existing subscriptions.
Changing the VAPID public key requires visitors to subscribe again.

```sh
npx web-push generate-vapid-keys
```

Generate the primary subscription-encryption key as an unpadded base64url string representing exactly 32 random bytes.

```sh
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

Store all key material as Fly secrets and never commit real values to the repository.
The sender uses the existing `APP_URL` as its VAPID contact subject.

## Optional reminder clock

### How a reminder is sent

```mermaid
sequenceDiagram
    participant Clock as Cloudflare Worker
    participant App as App on the Fly Machine
    participant DB as SQLite
    participant Push as Browser push service
    actor Device as Visitor's device

    Note over Clock: Every 5 minutes, 09:00 to 09:55 and<br/>18:00 to 18:55 Sarajevo time
    Clock->>App: POST /resources/web-push/reminders<br/>with the shared secret
    Note over App: Fly resumes the Machine<br/>if it is suspended
    App->>DB: Find reminders that are due
    loop One transaction per reminder
        App->>DB: Clear its send time, or move<br/>a yearly date to its next year
        App->>DB: Save the notification and<br/>one delivery per reminder subscriber
    end
    loop Each delivery
        App->>Push: Send the encrypted message
        Push-->>App: Accepted
        App->>DB: Mark the delivery as sent
        Push->>Device: Show the reminder
    end
    App->>DB: Record the wake time
    App-->>Clock: 204
```

The Worker holds no schedule of events. It only wakes the app, which decides
what is due. A page visit starts the same search and delivery in the background,
at most once every 30 seconds, but does not record a wake time. A reminder found
an hour or more after its time is recorded as expired and not sent. Failed
deliveries follow the [retry rules](#delivery-behavior).

### Set up the clock

1. Leave Fly auto-stop and auto-start unchanged. Choose a unique Worker name and
   set `APP_URL` in `ops/reminder-clock/wrangler.toml` to the canonical HTTPS
   origin. Redirects fail closed. Keep the app and clock disabled until the
   migration and service worker checks below are complete.
2. Generate a dedicated high-entropy random secret with at least 32 characters.
   Store the same `REMINDER_WAKE_SECRET` in Fly secrets and the Worker secret
   store. Never pass it in a URL or commit it. With an authorized Cloudflare
   account and Wrangler, run the following from `ops/reminder-clock` after
   the application is configured.

   ```sh
   npx wrangler secret put REMINDER_WAKE_SECRET
   npx wrangler deploy
   ```

   The deploy output must list the `schedule`. On a Cloudflare account that has
   never used Workers, the schedule fails with code 10063 because the account
   has no `workers.dev` subdomain. Open **Workers & Pages** in the Cloudflare
   dashboard once to create it, then run `npx wrangler deploy` again. The Worker
   itself needs no public URL, so `workers_dev` stays `false`.

3. The UTC trigger runs every five minutes during hours 07, 08, 16 and 17.
   The Worker sends an empty authenticated POST to
   `/resources/web-push/reminders` only from 09:00 through 09:55 and 18:00
   through 18:55 Sarajevo time. The app uses its own clock. An empty 204
   confirms a completed pass, even with no due work. A 503 indicates a failed
   pass. Subsequent wakes and normal requests resume interrupted work.
4. In an isolated deployment, leave the Machine asleep before both windows.
   Check the Worker's logs in the Cloudflare dashboard, the application's
   `reminder window checked` log and `ReminderClock.lastWakeAt`. A failed wake
   appears in the Worker's logs with its HTTP status. Investigate a missing
   window, repeated 401s, unexpected queue delay or expired reminders.
   Confirm one alert on a controlled device after duplicate wakes, none an hour
   late and correct navigation from a closed and an open app. Include an
   installed iPhone PWA. Monitor Fly usage because timed requests add runtime.
5. To pause reminders, remove the Fly secret and restart the app. Startup
   records the pause and cancels outstanding reminder deliveries. Merely
   stopping the Worker leaves visitor-driven checks active. For rotation,
   suspend the trigger, replace both secrets outside the windows and verify
   a successful wake after resuming. To retire the timer, remove the Fly
   secret and delete the dedicated Worker. Keep the VAPID pair unchanged.

## Initial rollout

Use a disposable audience for the receipt tests. Before production migration,
verify a restore point and a schema-compatible recovery build. Avoid publishing
while sending is disabled because those publication decisions are permanent.

1. Deploy the migration and application code with `WEB_PUSH_ENABLED=false`.
2. Confirm the active `/sw.js` responds to the version 1 Web Push capability handshake.
3. Configure the stable VAPID public key, VAPID private key, and encryption keyring.
4. Enable Web Push only after the current service worker is active on real devices.
5. Subscribe one real device and publish one newly created test post with `Pošalji obavijest` selected.
6. Verify receipt, click-through to the stable post resolver, unsubscribe, and publication while the push endpoint is unavailable.
7. Check the Fly upcoming invoice after rollout and after the first full month.

The feature adds no fixed Fly resource.
Use $4.50 as the manual billing review threshold so the deployment keeps headroom below the desired $5 range.
Do not reduce the Machine to 256 MB without production-like measurement.

## Delivery behavior

Publication and Web Push delivery are separated by a durable database decision marker and delivery rows.
A push-service failure never rolls back or delays a successful post publication.
Normal public requests resume pending work at most once every 30 seconds per process, while a new publication bypasses that cooldown.
Publication and explicit banner alerts start delivery immediately. Scheduled
wakes and ordinary visits resume due work. The retry delays below are earliest
retry times. Posts expire 24 hours after first publication, banners an hour
after activation and reminders an hour after the scheduled time. The sender
checks consent, lease and source before delivery. The clock processes dates
and post events in batches of 100 and schedules another pass if the two-second claim budget
runs out between batches. A missed slot leaves an expired decision without
a delivery or message body. Retries reuse stable topics
and tags. A lost response can leave acceptance uncertain.
The publication transaction snapshots unexpired subscriptions that selected the category into delivery rows with one SQLite `INSERT ... SELECT` statement.
Each run has a 10-second work budget and sends at most 5 requests concurrently.
Every outbound request has a 5-second timeout and is pinned to a DNS address that was verified as public while preserving the original TLS hostname.
The sender uses only the response status and headers, then closes the response without retaining its body.
The sender never follows redirects.

Temporary network failures, timeouts, HTTP 408, HTTP 429, and server errors retry after approximately 1 minute, 5 minutes, 30 minutes, 2 hours, and 12 hours.
A valid `Retry-After` response for HTTP 429 is honored within the applicable deadline.
HTTP 400 and HTTP 413 are permanent delivery failures.
HTTP 401 and HTTP 403 stop the current batch because they usually indicate invalid VAPID configuration.
HTTP 404 and HTTP 410 invalidate the subscription and cancel its other unfinished deliveries.
The application considers `sent` to mean accepted by the push service, not displayed or opened by the visitor.

### Notification and delivery states

One notification records the decision to send. It has one delivery for each
unexpired subscription that chose its category.

A notification:

```mermaid
%%{init: {"flowchart": {"curve": "monotoneY"}}}%%
flowchart TB
    decision{"Decision<br/>to send"}
    decision -->|"sending off or<br/>not requested"| skipped
    decision -->|"no subscribers"| completedAtOnce["completed"]
    decision -->|"deliveries queued"| pending
    decision -->|"reminder found<br/>too late"| expiredAtOnce["expired"]
    pending -->|"every delivery finished"| completed
    pending -->|"no longer valid"| cancelled
    pending -->|"deadline passed"| expired
```

`completed` and `expired` appear twice because a notification can start in either
state or reach it from `pending`. `completed` means that no delivery is left to
send, even if some of them failed.

A pending notification becomes `cancelled` when:

- its post is hidden or deleted. An ordinary edit to the post does not cancel it;
- its banner is replaced, switched off or deleted, or its message changes;
- its important date is deleted, or the date, title or reminder changes;
- its event moves to another day, is removed or loses its reminder. The sender
  notices this at its next attempt;
- reminders are paused, for reminders of dates and events.

A delivery to one device:

```mermaid
%%{init: {"flowchart": {"curve": "monotoneY"}}}%%
flowchart TB
    start(( )) -->|"queued"| pending
    pending -->|"claimed for 30 seconds"| sending
    sending -->|"temporary failure"| retry
    retry -->|"retry delay passed"| sending
    sending -->|"accepted"| sent
    sending -->|"refused or no retries left"| failed
    unfinished["pending, sending or retry"] -->|"deadline passed"| failed
    unfinished -->|"no longer wanted"| cancelled
```

The box "pending, sending or retry" stands for a delivery in any of those three
states:

- It becomes `failed` with the code `expired` when the notification's deadline
  passes, or when the next retry would come after it.
- It becomes `cancelled` when its notification is cancelled, the visitor turns
  the category off or unsubscribes, or the push service reports the subscription
  as gone during another delivery.

A delivery also fails at once when its subscription has expired or is no longer
usable. If the process stops while a delivery is `sending`, a later run can claim
it again after the 30 seconds run out. That claim counts as another attempt.

## Encryption-key rotation

`WEB_PUSH_ENCRYPTION_KEYS` is a comma-separated keyring.
The first key encrypts new writes, and every listed key may decrypt existing subscriptions.

To rotate safely, prepend the new key and retain the old key:

```text
WEB_PUSH_ENCRYPTION_KEYS=new_key,old_key
```

Subscriptions read with an older key are re-encrypted with the primary key during delivery.
Remove an old key only after operational verification confirms that no stored subscription still requires it.
If a key is removed too early, affected subscriptions are treated as invalid and visitors must subscribe again.

## Editorial rules

Only the first publication, including creating a post directly as published, can create a pending notification.
Editing, unpublishing, deleting, or republishing cannot create another notification.
The migration preserves legacy skips, queued work and delivery leases.
See [administration](../product-specs/administration.md#managed-content)
for date and banner choices and [posts](../product-specs/posts.md#event-times)
for reminders of event times.
If Web Push is disabled or the checkbox was not selected at first publication, the permanent decision is recorded as skipped.

## Rollback and incidents

Never roll the migrated database back to a post-only binary. Use a compatible
build or a forward fix. Stop the clock and remove its Fly secret for a date
incident. Missed slots during a recorded pause are skipped on resumption.

Set `WEB_PUSH_ENABLED=false` to stop new subscriptions and outbound sending without removing the unsubscribe endpoint.
Disabled mode still expires overdue work and removes delivery history in bounded batches.
Existing visitors with a local subscription see a paused state and can remove it.
Disable Web Push during any PWA recovery-worker deployment.

For a VAPID incident, keep sending disabled until the stable configured pair is corrected.
For an encryption-key incident, restore the required old key to the keyring before re-enabling delivery.
For an unexpected cost increase, keep Web Push disabled while checking Machine runtime, root filesystem usage, and public egress in Fly Billing.
