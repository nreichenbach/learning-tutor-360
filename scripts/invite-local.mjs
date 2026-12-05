import { inviteLocal } from "./supabase-local.mjs";

const email = process.argv[2];
if (!email) {
  process.stderr.write("Usage : node scripts/invite-local.mjs prenom@example.invalid\n");
  process.exitCode = 1;
} else {
  try {
    await inviteLocal(email, "SIM-A");
    process.stdout.write("Invitation déposée dans la boîte locale.\n");
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.message : "Invitation impossible.") + "\n");
    process.exitCode = 1;
  }
}
