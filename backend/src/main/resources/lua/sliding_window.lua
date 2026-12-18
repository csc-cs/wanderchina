-- sliding_window.lua
-- ────────────────────────────────────────────────────────────────────────────
-- Atomic sliding-window-log rate limiter (spec §R8-S2).
--
-- KEYS[1] = bucket key, e.g. "auth:rl:login:ip:1.2.3.4"
-- ARGV[1] = now (epoch ms, sent by client to avoid clock skew)
-- ARGV[2] = windowMs (e.g. 60000 for 1 minute)
-- ARGV[3] = perWindow (max allowed in window, e.g. 10)
-- ARGV[4] = unique entryId (UUID, allows duplicate timestamps in sorted set)
--
-- Returns: { allowed:0|1, retryAfterMs:number }
--
-- Algorithm:
--   1. ZREMRANGEBYSCORE — evict entries older than (now - windowMs)
--   2. ZCARD — count remaining entries
--   3. If count >= perWindow → return {0, retryAfterMs} (compute from oldest)
--   4. Else ZADD now entryId + PEXPIRE windowMs → return {1, 0}
--
-- All 4 ops are atomic per Redis Lua semantics, no Redis Transaction needed.
-- ────────────────────────────────────────────────────────────────────────────

local key       = KEYS[1]
local now       = tonumber(ARGV[1])
local windowMs  = tonumber(ARGV[2])
local perWindow = tonumber(ARGV[3])
local entryId   = ARGV[4]

-- 1. Evict expired entries (older than now - windowMs)
local cutoff = now - windowMs
redis.call('ZREMRANGEBYSCORE', key, '-inf', cutoff)

-- 2. Current count
local count = redis.call('ZCARD', key)

-- 3. If at/over limit, deny and compute retry-after from oldest entry
if count >= perWindow then
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    local oldestMs = now
    if oldest[2] ~= nil then
        oldestMs = tonumber(oldest[2])
    end
    local retryMs = (oldestMs + windowMs) - now
    if retryMs < 0 then retryMs = 0 end
    return { 0, retryMs }
end

-- 4. Under limit — add new entry, set TTL so empty buckets self-clean
redis.call('ZADD', key, now, entryId)
redis.call('PEXPIRE', key, windowMs)

return { 1, 0 }