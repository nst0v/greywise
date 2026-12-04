# Launch gate: legal review required

**Do not open public registration, real payments or public uploads until a qualified lawyer has reviewed every legal document and the actual service in every target country.** These texts are working drafts, not a legal opinion, and `[LEGAL_ENTITY]`, `[LEGAL_CONTACT]` and `[STORAGE_LOCATION]` are unresolved placeholders. Russian and Ukrainian interface languages do not establish the operator's jurisdiction or the users' countries.

Owner configuration lives in `src/config/portal.ts`: operator/contact/storage placeholders, explicit target countries, minimum/adult ages, consent versions, support resources, optional analytics switch, copyright intake and retention windows. Edit the corresponding CMS Pages in both languages and increment their document version when their meaning changes. Changing config does not retroactively rewrite an artist-edited legal document; review that copy as part of the change. The seed upgrades only fingerprint-matched original drafts and never overwrites reviewed or edited copy.

- [ ] Identify the operator, registered address and working contact. Confirm every country where users live or are actively targeted, hosting countries and sub-processors; record which law applies to each operation.
- [ ] Review each country's personal data law: lawful basis, separate valid consents, withdrawal, children's/parental consent, sensitive identity data, storage/localization, international transfers, retention, breaches and notification. Avoid collecting orientation or identity documents as a routine verification step.
- [ ] Set a process and deadlines for access, correction, erasure, portability and objections. Test account export, deletion grace, anonymization and exceptions for financial/legal holds. Identify who answers requests and how identity is verified without excessive data collection.
- [ ] Assess liability for user-generated content, notice-and-action/takedown duties, reasons given to affected users, appeals and independent review. Publish escalation and emergency procedures. Confirm which cases require preservation or reporting and restrict access to that evidence.
- [ ] Obtain rights for music, compositions, recordings, photographs and performances; define fan-upload licenses and permissions, including minors' images and third-party people. Review a repeat-infringer policy where applicable.
- [ ] Finalize copyright notices and counter-notices per applicable law, required declarations, service addresses, designated agents, response deadlines and court escalation. Configure the manual review deadline in each case. The generic intake form is not a completed DMCA or equivalent statutory procedure.
- [ ] Review content restrictions in each target country for the portal's actual topics and audience, including LGBTQ+ topics, harassment, private-data disclosure, political/religious restrictions and music/video classification. Document lawful moderation obligations and their conflict with the safe-space policy before launch; never imply that identity alone is misconduct.
- [ ] Confirm age limits, age marking, parental authorization, age assurance and advertising/purchase restrictions. Product defaults of 16/18 are provisional. Confirm that adult-only content cannot reach minors through thumbnails, search, shared links or API reads.
- [ ] Review payment provider eligibility, recurring billing consent, cancellation/refunds, consumer rights, currencies, receipts, tax and fiscal duties for every seller/customer jurisdiction. Payments remain TEST-only until this is complete.
- [ ] Check platform/intermediary registration or notification duties, local representatives, regulator contacts and any required transparency reports. Do not assume the site's size exempts it.
- [ ] Verify consent before enabling any analytics provider. Inventory cookies and storage keys, purposes, lifetimes and recipients. The current build contains no analytics transport; a consent preference alone sends nothing.
- [ ] Approve the seven-day pending-upload and 90-day raw-webhook retention defaults. Establish lawful exceptions and prove deletion from private object storage, logs and backups. Determine financial-record retention separately.
- [ ] Choose trusted support resources for each country and locale; verify contact accuracy and hours. Empty `portal.legal.supportResources` intentionally displays a placeholder, not a fictitious crisis contact. Staff must know how to respond to threats and distress.
- [ ] Review the mobile moderation workflow, access roles, private-data view logs and second-moderator appeals. Assign at least two people; a sole moderator's own appeal stays pending until an independent reviewer is available.
- [ ] Replace placeholders in all locales, mark reviewed CMS pages accordingly, publish final contact details and retain a signed approval record with the document versions and review date.

## Documents and manual copyright workflow

Seed with `pnpm db:seed`. Pages: `/ru/legal/privacy`, `/ru/legal/terms`, `/ru/rules`, `/ru/legal/cookies`, `/ru/legal/copyright`, `/ru/legal/age`; replace `/ru` with `/uk`. Help is at `/ru/help` and `/uk/help`. All seeded legal pages prominently identify themselves as awaiting lawyer review.

The copyright form accepts a notice or a counter-notice, stores a random case reference and validates contact/signature declarations. Only the artist/admin can inspect private claimant details in `/admin/collections/copyrightNotices`. Intake never automatically removes or restores content. A reviewer verifies authority and ownership, contacts the author privately with the reference, sets a jurisdiction-specific deadline and records the decision plus notification timestamps. A counter-notice links to the original case and enters `counterPending`; staff must check it and manually apply any content decision. Never forward a claimant's private data without a reviewed legal basis. The form does not fetch submitted URLs.

## Primary references checked on 2026-12-04

These identify topics for counsel; they do not establish that a particular regime applies to this portal.

- [European Commission: information for individuals](https://commission.europa.eu/law/law-topic/data-protection/information-individuals_en) explains individual data rights, consent and additional protections for children.
- [GDPR consolidated text on EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/) supplies the underlying EU rules, including territorial scope, legal bases, children's consent and data subject rights.
- [European Commission: Digital Services Act questions and answers](https://digital-strategy.ec.europa.eu/en/faqs/digital-services-act-questions-and-answers) describes intermediary obligations and minors' protections.
- [European Commission: notice-and-action mechanism](https://digital-strategy.ec.europa.eu/en/policies/dsa-notice-and-action-mechanism) explains reporting allegedly illegal content under the DSA.
- [U.S. Copyright Office: section 512 resources](https://www.copyright.gov/512/) describes U.S. notice/counter-notice and safe-harbor requirements. Do not apply U.S. restoration deadlines globally or claim safe-harbor eligibility from this form alone.
