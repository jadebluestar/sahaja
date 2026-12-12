-- Reference data required by the application in every environment.
-- (Demo accounts and demo requests are NOT here: see scripts/seed-demo.mjs.)

-- Belagavi localities. Coordinates are approximate locality centres used only for
-- approximate distance ("about 2 km"). They are not addresses.
insert into public.localities (name, lat, lng, sort_order) values
  ('Tilakwadi', 15.8353, 74.5098, 1),
  ('Camp', 15.8580, 74.5170, 2),
  ('Shahapur', 15.8400, 74.5050, 3),
  ('Vadgaon', 15.8290, 74.5030, 4),
  ('Angol', 15.8270, 74.5170, 5),
  ('Hindwadi', 15.8330, 74.5040, 6),
  ('Sadashiv Nagar', 15.8650, 74.5110, 7),
  ('Shivaji Nagar', 15.8640, 74.5050, 8),
  ('Mahantesh Nagar', 15.8730, 74.5170, 9),
  ('Nehru Nagar', 15.8620, 74.5260, 10),
  ('Hanuman Nagar', 15.8760, 74.5150, 11),
  ('Bhagya Nagar', 15.8230, 74.5150, 12),
  ('Khasbag', 15.8250, 74.5000, 13),
  ('Udyambag', 15.8200, 74.4890, 14),
  ('Ramteerth Nagar', 15.8780, 74.5330, 15),
  ('Shree Nagar', 15.8700, 74.4980, 16),
  ('Fort Area', 15.8530, 74.5250, 17),
  ('Azam Nagar', 15.8680, 74.5230, 18),
  ('Kanbargi', 15.8850, 74.5400, 19),
  ('Machhe', 15.8300, 74.4700, 20),
  ('Hindalga', 15.8580, 74.4560, 21),
  ('Piranwadi', 15.8360, 74.4750, 22)
on conflict (name) do nothing;

alter table public.service_categories disable trigger service_categories_audit;

-- Category groups
insert into public.service_categories (slug, name, description, icon, sort_order) values
  ('household-help', 'Household Help', 'Everyday help around the home.', 'house', 1),
  ('repairs-trades', 'Repairs and Skilled Trades', 'Repairs and trade work. Some services require a reviewed credential.', 'wrench', 2),
  ('errands', 'Errands and Everyday Assistance', 'Small tasks and help with everyday technology.', 'shopping-basket', 3),
  ('education-skills', 'Education and Skills', 'Tutoring, practice and short training sessions.', 'graduation-cap', 4),
  ('business-assistance', 'Business Assistance', 'Short-duration help for shops, bakeries and events.', 'store', 5),
  ('transport', 'Transport', 'Driving services with licence checks.', 'car', 6)
on conflict (slug) do nothing;

-- Services
with g as (select id, slug from public.service_categories where parent_id is null)
insert into public.service_categories
  (slug, name, parent_id, description, risk_level, requires_credential, requires_identity, credential_hint, safety_note, sort_order)
select v.slug, v.name, g.id, v.description, v.risk_level, v.requires_credential, v.requires_identity, v.credential_hint, v.safety_note, v.sort_order
from (values
  ('cleaning', 'Cleaning', 'household-help', 'Home cleaning, kitchen and bathroom cleaning.', 'standard', false, false, null, null, 1),
  ('gardening', 'Gardening', 'household-help', 'Watering, trimming, planting and garden upkeep.', 'standard', false, false, null, null, 2),
  ('organising', 'Organising', 'household-help', 'Decluttering and organising rooms or storage.', 'standard', false, false, null, null, 3),
  ('moving-assistance', 'Moving assistance', 'household-help', 'Packing, loading and carrying household items.', 'elevated', false, false, null,
     'Heavy lifting: agree on the number of helpers and items beforehand.', 4),
  ('painting', 'Painting', 'household-help', 'Interior wall painting and touch-ups at ground level.', 'elevated', false, false, null,
     'Work at height or on scaffolding is not offered on Sahaja.', 5),

  ('electrician', 'Electrician', 'repairs-trades', 'Switches, sockets, fittings and minor electrical repairs.', 'regulated', true, false,
     'An approved electrical trade credential (e.g. ITI Electrician/Wireman certificate or electrical contractor licence) is required to apply.',
     'Only providers with an approved electrical credential can apply. Switch off the mains if you notice sparking or burning smells.', 1),
  ('plumber', 'Plumber', 'repairs-trades', 'Leaks, taps, fittings and minor plumbing repairs.', 'regulated', true, false,
     'An approved plumbing trade credential (e.g. ITI Plumber certificate) or reviewed work samples are required to apply.', null, 2),
  ('carpenter', 'Carpenter', 'repairs-trades', 'Furniture repair, fittings and small woodwork.', 'elevated', false, false,
     'Trade certificates or work samples are recommended.', null, 3),
  ('appliance-repair', 'Appliance repair', 'repairs-trades', 'Repair of household appliances.', 'regulated', true, false,
     'An approved appliance-repair training certificate is required to apply.', 'Unplug appliances before inspection.', 4),
  ('general-maintenance', 'General maintenance', 'repairs-trades', 'Small non-electrical fixes around the home.', 'elevated', false, false,
     null, 'Electrical work must be booked under Electrician.', 5),

  ('grocery-assistance', 'Grocery assistance', 'errands', 'Picking up groceries from a list.', 'standard', false, false, null,
     'Pay for items directly at the shop or on delivery. Never share card PINs, UPI PINs or banking passwords.', 1),
  ('queue-assistance', 'Queue assistance', 'errands', 'Waiting in queues on your behalf.', 'standard', false, false, null, null, 2),
  ('computer-assistance', 'Basic computer assistance', 'errands', 'Help with typing, printing, email and basic software.', 'standard', false, false, null,
     'Never share passwords, OTPs or banking credentials with a provider.', 3),
  ('phone-assistance', 'Basic phone assistance', 'errands', 'Help setting up and using a smartphone.', 'standard', false, false, null,
     'Never share passwords, OTPs or banking credentials with a provider.', 4),

  ('school-tutoring', 'School tutoring', 'education-skills', 'Subject tutoring for school students.', 'standard', false, false,
     'Education certificates are recommended.', 'For minors, a parent or guardian should be present or nearby.', 1),
  ('language-practice', 'Language practice', 'education-skills', 'Conversation practice in Kannada, Marathi, Hindi and more.', 'standard', false, false, null, null, 2),
  ('english-practice', 'English practice', 'education-skills', 'Spoken and written English practice.', 'standard', false, false, null, null, 3),
  ('presentation-coaching', 'Presentation coaching', 'education-skills', 'Help preparing talks, skits and presentations.', 'standard', false, false, null, null, 4),
  ('short-term-training', 'Short-term training', 'education-skills', 'Short practical training sessions.', 'standard', false, false, null, null, 5),

  ('bakery-assistance', 'Bakery assistance', 'business-assistance', 'Counter, packing and preparation support at bakeries.', 'standard', false, false, null, null, 1),
  ('shop-assistance', 'Shop assistance', 'business-assistance', 'Short shifts helping in retail shops.', 'standard', false, false, null,
     'Cash handling is not part of Sahaja tasks.', 2),
  ('packing', 'Packing', 'business-assistance', 'Packing orders and goods.', 'standard', false, false, null, null, 3),
  ('inventory-assistance', 'Inventory assistance', 'business-assistance', 'Counting and arranging stock.', 'standard', false, false, null, null, 4),
  ('event-setup', 'Event setup and cleanup', 'business-assistance', 'Setting up and clearing small events.', 'standard', false, false, null, null, 5),

  ('driver-for-a-day', 'Driver for a day', 'transport', 'Driving the customer''s own vehicle for a day.', 'regulated', true, true,
     'An approved, valid driving licence for the vehicle class and an approved identity check are required to apply.',
     'The customer must hold valid insurance for their vehicle.', 1)
) as v(slug, name, group_slug, description, risk_level, requires_credential, requires_identity, credential_hint, safety_note, sort_order)
join g on g.slug = v.group_slug
on conflict (slug) do nothing;

alter table public.service_categories enable trigger service_categories_audit;
