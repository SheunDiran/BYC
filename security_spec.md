# Beyond the Classroom — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Baseline:** Every collection path not explicitly allowed by `firestore.rules` is denied for all reads and writes.
2. **Waitlist PII Isolation:** Ordinary students or unauthenticated visitors can never `get` or `list` `/waitlist_subscribers/{subscriberId}`. Only verified admins (`isAdmin()`) may read, list, update status, or export subscribers.
3. **Waitlist Status & Timestamp Integrity:** Visitor `create` on `/waitlist_subscribers/{subscriberId}` must set `status == 'active'`, enforce `createdAt == request.time` and `updatedAt == request.time`, and reject shadow fields.
4. **Student Profile Ownership & PII Isolation:** Documents in `/student_profiles/{uid}` are readable and writable only by the owning verified user (`isOwner(uid)`) or a verified admin (`isAdmin()`). `uid` and `createdAt` are immutable after creation.
5. **Admin Verification & Anti-Spoofing:** Admin checks require `request.auth != null` AND `request.auth.token.email_verified == true` when matching the bootstrapped admin email (`oluwaseunoyediran641@gmail.com`) or existence of `/admins/$(request.auth.uid)`. No client-supplied `role` or `isAdmin` claim can escalate privileges.
6. **Public Opportunities Integrity:** Only `status == 'published'` opportunity documents may be read/listed publicly. Creating, updating, or deleting opportunities is strictly admin-only.
7. **Public Channel Config Integrity (`/channel_config/{configId}`):** Publicly readable so WhatsApp community/update links and X account details render reliably across static and server hosts, but strictly admin-only (`isAdmin()`) for create/update and immutable against deletion.
8. **Newsletter Subscriber PII Isolation (`/newsletter_subscribers/{subscriberId}`):** Visitors may create a newsletter preference record only with `consent == true` and server timestamps (`request.time`); all `get`, `list`, `update`, and `delete` access is restricted exclusively to verified admins (`isAdmin()`).

## 2. "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Waitlist Read (`GET /waitlist_subscribers/wl-1`):** Must deny PII leakage.
2. **Student Waitlist List Scraping (`LIST /waitlist_subscribers` by signed-in non-admin student):** Must deny.
3. **Waitlist Status Spoof on Create (`POST /waitlist_subscribers/wl-2` with `status: 'converted'`):** Must deny non-active initial state.
4. **Waitlist Ghost Field Injection (`POST /waitlist_subscribers/wl-3` with `isAdmin: true`):** Must deny via `keys().hasOnly(...)`.
5. **Waitlist Backdated Timestamp (`POST /waitlist_subscribers/wl-4` with client ISO date instead of `request.time`):** Must deny.
6. **Waitlist Path ID Poisoning (`POST /waitlist_subscribers/a$b` or >128 char ID):** Must deny via `isValidId()`.
7. **Cross-Student Profile Read (`GET /student_profiles/otherUid` by signed-in student):** Must deny PII access.
8. **Cross-Student Profile List Scraping (`LIST /student_profiles` by non-admin student):** Must deny.
9. **Profile UID Spoofing on Create (`POST /student_profiles/uidA` with `uid: 'uidB'`):** Must deny via `incoming().uid == uid`.
10. **Unbounded Array / Resource Poisoning (`POST /student_profiles/uidA` with 30 interests or 20KB string):** Must deny via size caps.
11. **Non-Admin Privilege Escalation (`POST /admins/uidA` by signed-in non-admin):** Must deny.
12. **Email Spoofing (`GET /waitlist_subscribers` with admin email when `email_verified == false`):** Must deny.
13. **Channel Config Tampering (`PUT /channel_config/public` by unauthenticated or non-admin user):** Must deny unauthorized social/WhatsApp link hijacking.
14. **Newsletter Subscriber PII Scraping (`LIST /newsletter_subscribers` by signed-in non-admin student):** Must deny.
15. **Newsletter Consent Bypass (`POST /newsletter_subscribers/nl-1` with `consent: false`):** Must deny.
16. **Newsletter Ghost Field Injection (`POST /newsletter_subscribers/nl-2` with `verified: true`):** Must deny via `incoming().verified == false` and `keys().hasOnly(...)`.
