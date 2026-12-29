import { config } from '../config.js';

// Sends the OTP. In test mode it only prints it.
// Before launch, add your SMS provider here (DLT registration is needed in India).
export async function sendOtpSms(phone, code) {
  if (config.otpMode === 'test') {
    console.log(`[test OTP] +91 ${phone}: ${code}`);
    return;
  }
  throw new Error('No SMS provider is set up yet. Add one in src/lib/sms.js');
}
