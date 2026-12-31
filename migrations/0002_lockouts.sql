-- Each time the contact form closes for everybody. To reopen it by hand:
--   DELETE FROM lockouts;
CREATE TABLE IF NOT EXISTS lockouts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL,  -- ISO 8601, UTC
  until       TEXT            -- reopens at this time; NULL = closed until reopened by hand
);

-- Every submission, let through or not, with all the request data available.
CREATE TABLE IF NOT EXISTS attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL,
  outcome     TEXT NOT NULL,  -- sent, closed, rate_limited, bot, failed_human_check
  message_id  INTEGER,        -- the row in messages, when it was let through
  name        TEXT,
  email       TEXT,
  message     TEXT,
  ip          TEXT NOT NULL,
  country     TEXT,
  user_agent  TEXT,
  details     TEXT            -- JSON: network (Cloudflare), headers, browser
);

CREATE INDEX IF NOT EXISTS idx_attempts_time ON attempts (created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_ip ON attempts (ip, created_at);
