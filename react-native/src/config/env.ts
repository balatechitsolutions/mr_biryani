// Non-secret configuration only. Anything in EXPO_PUBLIC_* is shipped inside the app bundle.
//
// In Android development with adb reverse (tcp:8085 -> tcp:8085), localhost:8085 routes
// directly to the PC backend port 8085 over USB, avoiding Wi-Fi firewall blocks.
export const API_BASE_URL: string = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8085').replace(/\/$/, '');
