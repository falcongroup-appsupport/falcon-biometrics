/**
 * Quick picks for HR manual attendance. Edit these lists to change the chips —
 * HR can still type any other reason or location.
 */

/** Reason chips. The first one follows the attendance type (punch in / punch out). */
export const MISSED_PUNCH = {
  CHECK_IN: 'Missed punch in',
  CHECK_OUT: 'Missed punch out',
};

export const REASON_OPTIONS = [
  'Biometric error',
  'Face not recognised',
  'Meeting',
  'Site visit',
  'Client visit',
  'Training',
  'Phone / app issue',
  'No internet',
];

/** Reason chips for editing a record's time (PATCH /records/{id}/time) */
export const EDIT_REASONS = [
  'Incorrect attendance time',
  'Forgot to check out, punched next morning',
  'Missed punch out',
  'Biometric error',
  'Phone / device time wrong',
];

/** Falcon work locations */
export const WORK_LOCATIONS = [
  'Head Office 804',
  'Falcon Survey Design',
  'Falcon Lab',
  'BIM 209',
  'Geomatics Ras Al Khor',
  'Lab Abu Dhabi',
  'Lab RAK',
];
