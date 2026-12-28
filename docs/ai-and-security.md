# AI capabilities and security boundaries

## Demonstrated

- Native ServiceNow incident summarization.
- Three custom Now Assist skills and subflows for outage communications, estimated restoration time (ETR) and post-incident review (PIR) drafts.
- Three Customer Impact record UI Actions, with final recorded draft interaction and human-review warning.
- A Virtual Agent topic accepting incident number, customer name and service name; restricted known-outage lookup using secure record access.
- The embedded Virtual Agent conversation in the unified frontend was functionally verified in the recorded demo.

![Actual recorded PIR draft and UI actions](../demo/screenshots/04-now-assist-pir-draft.png)

## Safety design

The recovered Virtual Agent script checks the conversation identity against the execution user, rejects guest/system, uses application roles, secure queries and field reads, checks exact customer/service match and rejects ambiguous matches. Failed/unauthorized requests return the same generic response and do not imply that the service is unaffected. In historical restored cases it reports verified timestamps; it explicitly does not claim current service availability or invent an estimated restoration time.

AI-generated communications remain drafts requiring a human review; no automatic publication is represented. Authorized ETR is a separate input, not a prediction or guaranteed promise.

Original supporting scripts, AJAX prototype, UI page, and security checks existed in the build history. An earlier AJAX route was disabled, and the final working record action used a different path. The exact final server-side UI Action scripts and AI skill metadata were not recovered as deployable files; an earlier incomplete AJAX implementation is deliberately not presented as the final production path.

## Implementation scope and security boundaries

- The demonstrated custom Now Assist actions operated on the Customer Impact form; direct generation through the unified AI Assistance page is outside the verified demonstration scope.
- Embedded Virtual Agent functionality was recorded in the development environment. Production security and permanent sandbox authorization are not established by that recording.
- Earlier security and impersonation testing is historical evidence, not independent validation of every final route.
- Incident closure negative and positive isolated ATF tests were reported passed, while wider production guard/exception enforcement remained a separate consideration.
- An instance administrator's broad entitlement is not evidence that ordinary roles have correct access. Do not relax authorization restrictions during any rebuild.

See the [recovered Virtual Agent lookup script](../src/virtual-agent/known-outage-lookup.js) and [historical QA results](../testing/validation-evidence.md).
