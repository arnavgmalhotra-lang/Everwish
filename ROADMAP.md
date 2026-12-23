# Wishbough: 100-idea audit and proposed roadmap

Snapshot based on repository and merged work through PR #17, plus the wish constellation and owner-control implementations on this branch. This is a code/documentation audit, not proof that each feature has been tested in a real browser or deployed. The user’s descriptions remain the acceptance criteria; statuses are deliberately conservative.

**Totals: 27 implemented; 38 partial; 35 not yet implemented. 73 ideas still need work.** Proposed plan: **10 phases**, not estimates of duration. A phase may need multiple pull requests.

**Implemented** = core requested functionality exists, subject to testing and limits. **Partial** = related capability exists but misses part of the stated idea. **Not yet** = no meaningful implementation found. Partial ideas count as remaining; this is not a claim that all implemented work is polished.

## Top five priorities

- Custom opening dates (#31): implemented, midnight UTC for scheduled trees.
- Voice wishes (#11): implemented, 30-second recording / 2 MiB upload cap.
- Birthday trees (#21): implemented.
- Wish constellation (#93): implemented as a static, paginated view, subject to real-browser testing.
- Downloadable keepsakes (#78): partial; individual text keepsakes exist, bulk/media export remains for phase 1.

## Proposed remaining phases

1. **Wish constellation and keepsakes** — 2 remaining ideas: #78, #96.
2. **Owner safety, moderation and privacy** — 2 remaining ideas: #76, #80.
3. **Accessibility, comfort and performance** — 8 ideas: #81, #83, #84, #85, #86, #87, #88, #89.
4. **Personalization and visual identity** — 8 ideas: #1, #2, #4, #5, #6, #8, #9, #10.
5. **More occasions and meaningful formats** — 8 ideas: #15, #16, #22, #26, #27, #28, #29, #30.
6. **Opening and reveal experience** — 8 ideas: #33, #34, #35, #36, #37, #38, #39, #40.
7. **Invitations and sharing** — 7 ideas: #61, #62, #63, #64, #65, #66, #70.
8. **Richer collaborative media** — 4 ideas: #13, #20, #94, #98.
9. **Interactive living trees** — 10 ideas: #41, #42, #43, #44, #45, #46, #47, #48, #49, #50.
10. **Return experiences and Wishbough originals** — 16 ideas: #51, #52, #53, #54, #55, #56, #57, #58, #59, #60, #91, #92, #95, #97, #99, #100.

Phases group work for planning, not locked commitments. Phase 1 reflects the requested top-five priorities; phase 2 prioritizes owner safety before growth features. Synchronized reveals, email, collaborative features and media may require extra infrastructure or paid usage; favor free tiers and confirm quotas before building. Security-sensitive features require a review of the current device-token identity model, not just hidden UI.

## Item-by-item audit

| # | Idea | Status | Current state / gap | Phase |
|---:|---|---|---|---:|
| 1 | Tree themes | Partial | Styles and scene presets exist; not the full proposed theme collection. | 4 |
| 2 | Custom backgrounds | Partial | Several fixed scenes exist; beach/bedroom and custom backgrounds do not. | 4 |
| 3 | Tree pets | Implemented | Cat, dog, owl and reindeer companions are selectable. | — |
| 4 | Personalised topper | Partial | Symbol toppers exist; recipient initials are not supported. | 4 |
| 5 | Custom colour palettes | Partial | Preset tree styles exist; arbitrary tree and ornament colours do not. | 4 |
| 6 | Animated lights | Partial | Tree lighting/effects exist; no choice of twinkle, glow or pulse patterns. | 4 |
| 7 | A message on the trunk | Implemented | A public dedication is displayed near the tree. | — |
| 8 | Memory ornaments | Partial | Senders choose decorative ornaments, but not a dedicated shared-memory collection. | 4 |
| 9 | Photo ornaments | Partial | A photo can be attached to a wish; it is not displayed inside the ornament. | 4 |
| 10 | Tree nameplate | Not yet | No personalised wooden or glowing nameplate. | 4 |
| 11 | Voice wishes | Implemented | Record or upload audio; 30-second recording and 2 MiB cap. | — |
| 12 | Photo wishes | Implemented | One JPEG, PNG or WebP photo per wish, up to 1 MiB. | — |
| 13 | Video wishes | Partial | MP4/WebM uploads up to 3 MiB work; no in-app video recording. | 8 |
| 14 | Memory prompts | Implemented | Optional prompts include shared memories and occasion-specific questions. | — |
| 15 | Gratitude wishes | Partial | Thank-you prompts exist; no dedicated gratitude format. | 5 |
| 16 | Future wishes | Partial | Future-focused prompts exist; no dedicated future-wish format. | 5 |
| 17 | Wish reactions | Implemented | The owner can privately react after opening. | — |
| 18 | Reply to a wish | Implemented | Owner can send a private reply, visible to owner and sender. | — |
| 19 | Anonymous compliments | Implemented | Writers may hide their name on a wish. | — |
| 20 | Collaborative wishes | Not yet | One wish is authored by one sender; no shared editing. | 8 |
| 21 | Birthday trees | Implemented | Birthday occasion with a scheduled opening date. | — |
| 22 | Wedding trees | Partial | Generic other occasion can host wishes; no wedding-specific option. | 5 |
| 23 | Graduation trees | Implemented | Graduation occasion with a scheduled opening date. | — |
| 24 | Friendship trees | Implemented | Friendship occasion is available. | — |
| 25 | Anniversary trees | Implemented | Anniversary occasion supports collected wishes and memories. | — |
| 26 | New Year trees | Partial | Generic other occasion works; no dedicated New Year option. | 5 |
| 27 | Farewell trees | Partial | Generic other occasion works; no dedicated farewell option. | 5 |
| 28 | New baby trees | Partial | Generic other occasion works; no dedicated new-baby option. | 5 |
| 29 | Get-well trees | Partial | Generic other occasion works; no dedicated get-well option. | 5 |
| 30 | Just-because trees | Partial | A generic tree can be created; no dedicated just-because option. | 5 |
| 31 | Custom opening date | Implemented | New scheduled trees open at midnight UTC on a chosen date. | — |
| 32 | Countdown screen | Implemented | Scheduled trees show a countdown before opening. | — |
| 33 | Midnight opening animation | Not yet | No specific transition animation at the opening boundary. | 6 |
| 34 | Open one at a time | Partial | Sequential reveal exists; individually wrapped reveal is not implemented. | 6 |
| 35 | Open all wishes | Not yet | No one-click view of all readable wishes. | 6 |
| 36 | Guided reveal | Partial | Sequential wish opening exists; no coordinated music-and-animation experience. | 6 |
| 37 | Surprise opening link | Not yet | No shared synchronized live reveal. | 6 |
| 38 | Opening reminder | Partial | Scheduled trees offer a calendar file; no automatic scheduled push/email delivery. | 6 |
| 39 | Late wishes | Partial | Late contributions work, but the owner cannot choose a policy. | 6 |
| 40 | Revisit the reveal | Partial | Readable wishes can be reopened; no replayable reveal sequence. | 6 |
| 41 | Gesture-controlled decorations | Partial | The demo offers five hand gestures, including adding an ornament; no direct ornament manipulation. | 9 |
| 42 | Pinch-to-place ornaments | Not yet | Pinch zoom exists; pinch-to-place does not. | 9 |
| 43 | Snow globe mode | Partial | A snow-globe scene exists; phone-shake snow interaction does not. | 9 |
| 44 | Day and night cycle | Not yet | No scene change based on visitor local time. | 9 |
| 45 | Fireflies or falling petals | Not yet | No selectable firefly/petal alternative to snow. | 9 |
| 46 | Hidden surprises | Not yet | No interactive hidden objects around the tree. | 9 |
| 47 | Tap-to-ring bells | Not yet | No bell sound on ornament tap. | 9 |
| 48 | Tree-growing animation | Not yet | No growth progression tied to contributions. | 9 |
| 49 | Ambient soundscapes | Partial | Background music is available; selectable environmental soundscapes are not. | 9 |
| 50 | Calm mode | Partial | Some effects respect OS reduced motion; no single movement/sound/effects switch. | 9 |
| 51 | Daily kindness prompt | Not yet | No daily kindness prompt. | 10 |
| 52 | A week of wishes | Not yet | No seven-day scheduled reveal. | 10 |
| 53 | Shared memory calendar | Not yet | No collaborative memory calendar. | 10 |
| 54 | Wish streaks | Not yet | No kindness streak tracking. | 10 |
| 55 | Seasonal activities | Not yet | No recurring seasonal activity program. | 10 |
| 56 | Friendship questions | Not yet | No paired friendship-question activity. | 10 |
| 57 | A gratitude jar | Not yet | No gratitude-jar collection. | 10 |
| 58 | Monthly reflection | Not yet | No monthly personal reflection feature. | 10 |
| 59 | Time capsule | Partial | Scheduled private wishes can be approximated with a tree; no dedicated personal capsule. | 10 |
| 60 | Year-in-review tree | Not yet | No structured monthly-memory tree. | 10 |
| 61 | Beautiful link previews | Partial | Open Graph title and description exist; no tree-themed preview image. | 7 |
| 62 | QR codes | Not yet | No tree QR code generator. | 7 |
| 63 | Printable invitations | Not yet | No printable card with link and QR code. | 7 |
| 64 | WhatsApp sharing | Partial | Native sharing/copy can be used; no dedicated WhatsApp action. | 7 |
| 65 | Instagram story cards | Not yet | No generated vertical story image. | 7 |
| 66 | Email invitations | Not yet | No email-invitation delivery integration. | 7 |
| 67 | Custom invitation text | Implemented | Editable invitation text with native share and copy. | — |
| 68 | Group links | Implemented | A tree link can be shared with a class, family or group. | — |
| 69 | Contribution counter | Implemented | Tree page displays the number of wishes. | — |
| 70 | Tree preview before sharing | Partial | The tree page is visible before sharing; no dedicated visitor-preview mode. | 7 |
| 71 | Private trees | Implemented | Optional passcode with a lock screen; unlock remembered per browser; wrong guesses are rate-limited. | — |
| 72 | Approve wishes | Implemented | Owner review queue; a wish waiting for approval is visible only to its sender and the owner. | — |
| 73 | Report a wish | Implemented | Report form on wishes, including sealed ones; the admin console lists reports with dismiss and delete-wish actions. | — |
| 74 | Delete a wish | Implemented | The owner or the sender can delete a wish and its attachments. | — |
| 75 | Pause contributions | Implemented | Owner pause setting; the hang button explains why it is disabled. | — |
| 76 | Limit contributors | Partial | The owner can cap the total number of wishes; there is no separate cap on the number of contributors beyond one wish per device. | 2 |
| 77 | Choose visibility | Implemented | The owner can hide sender names from visitors and hide the wish count, which also keeps the tree off the leaderboard. | — |
| 78 | Download wishes | Partial | The owner can export tree data as JSON and a text keepsake book; attachments are not included. | 1 |
| 79 | Delete a tree and its data | Implemented | Owner self-service deletion with confirmation, removing wishes, attachments and reports; the admin can still delete trees. | — |
| 80 | Privacy dashboard | Partial | A privacy notice dialog and a Manage tree panel with all privacy settings exist; there is no separate dashboard page. | 2 |
| 81 | Screen-reader descriptions | Partial | Some descriptions, labels and dialog support exist; full audit and coverage are needed. | 3 |
| 82 | Keyboard controls | Implemented | 3D view buttons provide keyboard turn, tilt, zoom and reset. | — |
| 83 | Larger-text mode | Not yet | No dedicated text-size setting. | 3 |
| 84 | High-contrast theme | Partial | Light/dark themes exist; no audited high-contrast theme. | 3 |
| 85 | Reduced-motion setting | Partial | Some effects respect OS preference; no complete site-wide in-app setting. | 3 |
| 86 | Captions for voice wishes | Partial | Manual written transcripts exist; no synchronized or automatic captions. | 3 |
| 87 | More languages | Not yet | No language selector or localization system. | 3 |
| 88 | Mobile camera guidance | Partial | Instructions and error help exist; no visual hand-position guide. | 3 |
| 89 | Low-data mode | Partial | 2D view and manual media loading help; no unified low-data mode. | 3 |
| 90 | Simple tree view | Implemented | An illustration view and WebGL fallback are available. | — |
| 91 | A Wishbough mascot | Not yet | No guiding mascot. | 10 |
| 92 | Branch notes | Not yet | No shared branch-note feature. | 10 |
| 93 | Wish constellation | Implemented | Paginated connected-star view; wish privacy and opening rules remain unchanged. | — |
| 94 | Memory map | Not yet | No opt-in location-based wish map. | 8 |
| 95 | The kindness garden | Not yet | No growing-flower alternative to ornaments. | 10 |
| 96 | Wishbough postcards | Not yet | No downloadable digital postcard. | 1 |
| 97 | A letter from your future self | Not yet | No dedicated scheduled personal-letter feature. | 10 |
| 98 | Shared playlist | Not yet | No collaborative song suggestion feature. | 8 |
| 99 | Generations tree | Not yet | No dedicated multi-generation family story experience. | 10 |
| 100 | A “why this matters” page | Not yet | No dedicated product-story page. | 10 |

## Important current constraints

- Scheduled dates are 00:00 UTC; legacy trees retain legacy opening behavior.
- Render requires Upstash for durable tree data and media; storage, request and bandwidth limits apply. Media attachments are excluded from admin JSON backups.
- Voice recordings require microphone permission and HTTPS; video is upload-only. Manual transcripts are not synchronized captions.
- Identity and ownership rely on the browser/device token; no account recovery is provided.
- Real-device gesture, mobile, accessibility, media playback and live Upstash testing remain necessary.
