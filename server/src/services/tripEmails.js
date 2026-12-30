import { siteUrl } from '../config/env.js';
import { findMarket } from '../data/places.js';
import { splitHire } from '../lib/money.js';
import { sendEmail } from './email.js';
import { placeOf } from './places.js';

const when = (date) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(date);

export const tripName = (trip) => `${placeOf(trip.origin, trip.from).name} to ${findMarket(trip.market)?.name}`;
const tripLink = (trip) => ({ label: 'See the trip', url: `${siteUrl()}/trips/${trip.id}` });
const hello = (user) => `Hello ${user.name},`;

export const emailWelcome = (user) =>
  sendEmail(user, {
    subject: 'Welcome to Bandi',
    lines: [hello(user), 'Your account is ready. You can now join a lorry to market, or arrange one and let others join.'],
    link: { label: 'Find a lorry', url: `${siteUrl()}/trips` },
  });

export const emailTripArranged = (trip) =>
  sendEmail(trip.owner, {
    subject: `Your lorry is listed: ${tripName(trip)}`,
    lines: [hello(trip.owner), `It leaves on ${when(trip.departAt)} from ${trip.pickup}.`, 'We will email you when a farmer joins.'],
    link: tripLink(trip),
  });

export function emailTripJoined(trip, farmer) {
  const index = trip.loads.findIndex((load) => load.farmer._id.equals(farmer._id));
  const load = trip.loads[index];
  const share = splitHire(trip.hireRupees, trip.loads)[index];
  return Promise.all([
    sendEmail(farmer, {
      subject: `You are on the lorry: ${tripName(trip)}`,
      lines: [
        hello(farmer),
        `${load.kg} kg of ${load.crop.toLowerCase()} is booked. It leaves on ${when(trip.departAt)} from ${trip.pickup}.`,
        `Your share of the hire is Rs ${share} now, and less if more farmers join.`,
      ],
      link: tripLink(trip),
    }),
    sendEmail(trip.owner, {
      subject: `${farmer.name} joined your lorry`,
      lines: [hello(trip.owner), `${farmer.name} booked ${load.kg} kg of ${load.crop.toLowerCase()} on ${tripName(trip)}.`],
      link: tripLink(trip),
    }),
  ]);
}

export const emailTripLeft = (trip, farmer, load) =>
  sendEmail(trip.owner, {
    subject: `${farmer.name} left your lorry`,
    lines: [hello(trip.owner), `${load.kg} kg of space is free again on ${tripName(trip)}.`],
    link: tripLink(trip),
  });

export const emailTripCancelled = (trip) =>
  Promise.all(
    trip.loads.map(({ farmer }) =>
      sendEmail(farmer, {
        subject: `Cancelled: ${tripName(trip)}`,
        lines: [hello(farmer), `The lorry on ${when(trip.departAt)} will not go. You need another way to send your load.`],
        link: { label: 'Find another lorry', url: `${siteUrl()}/trips` },
      }),
    ),
  );

export function emailPayDriver(trip) {
  const shares = splitHire(trip.hireRupees, trip.loads);
  return Promise.all(
    trip.loads.map(({ farmer }, i) =>
      sendEmail(farmer, {
        subject: `Your share is final: Rs ${shares[i]} for ${tripName(trip)}`,
        lines: [
          hello(farmer),
          `Bookings are closed, so your share will not change. Pay Rs ${shares[i]} straight to the driver, ${trip.driver.name}.`,
          'Open the trip to call the driver or to pay with the QR code. Check the name in your UPI app before you pay.',
        ],
        link: tripLink(trip),
      }),
    ),
  );
}

export const emailResetLink = (user, token) =>
  sendEmail(user, {
    subject: 'Reset your Bandi password',
    lines: [hello(user), 'Use this link within 30 minutes to choose a new password. If you did not ask for it, ignore this email.'],
    link: { label: 'Choose a new password', url: `${siteUrl()}/reset-password#${token}` },
  });
