import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ============================================================================
// 1. MASTER CHECKLIST DATA (5 Phases, 16 Departments, 381 Items)
// ============================================================================
const PHASES = {
  1: { id: 1, title: 'Phase 1: Foundation and approvals', timeframe: 'Dec - Jan' },
  2: { id: 2, title: 'Phase 2: Build and readiness', timeframe: 'Jan - Feb' },
  3: { id: 3, title: 'Phase 3: Pre-launch, teaser and final checks', timeframe: 'Feb - early Mar' },
  4: { id: 4, title: 'Phase 4: Launch event and launch week', timeframe: 'March' },
  5: { id: 5, title: 'Phase 5: Post-launch and sustain', timeframe: '30 - 90 days after launch' },
};

const DEPARTMENTS = [
  {
    id: 'gov',
    name: 'Launch Governance and Management',
    items: `1|Fix launch date and master launch timeline (backward plan from March event)
1|Form launch core committee and set weekly review cadence
1|Approve launch offer, early-bird pricing, discount authority
1|Assured rental scheme - finalize
1|Discount policy
2|Brief sales, CRM, finance, legal, site, customer-care teams
1|Confirm escalation matrix and decision-makers
2|Approve final budget, creative, media plan, inventory release
3|Formal go/no-go meeting
3|Contingency plan for launch day (power, internet, crowd, payment failure)
4|Evening review: leads, visits, bookings, issues, next-day actions
4|Weekly project-launch review with all functions
5|30-day launch retrospective and learnings report`,
    add: `1|Name a single launch owner and publish a RACI chart (who is responsible, accountable, consulted, informed) for every department
1|Define launch KPIs and targets: leads, site visits, EOIs, bookings, cost per booking, NPS
1|Create a master risk register with owners and mitigation actions
2|Weekly cross-department dependency tracker (blockers, owners, due dates)
3|Soft launch / friends-and-family trial run with written feedback
3|Go/no-go sign-off sheet signed by every department head
4|Launch war-room with named decision-makers on duty each day
5|Publish launch scorecard versus KPIs to management
5|Handover plan: launch team to business-as-usual sales and customer-care routines`,
  },
  {
    id: 'leg',
    name: 'Legal and RERA',
    items: `1|Confirm land title, encumbrance status, legal opinion
1|File RERA registration with required disclosures
2|Legal sign-off on pricing, area, specifications, claims
2|Prepare booking form, KYC checklist, agreement, refund process
2|Draft maintenance agreement
2|Agreement to sale - draft and approve
2|Review contracts with agencies and vendors (valet, housekeeping, event, advertising)
2|Prepare allotment letter and sale-document formats
3|Confirm RERA registration received
3|Verify RERA number on all public assets
2|Verify approved plans, timeline, amenities, disclosures
3|Legal review of all ads, brochures, web, WhatsApp, social posts
3|Confirm data consent, privacy, opt-in process
3|Approve disclaimers and T&Cs for ads, brochure and website
3|Final audit: RERA number, price list, inventory, payment plan
5|Set RERA quarterly-update and compliance calendar`,
    add: `1|Appoint panel lawyer and agree a turnaround time for document and ad reviews
2|Plain-language refund and cancellation policy aligned to RERA, shared with customers up front
2|One-page summary of key agreement terms for customers (in English and Hindi)
2|NRI booking process: FEMA rules, power of attorney, remote KYC
3|Disclaimer wording for sample flat and renders ("indicative; actual may vary")
3|Legal desk or on-call lawyer at the experience centre on launch days
4|Daily log of any exceptions to standard terms, approved by authorised person
5|Keep RERA project page, QR code and quarterly updates current`,
  },
  {
    id: 'apr',
    name: 'Statutory Approvals and Permissions',
    items: `1|Confirm land use, zoning, FSI/TCO, development rights
1|Obtain building-plan sanction and commencement certificate
1|Obtain NOCs: fire, environment, airport, traffic, utility
3|Obtain permissions for outdoor media (unipoles, hoardings, signages) from local authority
2|Experience centre: fire-safety and occupancy clearance
3|Permissions for events (Bhumi Pujan, launch event): police, fire, sound as applicable`,
    add: `1|Approvals tracker: authority, application date, status, expected date, owner
2|Crowd-capacity and parking approval for the experience centre
2|Electrical safety certificate for the experience centre (and lift/DG if applicable)
3|Police intimation and traffic marshals for launch event
3|Fire-safety confirmation from the event hotel / venue
3|FSSAI licence check for kitchen and food vendors
5|Renew or extend temporary permissions for hoardings and signage`,
  },
  {
    id: 'prd',
    name: 'Product, Design and Sample Experience',
    items: `1|Finalize master plan, unit mix, configurations, amenities
1|Finalize floor plans, unit plans, specifications, exclusions
2|Prepare floor plans, 3D renders, walkthrough, drone footage
2|VR of the project
2|Project (scale) model
2|Material gallery with list of items displayed
2|Tablets for lights management at studio apartment
2|Complete sample flat / studio apartment: build and furnishing`,
    add: `2|Sample flat sensory design: lighting scene, soft fragrance, background music, comfortable temperature
2|Room-by-room talking points for the host (what to highlight in each space)
2|Virtual tour on the website for outstation and NRI buyers
2|Videos or mock-ups for amenities not yet built
2|Touch-and-feel specification wall (tiles, fittings, paint, flooring samples)
3|Shoe covers, slippers and hygiene kit at sample flat entrance
3|Accessibility along the walkthrough: ramp, seating spots, handrails
3|Daily sample-flat touch-up checklist (fresh flowers, cleaning, bulbs, devices charged)
5|Collect feedback on sample flat to refine design and talking points`,
  },
  {
    id: 'fin',
    name: 'Finance, Pricing and Banking',
    items: `1|Approve base price, floor rise, PLC, parking, taxes
1|Approve payment plans, booking amount, cancellation terms
2|Finalize maintenance, water and gas charges
1|Launch budget tracker: vendor-wise PO, advance, payment status
2|Banks' project approval for retail home loans
2|Apartment insurance - tie-up with Tata
2|Define GST / TDS handling and receipt formats for bookings
2|Confirm escrow account and collection process
2|Banker arrangement for customer loans (tie-ups / loan desk)
3|Test payment gateway, receipts, reconciliation, refunds
5|Review collections, bounced payments, escrow compliance`,
    add: `2|Loan eligibility check at the experience centre with partner bank officers
2|Cost-sheet generator showing taxes, stamp duty and registration estimate
3|Payment options with a fallback for each: UPI, card, cheque, RTGS
3|Cash-handling and compliance SOP (cash limits, PAN, receipts)
3|Digital receipt via WhatsApp / email within minutes of payment
4|Daily collection and escrow reconciliation
5|Track refund turnaround time against promised SLA
5|Budget versus actual report: marketing, events, operations, gifting`,
  },
  {
    id: 'mkt',
    name: 'Marketing, Brand and Events',
    items: `1|Competitor, customer and pricing research
1|Define target segments and buyer personas
1|Finalize positioning, USPs and messaging
1|Approve project name, brand identity, visual direction
1|Study of other builders' ads: media planning by type and language
2|Prepare brochure, e-brochure, sales deck
2|Design of creatives at head office (outdoor, print, digital)
2|Maintenance literature (brochure / handout)
1|Bhaskar advertising agency - finalize for all print ads
1|FM ads agency - finalize
1|Event management agency for March event - finalize
1|Hotel Anantara - book for event
2|Brochure agency - finalize samples (page GSM, A4 landscape or portrait)
2|Application form, envelopes and letterheads
1|Advertising - target areas
1|Advertising - means / media mix
2|Brand guidelines and logo kit for all agencies and partners
3|PR plan: press release, media kit, journalist invites
2|Project signages and way-finding to site
2|Display screens (outdoor / experience centre)
2|Experience centre name board
2|Backlit signage at experience centre
2|Google review card, feedback form with Amazon voucher of Rs 500
2|Guest gifting, Stage 1 (site visit): brochure, price list, carry / jute bag, thank-you card, planter
2|Branded gift items for kids (colours, colouring book, soft toys)
2|Branded gift items for female guests (cosmetics from Nykaa / Sugar / L'Oreal)
2|Branded gift items for male guests (grooming kit, leather items, wallet, perfume)
2|Company note pad for rough work
3|Start organic content: location, lifestyle, amenities, construction
3|Unipoles from Jagatpura flyover to project site
3|Hoardings on approach roads and city locations
3|Flags
4|Guest gifting, Stage 2 (EOI): cake cutting, bell-ring ceremony, photography
4|Bhumi Pujan with event
4|Hoarding on site, queue management brass chain and red carpet
3|Launch event: guest list, invitations and run-of-show
4|Guest gifting, Stage 3 (booking converted): pen, bag, booking gift, leather document file cover, Instagram testimonial, collar mic, colour-print photo frame
3|Launch event rehearsal and vendor coordination
4|Publish launch creatives, WhatsApp, SMS, email
4|Conduct launch event/webinar/virtual tour/gallery opening
4|Monitor cost per lead, visit and booking; reallocate budget to best-performing channels
5|Post-launch content: event highlights, first-booking stories, testimonials`,
    add: `1|Launch budget split by channel (outdoor, print, FM, digital, events, gifting) with spending caps
2|Brochure, ads and signage in Hindi and English (local-language versions)
2|One-page customer FAQ and objection-handling booklet
2|Project brand film and short walkthrough video
3|Invite-only preview for VIPs, existing customers and investors
3|Event: guest registration, QR entry passes, seating plan
3|Event: backup plan for weather, power and sound failure
4|Event: welcome desk, hostesses, valet and VIP lounge
4|Event: emcee script, speaker line-up, short project presentation, AV tech rehearsal
4|Event: photo/video team and same-day highlights reel for social media
4|Referral programme for first buyers ("refer and earn")
5|Thank-you message with photos to all attendees within 24 hours
5|Marketing ROI report by channel: cost per lead, per visit, per booking`,
  },
  {
    id: 'dig',
    name: 'Digital and Performance Marketing',
    items: `2|Build microsite/landing page with enquiry & WhatsApp forms
2|Prepare social creatives, reels, countdown posts
2|Prepare Google, Meta, portal, influencer campaign plan
2|Google location (Maps / Business Profile) for experience centre and project
2|Digital marketing campaigns (set-up and Zoho linking)
2|Project website (integrated with Zoho)
2|Emailer - design and content
2|Set up ad accounts, billing, tracking pixels, UTM and call tracking
3|Release teaser campaign
3|Launch landing page and enquiry form
3|Start awareness ads to defined audiences
4|Activate approved campaigns and landing pages
4|Run retargeting for visitors and unconverted leads`,
    add: `2|WhatsApp click-to-chat and call buttons on every ad and page
2|Website speed, mobile and form test before ads go live
2|Auto-reply for after-hours enquiries (WhatsApp / chatbot) promising a call-back time
3|Google Business Profile: photos, directions, opening hours, review-request plan
3|Local influencer and community collaboration shortlist with content guidelines
4|Daily dashboard: ad spend, cost per lead, lead quality by campaign
4|Brand-name protection ads so competitors do not capture searches for the project name
5|A/B test creatives and landing pages; keep winners
5|SEO: project pages, local-area keywords, blog and FAQs`,
  },
  {
    id: 'crm',
    name: 'CRM and Technology (Zoho)',
    items: `2|Configure unit-hold, booking-lock, cancellation rules
2|Unit numbering with unique Customer ID (Zoho)
2|Prepare WhatsApp, SMS, email templates and call scripts
2|Create lead-capture forms and connect to CRM
2|Configure lead stages and sales pipeline
2|Configure lead assignment, scoring, duplicate detection, follow-ups
2|Create dashboards: leads, visits, bookings, inventory, ROI
2|Zoho: application form / document
2|Zoho: price master
2|Zoho: maintenance charges
2|Zoho: PLC charges
2|Zoho: water charges
2|Zoho: gas charges
2|Zoho: tentative cost sheet
2|Centralised database of existing customers, employees, suppliers and contractors
2|Get WhatsApp Business templates approved
3|Test booking, unit lock, receipt entry, inventory update
2|Create partner-wise tracking links, QR codes, lead sources
2|Tablets for sales team / visitors - finalize Samsung or Lenovo
3|Create CRM user roles and train all users (sales, partners, finance)
3|Invite existing customers, employees, investors, referrals
3|Run WhatsApp/SMS/email nurture journeys
3|Bulk SMS and emailers to the centralised database
3|Test lead capture from every source
3|Test assignment, follow-up, site visit, booking, unit lock
3|Confirm daily reporting format and review timings
3|Launch-week support plan: CRM, website and payment uptime, backup, helpline
4|Update inventory and booking dashboard hourly
4|Run nurture campaigns for warm and cold leads
5|Weekly CRM data clean-up (duplicates, missing fields, stale leads)`,
    add: `2|Role-based access, data backup and access-log audit
2|Mobile CRM access for sales team and host desk
2|Offline booking form and paper fallback if CRM or internet is down
3|Visitor check-in by QR / tablet capturing consent, family size and preferences
3|Auto thank-you WhatsApp within an hour of every site visit
3|Birthday, anniversary and festival greeting automation
4|SLA alerts: lead not contacted within 5 / 15 minutes escalates to manager
5|Customer 360 view: calls, visits, documents, payments, feedback in one record
5|Lost-lead reason capture and win-back campaign`,
  },
  {
    id: 'sal',
    name: 'Sales and Inventory',
    items: `2|Validate carpet/saleable area, loading, parking, PLC
2|Create unit-wise inventory master
2|Define inventory-release strategy by phase
2|Parking chart (unit-wise parking allocation)
1|Finalize sales organization and role-wise targets
2|Assign leads, inventory, territories to executives
2|Prepare pitch, objection handling, competitor comparison, FAQ
3|Train sales team on project, pricing, RERA, payment plans
2|Training PPT for sales team
3|Sales kit for male team (grooming kit, perfume, deo, mouth freshener, comb, nail cutter, shoes etc.)
3|Sales kit for female team (grooming kit, perfume, deo, mouth freshener, lipstick, nail paint, shoes)
2|Define EOI process: form, token amount, priority / allotment rules
2|Customer journey and sales-gallery script, from arrival to booking
2|Set site-visit slots, queue and walk-in handling
3|Start lead qualification and site-visit scheduling
4|Daily review of lead quality, duplicates, response time
3|Verify sample flat, sales gallery, branding, customer journey
4|Activate inventory and launch offer in CRM
4|Begin lead assignment and first-response follow-up
4|Schedule and conduct site visits
4|Capture bookings, KYC, receipts, unit allocation
4|Review daily lead volume, source quality, response time
4|Review site-visit completion and conversion
5|Review inventory movement, ageing, slow-moving units
5|Review customer objections; update pitch and FAQ
5|Collect customer feedback on site visit and booking experience`,
    add: `2|Needs-analysis sheet for first visit: budget, family size, loan need, timeline, preferences
2|Honest one-page competitor comparison
2|Referral / loyalty benefit rules for existing customers
3|Role-play practice with scoring by trainer or mystery shopper
3|Sales etiquette standard: greeting within 30 seconds, dress code, no-pressure approach
3|Mystery-shopper audit of the full visit before launch
4|Follow-up cadence after every visit: 24 hours, day 3, day 7, day 15, day 30
4|Waitlist and alternate-unit suggestions when a preferred unit is sold
4|Senior management on the floor during peak hours to greet VIP buyers
4|Visit-to-booking funnel tracked per executive
5|Weekly sales coaching using visit feedback and call recordings`,
  },
  {
    id: 'cp',
    name: 'Channel Partners',
    items: `1|Channel-partner scheme percentage (commission slabs)
2|Finalize channel-partner list and agreements
3|Train channel partners on project and compliance
2|Define partner lead SLA, follow-up and commission payout SOP
2|Channel-partner onboarding process
2|Channel-partner training module
2|Certificate of association for channel partners
3|CRM access for channel partners
2|Product manual for channel partners
2|Verify RERA registration and KYC of every channel partner
3|Channel-partner pre-launch briefing
3|Gift hamper for channel partners
5|Review channel-partner lead quality and bookings
5|Monthly commission payout and reconciliation cycle`,
    add: `2|Lead-registration and lead-ownership conflict rules in the partner agreement
3|Dedicated partner desk or lounge at the experience centre
3|Partner-led visits get the same hospitality standard as direct visits
4|WhatsApp group and daily lead-status update for partners
4|Launch-week partner incentive and leaderboard
5|Partner feedback survey and improvement actions`,
  },
  {
    id: 'ops',
    name: 'Experience Centre Operations and Hospitality',
    items: `2|Under-pass cleaning
2|Street marking
2|Concave mirror at under-pass
2|Creative gates and walls
2|Guard room with guard
2|Valet parking setup
1|Valet parking agency - finalize
2|Car-washing area
1|Car-washing agency - finalize
2|Nanny (child-care) staff through agency
2|Receptionist - hire / assign
2|Reception computer system
1|Housekeeping agency - finalize
2|Office boy / pantry attendant
2|CCTV at experience centre and site
2|Kitchen and dining menu (snacks / drinks / meals)
2|Audio-visual room: screen and audio system, with agency
2|Meeting pod and items inside it
2|Door bell for meeting pod
2|Axio-branded cutlery set (cup, tea coaster, spoon etc.)
1|Agency for recruiting foreign staff for serving
2|Branded car kit after car wash (car perfume, pillow, car purifier, key chain, premium-look item, hand sanitiser)
2|Uniform agency and uniforms: sales, front office, housekeeping, serving, kitchen, back office, guard, nanny
2|Kids play zone and equipment
1|Pest-control agency (Rentokil)
2|Taxi service for site visits
2|Power backup, primary and backup internet, AC and lighting at experience centre
3|First-aid kit, fire extinguishers and emergency-exit signage
3|Parking and traffic plan for launch-day crowd
3|Dry run of full guest journey with valet, reception, hospitality and security
3|Stock check: gifts, brochures, price lists, food and beverage, consumables
4|Daily opening checklist: housekeeping, security, hospitality, equipment
4|Special festival food menus with decoration (Diwali, dal-baati, Teej, ghevar, Makar Sankranti / kites, feeni sweets)
5|Weekly vendor performance review (valet, housekeeping, car wash, hospitality)`,
    add: `2|Signature welcome: cold towel or welcome drink, traditional Rajasthani greeting at the entrance
2|Reserved pick-up, wheelchair and buggy for senior citizens and differently-abled guests
2|Washrooms: hourly cleaning log, fragrance, hand wash, sanitiser, sanitary and baby-care supplies
2|Feeding and baby-care corner with changing table
2|Comfortable waiting lounge with shade / AC, token display and expected wait time
2|Drinking-water stations, phone charging points and free Wi-Fi
2|Menu with Jain, vegetarian, diabetic-friendly options and allergen labels
2|Bilingual signage (Hindi and English) and clear wayfinding from the main road
2|Quiet / prayer corner and lost-and-found desk
2|Gate greeter with the day's appointment list so guests are welcomed by name
2|Construction-site visit safety kit: helmets, shoe covers, marked safe path, guide
3|Staff hospitality training: etiquette, grooming, communication, handling difficult situations
3|Emergency drills: fire evacuation, medical emergency, crowd control
3|Tie-up with a nearby hospital and ambulance
3|Food quantity planning by expected footfall; hygiene and wastage control
4|Hourly cleanliness and washroom audit during open hours
4|Peak-hour queue plan: pre-booked slots first, tokens, extra staff on floor
4|Hot-weather and rain readiness: shade, umbrellas, cooling, anti-slip mats
4|Photo corner / selfie spot with project branding
4|Shuttle between experience centre and construction site
5|Monthly mystery-guest audit of hospitality standards
5|Vendor and guest feedback review for food, valet, housekeeping`,
  },
  {
    id: 'cc',
    name: 'Customer Care',
    items: `2|Set up helpline / WhatsApp support and query log with response SLA
2|Prepare grievance-redressal SOP and customer FAQs
2|Confirm grievance-redressal process
4|Post-booking onboarding: welcome call, documents, payment reminders
4|Collect feedback / NPS from first visitors and buyers`,
    add: `2|Call and chat script library with tone-of-voice guide
2|Ticketing with categories, response SLA and escalation levels
3|Missed-call rule: call back within 15 minutes
4|Welcome kit for booked customers
5|Monthly NPS dashboard; call every detractor to close the loop
5|Early-buyer advisory circle that meets quarterly`,
  },
  {
    id: 'cx',
    name: 'Customer Experience and Site-Visit Journey',
    items: ``,
    add: `1|Map the end-to-end journey: enquiry, first call, site visit, EOI, booking, agreement, loan, handover
1|Set service standards for every touchpoint (e.g. greeted within 30 seconds, no wait over 10 minutes)
2|Appointment confirmation on WhatsApp with location pin, parking info and host name
2|Day-before reminder and same-morning "we are ready for you" message
2|One host / relationship manager assigned to each family for the whole visit
2|Pre-visit preference capture: family size, kids, seniors, food preference, language
2|Standard visit flow: welcome, project presentation, model, sample flat, amenities, refreshments, private cost discussion, decision lounge
2|Personalised welcome screen or board for pre-booked VIP appointments
3|Kids engagement plan: activity table, supervised play zone, nanny
3|Care plan for senior citizens and differently-abled visitors
3|Time-boxed 90-minute visit plan with buffers
3|Private rooms for pricing, loan and documentation discussions
4|Departure ritual: gift, thank-you card, written next steps
4|Same-day thank-you WhatsApp with brochure, price sheet and personal notes
4|Follow-up call within 24 hours by the host
4|Exit feedback by QR code (3 short questions)
5|Monthly journey review: drop-off points, complaints, improvement actions
5|Mystery-shopper results shared with teams and training updated`,
  },
  {
    id: 'pb',
    name: 'Post-Booking and Customer Relationship',
    items: ``,
    add: `4|Welcome call within 24 hours of booking from a named relationship manager
4|Booking confirmation pack: receipt, allotment, payment schedule, contact list
5|Polite payment-reminder calendar (7 days, 3 days, 1 day before due)
5|Monthly construction progress updates with photos, video and drone shots
5|Customer portal or app: statements, documents, progress
5|Document collection checklist and home-loan processing assistance
5|Customer meet days for booked families, with full hospitality
5|Festival greetings and milestone celebrations (foundation, topping-out)
5|Referral programme tracking and thank-you gifts
5|Handover roadmap: snagging, possession, interiors and furnishing partners
5|Customer testimonials and video stories, with written consent`,
  },
  {
    id: 'saf',
    name: 'Safety, Security and Risk',
    items: ``,
    add: `2|Security plan: guards, bag-check policy, controlled entry points, visitor register
2|CCTV monitoring and footage retention policy
3|Crowd-management plan for launch day: capacity, entry and exit routes, barricades, marshals
3|Fire, medical and evacuation plan with signage and trained marshals
3|Spare equipment: tablets, printers, power banks, internet dongles, payment terminals
3|Public-liability insurance for event and experience centre
3|Data safety: staff phone use, handling of customer ID documents, access controls
4|Incident log and daily safety walk-through
4|VIP, media and crowd-heat safety arrangements
5|Post-event incident review and corrective actions`,
  },
  {
    id: 'trn',
    name: 'Training and People',
    items: ``,
    add: `1|Launch staffing plan: roles, shifts, headcount per day, backup staff
2|Induction for all staff including agency staff: project facts, RERA basics, brand voice
2|Hospitality and soft-skills training for front office, valet, housekeeping, serving and guards
3|Grooming and uniform inspection standard
3|Launch-week shift roster with buffer staff and rest breaks
4|Daily 10-minute huddle before opening: targets, VIPs expected, updates
5|Recognition and incentive for best customer service`,
  },
];

export function buildSeedItems() {
  const result = [];
  DEPARTMENTS.forEach((dept, deptIndex) => {
    let idx = 0;
    const deptItems = [];
    [
      [dept.items, false],
      [dept.add, true],
    ].forEach(([raw, isNewItem]) => {
      (raw || '').split('\n').forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const sep = trimmed.indexOf('|');
        const phase = Number(trimmed.slice(0, sep));
        const text = trimmed.slice(sep + 1);
        idx += 1;
        deptItems.push({
          itemId: `${dept.id}-${idx}`,
          departmentId: dept.id,
          departmentName: dept.name,
          departmentOrder: deptIndex,
          phase,
          text,
          isNewItem,
          isCustom: false,
          order: idx,
          done: false,
          owner: '',
          dueDate: '',
          note: '',
        });
      });
    });
    deptItems.sort((a, b) => a.phase - b.phase || a.order - b.order);
    deptItems.forEach((item, sortedIndex) => {
      item.order = sortedIndex + 1;
      result.push(item);
    });
  });
  return result;
}

// ============================================================================
// 2. MONGOOSE MODELS
// ============================================================================
const departmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    order: { type: Number, required: true },
    subheads: { type: [String], default: [] },
  },
  { timestamps: true }
);

const Department = mongoose.models.Department || mongoose.model('Department', departmentSchema);

const syncStateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

const SyncState = mongoose.models.SyncState || mongoose.model('SyncState', syncStateSchema);

const checklistItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, unique: true, index: true },
    departmentId: { type: String, required: true, index: true },
    departmentName: { type: String, required: true },
    departmentOrder: { type: Number, required: true },
    phase: { type: Number, required: true, min: 1, max: 5, index: true },
    subhead: { type: String, default: '', trim: true },
    text: { type: String, required: true, trim: true },
    isNewItem: { type: Boolean, default: false },
    isCustom: { type: Boolean, default: false },
    order: { type: Number, required: true },
    done: { type: Boolean, default: false },
    owner: { type: String, default: '', trim: true },
    dueDate: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

checklistItemSchema.index({ departmentOrder: 1, phase: 1, order: 1 });
const ChecklistItem =
  mongoose.models.ChecklistItem || mongoose.model('ChecklistItem', checklistItemSchema);

function buildSeedDepartments() {
  return DEPARTMENTS.map(({ id, name }, order) => ({
    id,
    name,
    order,
    subheads: [],
  }));
}

// ============================================================================
// 3. STORAGE LAYER (MongoDB primary + local JSON file fallback)
// ============================================================================
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FALLBACK_FILE = path.join(__dirname, 'data', 'checklist-db.json');

const IS_VERCEL = Boolean(process.env.VERCEL);
let storageMode = 'mongodb'; // 'mongodb' | 'local-json'
let memoryDepartments = [];
let memoryItems = [];
let memoryVersion = 1;

function sortDepartments(list) {
  return [...list].sort((a, b) => a.order - b.order);
}

function sortItems(list) {
  return [...list].sort(
    (a, b) => a.departmentOrder - b.departmentOrder || a.phase - b.phase || a.order - b.order
  );
}

function loadFallbackFile() {
  if (IS_VERCEL) return;
  fs.mkdirSync(path.dirname(FALLBACK_FILE), { recursive: true });
  if (fs.existsSync(FALLBACK_FILE)) {
    const raw = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
    if (Array.isArray(raw)) {
      memoryDepartments = sortDepartments(buildSeedDepartments());
      memoryItems = sortItems(raw.map((it) => ({ subhead: '', ...it })));
      memoryVersion = 1;
      saveFallbackFile();
    } else {
      memoryDepartments = sortDepartments(raw.departments || buildSeedDepartments());
      memoryItems = sortItems((raw.items || []).map((it) => ({ subhead: '', ...it })));
      memoryVersion = Number(raw.version) || 1;
    }
  } else {
    memoryDepartments = sortDepartments(buildSeedDepartments());
    memoryItems = sortItems(buildSeedItems().map((it) => ({ subhead: '', ...it })));
    memoryVersion = 1;
    saveFallbackFile();
  }
}

function saveFallbackFile() {
  if (IS_VERCEL) return;
  fs.mkdirSync(path.dirname(FALLBACK_FILE), { recursive: true });
  fs.writeFileSync(
    FALLBACK_FILE,
    JSON.stringify(
      { version: memoryVersion, departments: memoryDepartments, items: memoryItems },
      null,
      2
    ),
    'utf8'
  );
}

async function getVersion() {
  if (storageMode === 'mongodb') {
    const doc = await SyncState.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global', version: 1 } },
      { upsert: true, new: true }
    ).lean();
    return doc.version;
  }
  return memoryVersion;
}

async function bumpVersion() {
  if (storageMode === 'mongodb') {
    const doc = await SyncState.findOneAndUpdate(
      { key: 'global' },
      { $inc: { version: 1 } },
      { upsert: true, new: true }
    ).lean();
    return doc.version;
  }
  memoryVersion += 1;
  saveFallbackFile();
  return memoryVersion;
}

const store = {
  async getDepartments() {
    if (storageMode === 'mongodb') {
      return Department.find().sort({ order: 1 }).lean();
    }
    return sortDepartments(memoryDepartments);
  },

  async getDepartmentById(id) {
    if (storageMode === 'mongodb') {
      return Department.findOne({ id }).lean();
    }
    return memoryDepartments.find((d) => d.id === id) || null;
  },

  async createDepartment({ name, subheads = [] }) {
    const cleanName = name.trim();
    const baseSlug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24) || 'col';
    const id = `${baseSlug}-${Date.now().toString(36)}`;
    const cleanSubheads = [...new Set(subheads.map((s) => String(s).trim()).filter(Boolean))];

    if (storageMode === 'mongodb') {
      const last = await Department.findOne().sort({ order: -1 }).lean();
      const order = last ? last.order + 1 : 0;
      return Department.create({ id, name: cleanName, order, subheads: cleanSubheads });
    }
    const maxOrder = memoryDepartments.reduce((m, d) => Math.max(m, d.order), -1);
    const created = { id, name: cleanName, order: maxOrder + 1, subheads: cleanSubheads };
    memoryDepartments.push(created);
    memoryDepartments = sortDepartments(memoryDepartments);
    saveFallbackFile();
    return created;
  },

  async deleteDepartment(id) {
    if (storageMode === 'mongodb') {
      const deleted = await Department.findOneAndDelete({ id }).lean();
      if (!deleted) return null;
      await ChecklistItem.deleteMany({ departmentId: id });
      return deleted;
    }
    const idx = memoryDepartments.findIndex((d) => d.id === id);
    if (idx === -1) return null;
    const [removed] = memoryDepartments.splice(idx, 1);
    memoryItems = memoryItems.filter((i) => i.departmentId !== id);
    saveFallbackFile();
    return removed;
  },

  async addSubhead(deptId, subhead) {
    const clean = String(subhead || '').trim();
    if (!clean) return null;
    if (storageMode === 'mongodb') {
      return Department.findOneAndUpdate(
        { id: deptId },
        { $addToSet: { subheads: clean } },
        { new: true }
      ).lean();
    }
    const dept = memoryDepartments.find((d) => d.id === deptId);
    if (!dept) return null;
    if (!Array.isArray(dept.subheads)) dept.subheads = [];
    if (!dept.subheads.includes(clean)) dept.subheads.push(clean);
    saveFallbackFile();
    return dept;
  },

  async removeSubhead(deptId, subhead) {
    const clean = String(subhead || '').trim();
    if (storageMode === 'mongodb') {
      const updated = await Department.findOneAndUpdate(
        { id: deptId },
        { $pull: { subheads: clean } },
        { new: true }
      ).lean();
      if (!updated) return null;
      await ChecklistItem.updateMany(
        { departmentId: deptId, subhead: clean },
        { $set: { subhead: '' } }
      );
      return updated;
    }
    const dept = memoryDepartments.find((d) => d.id === deptId);
    if (!dept) return null;
    dept.subheads = (dept.subheads || []).filter((s) => s !== clean);
    memoryItems = memoryItems.map((i) =>
      i.departmentId === deptId && i.subhead === clean ? { ...i, subhead: '' } : i
    );
    saveFallbackFile();
    return dept;
  },

  async getAll() {
    if (storageMode === 'mongodb') {
      return ChecklistItem.find().sort({ departmentOrder: 1, phase: 1, order: 1 }).lean();
    }
    return sortItems(memoryItems);
  },

  async updateOne(itemId, updates) {
    if (storageMode === 'mongodb') {
      return ChecklistItem.findOneAndUpdate(
        { itemId },
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();
    }
    const idx = memoryItems.findIndex((i) => i.itemId === itemId);
    if (idx === -1) return null;
    memoryItems[idx] = { ...memoryItems[idx], ...updates, updatedAt: new Date().toISOString() };
    saveFallbackFile();
    return memoryItems[idx];
  },

  async createOne(doc) {
    if (doc.subhead) {
      await this.addSubhead(doc.departmentId, doc.subhead);
    }
    if (storageMode === 'mongodb') {
      const lastItem = await ChecklistItem.findOne({ departmentId: doc.departmentId })
        .sort({ order: -1 })
        .lean();
      return ChecklistItem.create({ ...doc, order: lastItem ? lastItem.order + 1 : 1 });
    }
    const deptItems = memoryItems.filter((i) => i.departmentId === doc.departmentId);
    const maxOrder = deptItems.reduce((m, i) => Math.max(m, i.order || 0), 0);
    const now = new Date().toISOString();
    const created = { ...doc, order: maxOrder + 1, createdAt: now, updatedAt: now };
    memoryItems.push(created);
    memoryItems = sortItems(memoryItems);
    saveFallbackFile();
    return created;
  },

  async deleteOne(itemId) {
    if (storageMode === 'mongodb') {
      return ChecklistItem.findOneAndDelete({ itemId }).lean();
    }
    const idx = memoryItems.findIndex((i) => i.itemId === itemId);
    if (idx === -1) return null;
    const [removed] = memoryItems.splice(idx, 1);
    saveFallbackFile();
    return removed;
  },

  async deleteManyByFilter({ departmentId, phase, subhead }) {
    const filter = {};
    if (departmentId) filter.departmentId = departmentId;
    if (phase !== undefined && phase !== null && phase !== '') filter.phase = Number(phase);
    if (subhead !== undefined && subhead !== null && subhead !== '') filter.subhead = String(subhead);

    if (Object.keys(filter).length === 0) return 0;

    if (storageMode === 'mongodb') {
      const res = await ChecklistItem.deleteMany(filter);
      return res.deletedCount || 0;
    }

    const before = memoryItems.length;
    memoryItems = memoryItems.filter((item) => {
      if (filter.departmentId && item.departmentId !== filter.departmentId) return true;
      if (filter.phase !== undefined && item.phase !== filter.phase) return true;
      if (filter.subhead !== undefined && item.subhead !== filter.subhead) return true;
      return false;
    });
    saveFallbackFile();
    return before - memoryItems.length;
  },

  async reset(wipe = false) {
    const seedDepts = buildSeedDepartments();
    const seedItems = buildSeedItems().map((it) => ({ subhead: '', ...it }));

    if (storageMode === 'mongodb') {
      if (wipe) {
        await Department.deleteMany({});
        await Department.insertMany(seedDepts);
        await ChecklistItem.deleteMany({});
        await ChecklistItem.insertMany(seedItems);
      } else {
        await Department.bulkWrite(
          seedDepts.map((d) => ({
            updateOne: { filter: { id: d.id }, update: { $setOnInsert: d }, upsert: true },
          }))
        );
        await ChecklistItem.bulkWrite(
          seedItems.map((item) => ({
            updateOne: { filter: { itemId: item.itemId }, update: { $setOnInsert: item }, upsert: true },
          }))
        );
      }
      return ChecklistItem.countDocuments();
    }

    if (wipe) {
      memoryDepartments = sortDepartments(seedDepts);
      memoryItems = sortItems(seedItems);
    } else {
      const existingDeptIds = new Set(memoryDepartments.map((d) => d.id));
      seedDepts.forEach((d) => {
        if (!existingDeptIds.has(d.id)) memoryDepartments.push(d);
      });
      memoryDepartments = sortDepartments(memoryDepartments);

      const existingIds = new Set(memoryItems.map((i) => i.itemId));
      seedItems.forEach((item) => {
        if (!existingIds.has(item.itemId)) memoryItems.push(item);
      });
      memoryItems = sortItems(memoryItems);
    }
    saveFallbackFile();
    return memoryItems.length;
  },
};

// ============================================================================
// 4. SERVERLESS-SAFE DB INITIALIZATION (Cached across warm invocations)
// ============================================================================
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/project_launch_checklist';

async function ensureReady() {
  if (globalThis.__checklistReady) return;
  if (!globalThis.__checklistInitPromise) {
    globalThis.__checklistInitPromise = (async () => {
      if (IS_VERCEL && !process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI environment variable is required on Vercel.');
      }
      try {
        if (mongoose.connection.readyState !== 1) {
          await mongoose.connect(MONGODB_URI, {
            serverSelectionTimeoutMS: 8000,
            maxPoolSize: 10,
          });
        }
        storageMode = 'mongodb';
        const [existingDepts, existingItems] = await Promise.all([
          Department.countDocuments(),
          ChecklistItem.countDocuments(),
        ]);
        if (existingDepts === 0 || existingItems === 0) {
          await store.reset(false);
        }
        await getVersion();
        globalThis.__checklistReady = true;
      } catch (err) {
        if (IS_VERCEL) {
          globalThis.__checklistInitPromise = null;
          throw err;
        }
        storageMode = 'local-json';
        console.warn(`MongoDB unavailable (${err.message}). Using local JSON fallback.`);
        loadFallbackFile();
        globalThis.__checklistReady = true;
      }
    })();
  }
  await globalThis.__checklistInitPromise;
}

// ============================================================================
// 5. EXPRESS APP & REST API ROUTES
// ============================================================================
const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
  })
);
app.use(express.json());

// Never cache API responses on Vercel Edge / browsers + ensure DB is ready
app.use('/api', async (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  try {
    await ensureReady();
    next();
  } catch (err) {
    res.status(503).json({ error: `Database unavailable: ${err.message}` });
  }
});

app.get('/api/health', async (_req, res, next) => {
  try {
    const version = await getVersion();
    res.json({
      ok: true,
      storage: storageMode,
      version,
      dbState: storageMode === 'mongodb' && mongoose.connection.readyState === 1 ? 'connected' : 'fallback-json',
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/checklist', async (_req, res, next) => {
  try {
    const [departments, items, version] = await Promise.all([
      store.getDepartments(),
      store.getAll(),
      getVersion(),
    ]);
    res.json({
      storage: storageMode,
      version,
      phases: PHASES,
      departments,
      items,
    });
  } catch (err) {
    next(err);
  }
});

// Lightweight real-time sync endpoint: only returns full payload when version changed
app.get('/api/checklist/sync', async (req, res, next) => {
  try {
    const since = Number(req.query.since) || 0;
    const version = await getVersion();
    if (since && since === version) {
      return res.json({ changed: false, version });
    }
    const [departments, items] = await Promise.all([store.getDepartments(), store.getAll()]);
    res.json({
      changed: true,
      storage: storageMode,
      version,
      phases: PHASES,
      departments,
      items,
    });
  } catch (err) {
    next(err);
  }
});

// Department / Column routes
app.post('/api/departments', async (req, res, next) => {
  try {
    const { name, subheads = [] } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Column / department name is required' });
    }
    const created = await store.createDepartment({ name, subheads });
    const version = await bumpVersion();
    res.status(201).json({ ...(created.toObject ? created.toObject() : created), version });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/departments/:id', async (req, res, next) => {
  try {
    const deleted = await store.deleteDepartment(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Department column not found' });
    const version = await bumpVersion();
    res.json({ deleted: true, id: req.params.id, version });
  } catch (err) {
    next(err);
  }
});

app.post('/api/departments/:id/subheads', async (req, res, next) => {
  try {
    const { subhead } = req.body;
    if (!subhead || !subhead.trim()) {
      return res.status(400).json({ error: 'Subhead name is required' });
    }
    const updated = await store.addSubhead(req.params.id, subhead);
    if (!updated) return res.status(404).json({ error: 'Department column not found' });
    const version = await bumpVersion();
    res.json({ ...updated, version });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/departments/:id/subheads', async (req, res, next) => {
  try {
    const subhead = req.query.name || req.body?.subhead;
    if (!subhead) return res.status(400).json({ error: 'Subhead name is required' });
    const updated = await store.removeSubhead(req.params.id, subhead);
    if (!updated) return res.status(404).json({ error: 'Department column not found' });
    const version = await bumpVersion();
    res.json({ ...updated, version });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/checklist/:itemId', async (req, res, next) => {
  try {
    const allowed = ['done', 'owner', 'dueDate', 'note', 'text', 'phase', 'subhead'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const updated = await store.updateOne(req.params.itemId, updates);
    if (!updated) return res.status(404).json({ error: 'Checklist item not found' });
    const version = await bumpVersion();
    res.json({ ...updated, version });
  } catch (err) {
    next(err);
  }
});

app.post('/api/checklist', async (req, res, next) => {
  try {
    const {
      departmentId,
      phase = 1,
      subhead = '',
      text,
      isNewItem = true,
      owner = '',
      dueDate = '',
      note = '',
    } = req.body;
    if (!departmentId || !text || !text.trim()) {
      return res.status(400).json({ error: 'departmentId and text are required' });
    }
    const dept = await store.getDepartmentById(departmentId);
    if (!dept) return res.status(400).json({ error: 'Invalid departmentId' });

    const phaseNum = Number(phase) || 1;
    if (!Number.isInteger(phaseNum) || phaseNum < 1 || phaseNum > 5) {
      return res.status(400).json({ error: 'phase must be an integer between 1 and 5' });
    }

    const created = await store.createOne({
      itemId: `${departmentId}-custom-${Date.now()}`,
      departmentId: dept.id,
      departmentName: dept.name,
      departmentOrder: dept.order,
      phase: phaseNum,
      subhead: String(subhead).trim(),
      text: text.trim(),
      isNewItem: Boolean(isNewItem),
      isCustom: true,
      done: false,
      owner: String(owner).trim(),
      dueDate: String(dueDate).trim(),
      note: String(note).trim(),
    });
    const version = await bumpVersion();
    res.status(201).json({ ...(created.toObject ? created.toObject() : created), version });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/checklist', async (req, res, next) => {
  try {
    const departmentId = req.query.departmentId || req.body?.departmentId;
    const phase = req.query.phase ?? req.body?.phase;
    const subhead = req.query.subhead || req.body?.subhead;
    if (!departmentId && (phase === undefined || phase === '') && !subhead) {
      return res.status(400).json({ error: 'Specify departmentId, phase, or subhead to delete' });
    }
    const deletedCount = await store.deleteManyByFilter({ departmentId, phase, subhead });
    const version = await bumpVersion();
    res.json({ deleted: true, deletedCount, version });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/checklist/:itemId', async (req, res, next) => {
  try {
    const deleted = await store.deleteOne(req.params.itemId);
    if (!deleted) return res.status(404).json({ error: 'Checklist item not found' });
    const version = await bumpVersion();
    res.json({ deleted: true, itemId: req.params.itemId, version });
  } catch (err) {
    next(err);
  }
});

app.post('/api/checklist/reset', async (req, res, next) => {
  try {
    const wipe = req.query.wipe === 'true' || req.body?.wipe === true;
    const count = await store.reset(wipe);
    const version = await bumpVersion();
    res.json({ ok: true, storage: storageMode, count, version });
  } catch (err) {
    next(err);
  }
});

// Serve Vite production build from ./dist when running standalone (Vercel serves dist/ via CDN)
if (!IS_VERCEL) {
  const distDir = path.join(__dirname, 'dist');
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'), (err) => {
      if (err) res.status(404).json({ error: 'Not found' });
    });
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// ============================================================================
// 6. LOCAL DEV STARTUP & DEFAULT EXPORT FOR VERCEL SERVERLESS
// ============================================================================
const isDirectRun =
  !IS_VERCEL && path.resolve(process.argv[1] || '') === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  (async () => {
    await ensureReady();

    if (process.argv.includes('--seed')) {
      const wipe = process.argv.includes('--wipe');
      const total = await store.reset(wipe);
      await bumpVersion();
      console.log(`${wipe ? 'Wiped and seeded' : 'Seeded'} ${total} checklist items (${storageMode}).`);
      if (storageMode === 'mongodb') await mongoose.disconnect();
      return;
    }

    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT} [storage: ${storageMode}]`);
    });
  })().catch((err) => {
    console.error('Server startup failed:', err.message);
    process.exit(1);
  });
}

export default app;
