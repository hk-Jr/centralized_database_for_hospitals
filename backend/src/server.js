import app from './app.js';
import { env, getConfigStatus } from './config/env.js';

const server = app.listen(env.port, () => {
  const status = getConfigStatus();
  console.log(`[MedCentral Backend] Listening on http://localhost:${env.port}`);
  console.log(`[MedCentral Backend] Allowed CORS origin: ${env.frontendUrl}`);
  if (status.missingKeys.length > 0) {
    console.warn(
      `[MedCentral Backend] Setup pending - missing env keys in backend/.env: ${status.missingKeys.join(', ')}`
    );
  } else {
    console.log('[MedCentral Backend] All Supabase, Google OAuth, and JWT env keys are configured.');
  }
});

export default server;
