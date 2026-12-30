import { z } from 'zod';
import { CROPS, findMarket } from '../data/places.js';
import { daysAgo, daysAhead, indiaDay } from '../lib/dates.js';
import { ACTIONS } from '../services/activity.js';

// Only the shape is checked here. The route looks the place up.
const place = z.string('Choose a place from the list.').regex(/^[a-z\d-]{2,40}$/, 'Choose a place from the list.');
const market = z.string('Choose a market.').refine(findMarket, 'Choose a market from the list.');
const crop = z.enum(CROPS, 'Choose a crop from the list.');
const phone = z
  .string('Enter your phone number.')
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number.');
const email = z
  .string('Enter your email address.')
  .trim()
  .toLowerCase()
  .max(120, 'Use a shorter email address.')
  .pipe(z.email('Enter a full email address, such as name@example.com.'));
const password = z
  .string('Choose a password.')
  .min(8, 'Use at least 8 characters.')
  // bcrypt only reads the first 72 bytes
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use a shorter password.');
const kg = z
  .number('Enter the weight in kg.')
  .int('Use whole kilograms.')
  .min(25, 'The smallest load is 25 kg.')
  .max(20000, 'The largest load is 20,000 kg.');

export const registerSchema = z.object({
  name: z.string('Enter your name.').trim().min(2, 'Enter your name.').max(60, 'Use a shorter name.'),
  phone,
  email,
  password,
  town: place,
});

// One box takes either a phone number or an email address.
export const loginSchema = z.object({
  login: z.string('Enter your phone number or email.').trim().toLowerCase().min(1, 'Enter your phone number or email.').max(120),
  password: z.string('Enter your password.').min(1, 'Enter your password.').max(200),
});

export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().regex(/^[a-f\d]{64}$/, 'This link is not complete.'), password });

// Phone and place are only needed the first time, because Google does not know them.
export const googleSchema = z.object({
  credential: z.string().min(1).max(5000),
  phone: phone.optional(),
  town: place.optional(),
});

const page = z.coerce.number().int().min(1).max(10000).default(1);
export const adminListSchema = z.object({ page, search: z.string().trim().max(60).default('') });
export const adminLogSchema = z.object({ page, action: z.enum(ACTIONS).optional() });
export const blockSchema = z.object({ blocked: z.boolean() });

export const placeSearchSchema = z.object({ q: z.string().trim().min(2, 'Type at least two letters.').max(60) });

const compact = (text) => text.replace(/[\s-]/g, '').toUpperCase();
export const driverSchema = z.object({
  name: z.string('Enter the driver’s name.').trim().min(2, 'Enter the driver’s name.').max(60, 'Use a shorter name.'),
  phone: z
    .string('Enter the driver’s mobile number.')
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter the driver’s 10-digit mobile number.'),
  vehicle: z
    .string()
    .default('')
    .transform(compact)
    .refine((v) => !v || /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}|\d{2}BH\d{4}[A-Z]{1,2})$/.test(v), 'Enter the number plate, such as AP39TB1234.'),
  upi: z
    .string()
    .trim()
    .default('')
    .refine((v) => !v || /^[\w.-]{2,64}@[a-z][a-z\d]{1,30}$/i.test(v), 'Enter a full UPI ID, such as name@ybl.'),
});
export const paidSchema = z.object({ paid: z.boolean() });

export const loadSchema = z.object({ crop, kg });

export const tripSchema = z
  .object({
    from: place,
    market,
    pickup: z
      .string('Say where to load.')
      .trim()
      .min(3, 'Say where the lorry will load.')
      .max(120, 'Keep this under 120 characters.'),
    departAt: z.coerce
      .date('Choose a date and time.')
      .refine((d) => d > new Date(), 'Choose a time that is still to come.')
      .refine((d) => d < daysAhead(15), 'Choose a day in the next 15 days.'),
    capacityKg: z
      .number('Enter what the lorry can carry.')
      .int('Use whole kilograms.')
      .min(500, 'The smallest lorry is 500 kg.')
      .max(20000, 'The largest lorry is 20,000 kg.'),
    hireRupees: z
      .number('Enter the hire for the whole lorry.')
      .int('Use whole rupees.')
      .min(100, 'Enter the hire for the whole lorry.')
      .max(200000, 'That hire looks too high.'),
    note: z.string().trim().max(300, 'Keep the note under 300 characters.').default(''),
    driver: driverSchema,
    load: loadSchema,
  })
  .refine((t) => t.load.kg <= t.capacityKg, {
    path: ['load.kg'],
    message: 'Your load is more than the lorry can carry.',
  });

export const tripFilterSchema = z.object({
  from: place.optional(),
  market: market.optional(),
  mine: z.enum(['1']).optional(),
});

export const priceSchema = z.object({
  market,
  crop,
  rupeesPerKg: z.number('Enter the price per kg.').min(0.5, 'Enter the price per kg.').max(1000, 'That price looks too high.'),
  soldOn: z.iso
    .date('Choose the day you sold.')
    .refine((d) => d <= indiaDay(), 'The sale day cannot be in the future.')
    .refine((d) => d >= daysAgo(30), 'Choose a day in the past 30 days.'),
  tripId: z.string().regex(/^[a-f\d]{24}$/, 'That trip was not found.').optional(),
});

export const cropFilterSchema = z.object({ crop: crop.default('Tomato') });
export const compareSchema = z.object({ from: place, crop });
