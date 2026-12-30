import { ActivityLog } from '../models/ActivityLog.js';

export const ACTIONS = [
  'registered',
  'signed in',
  'sign-in failed',
  'signed out',
  'reset password',
  'arranged trip',
  'joined trip',
  'left trip',
  'cancelled trip',
  'closed bookings',
  'reopened bookings',
  'changed driver',
  'paid driver',
  'took back payment',
  'confirmed payment',
  'added price',
  'deleted price',
  'blocked user',
  'unblocked user',
  'deleted user',
  'email sent',
  'email failed',
  'email skipped',
];

// A log entry that cannot be saved must not break the action it describes.
export async function logActivity(action, user, detail = '') {
  try {
    await ActivityLog.create({ action, user: user?._id, userName: user?.name, detail });
  } catch (error) {
    console.error('Could not save an activity log entry:', error.message);
  }
}
