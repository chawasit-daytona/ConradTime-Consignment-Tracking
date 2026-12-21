import { describe, expect, it } from 'vitest';

import { readTrackLink, TRACKING_CODE_FORMAT, trackLink } from './tracking-code';

describe('the link on the agreement\'s QR', () => {
  it('opens the site with the tracking code after "#", the way the ERP prints it', () => {
    expect(trackLink('https://conrad-time-consignment-tracking.vercel.app', 'CT-3NA5-R3LV')).toBe(
      'https://conrad-time-consignment-tracking.vercel.app/#track=CT-3NA5-R3LV',
    );
    expect(trackLink('https://track.example.com/', 'CT-3NA5-R3LV')).toBe('https://track.example.com/#track=CT-3NA5-R3LV');
  });

  it('is read back to the code alone, upper case; anything else is not a tracking link', () => {
    const link = trackLink('https://track.example.com/', 'CT-3NA5-R3LV');
    expect(readTrackLink(new URL(link).hash)).toBe('CT-3NA5-R3LV');
    expect(readTrackLink('#track=ct-3na5-r3lv')).toBe('CT-3NA5-R3LV');
    expect(TRACKING_CODE_FORMAT.test(readTrackLink('#track=ct-3na5-r3lv')!)).toBe(true);
    expect(readTrackLink('#how-it-works')).toBeNull();
    expect(readTrackLink('#track=CT-3NA5-R3L')).toBeNull();
    expect(readTrackLink('#track=CT-3NA5-R3LV.K7Q2MX')).toBeNull();
    expect(readTrackLink('#otp=CT-3NA5-R3LV.K7Q2MX')).toBeNull();
    expect(readTrackLink('#track=%E0%A4%A')).toBeNull();
    expect(readTrackLink('')).toBeNull();
  });
});
