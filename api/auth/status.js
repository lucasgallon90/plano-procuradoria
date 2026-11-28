import { currentUser, userCount } from "../../lib/auth.js";
import { only, json } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;
  try {
    const [users, session] = await Promise.all([userCount(), currentUser(req)]);
    json(res, 200, { needsSetup: users === 0, signedIn: Boolean(session), email: session ? session.email : null });
  } catch (err) {
    console.error("status", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
