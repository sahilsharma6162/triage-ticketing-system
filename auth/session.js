// Both ordinary requests and the guarded ticket insert use the same live-session check.
module.exports = `SELECT u.id,u.role FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token_hash=$1 AND u.id=$2 AND s.expires_at>now()`;
