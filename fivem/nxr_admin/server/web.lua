-- ============================================================
-- API WEBSITE  ->  http://IP_SERVER:30120/<nama_resource>/<endpoint>
-- Header wajib: X-Secret: <Config.Web.Secret>
-- Aksi yang mengubah data wajib menyertakan  actor=<nama admin web>  dan  reason=<alasan>  (query string atau body JSON)
--
--  GET  status
--  GET  players
--  GET  bans?q=&page=            daftar ban (alasan, keterangan deteksi, oleh, durasi)
--  GET  ban?id=NXR-XXXXXX        detail 1 ban + riwayat deteksi terkait
--  POST unban  id=&actor=&reason=
--  GET  unbans                   riwayat unban
--  GET  shield                   daftar deteksi & statusnya
--  GET  shield_events?q=&page=   riwayat deteksi (siapa, apa, detail)
--  GET  logs?cat=&q=&page=       log (admin, player, joinleave, shield, ban, money, item, vehicle, job, stats, coin)
--  GET  coin?license=
--  POST coin_set  license=&mode=set|add|rem&amt=&actor=&reason=
--  GET  staff                    daftar staff terdaftar
-- ============================================================
local W = Config.Web
local RES = GetCurrentResourceName()

local function dec(v) return (v:gsub('%+', ' '):gsub('%%(%x%x)', function(h) return string.char(tonumber(h, 16)) end)) end
local function safeEq(a, b)
  if type(a) ~= 'string' or type(b) ~= 'string' or #a ~= #b then return false end
  local d = 0
  for i = 1, #a do d = d | (a:byte(i) ~ b:byte(i)) end
  return d == 0
end

local fails, blocked = {}, {}
local function clean(s, n) return (tostring(s or ''):gsub('[%c]', ' '):sub(1, n or 60)) end

local function banOut(b, full)
  local o = { id = b.id, name = b.name, license = b.license, reason = b.reason, by = b.by, kind = b.kind, created = b.created, expires = b.expires or 0,
    permanent = (b.expires or 0) == 0, detection = b.meta }
  if full then o.ids = b.ids; o.tokens = #(b.tokens or {}) end
  return o
end

local R = {}

R.bans = function(Q)
  local q, out = clean(Q.q, 60):lower(), {}
  for i = #Bans.list, 1, -1 do
    local b = Bans.list[i]
    local hay = (b.id .. ' ' .. b.name .. ' ' .. b.reason .. ' ' .. b.by .. ' ' .. (b.license or '') .. ' ' .. (b.meta and (b.meta.label or '') or '')):lower()
    if q == '' or hay:find(q, 1, true) then out[#out + 1] = banOut(b) end
  end
  local per, page = 50, math.max(1, math.floor(tonumber(Q.page) or 1))
  local rows = {}
  for i = (page - 1) * per + 1, math.min(#out, page * per) do rows[#rows + 1] = out[i] end
  return { ok = true, bans = rows, total = #out, per = per, page = page }
end

R.ban = function(Q)
  local b = Bans.Find(Q.id)
  if not b then return { ok = false, error = 'Ban ID tidak ditemukan (mungkin sudah di-unban)' } end
  local ev = {}
  for i = #Shield.events, 1, -1 do
    local e = Shield.events[i]
    if e.ban == b.id or (b.license and e.license == b.license) then ev[#ev + 1] = e; if #ev >= 20 then break end end
  end
  return { ok = true, ban = banOut(b, true), events = ev }
end

R.unban = function(Q, actor)
  if not actor then return { ok = false, error = 'actor wajib diisi' } end
  local reason = clean(Q.reason, 200)
  if #reason < 3 then return { ok = false, error = 'reason wajib diisi (min 3 huruf)' } end
  local b = Bans.Find(Q.id)
  if not b then return { ok = false, error = 'Ban ID tidak ditemukan' } end
  Bans.Unban(b.id, 'Web: ' .. actor, reason)
  return { ok = true, msg = 'Unban berhasil: ' .. b.id, id = b.id, name = b.name }
end

R.unbans = function(Q)
  local out = {}
  for i = #Bans.history, 1, -1 do out[#out + 1] = Bans.history[i]; if #out >= 100 then break end end
  return { ok = true, unbans = out }
end

R.shield = function()
  local list = {}
  for k, d in pairs(Shield.det) do list[#list + 1] = { key = k, label = d.label, desc = d.desc, enabled = d.enabled, punish = d.punish, strikes = d.strikes } end
  table.sort(list, function(a, b) return a.label < b.label end)
  return { ok = true, master = Shield.master, detections = list }
end

R.shield_events = function(Q)
  local q, out = clean(Q.q, 60):lower(), {}
  for i = #Shield.events, 1, -1 do
    local e = Shield.events[i]
    if q == '' or ((e.label or '') .. ' ' .. (e.name or '') .. ' ' .. (e.license or '') .. ' ' .. (e.detail or '') .. ' ' .. (e.ban or '')):lower():find(q, 1, true) then out[#out + 1] = e end
  end
  local per, page = 50, math.max(1, math.floor(tonumber(Q.page) or 1))
  local rows = {}
  for i = (page - 1) * per + 1, math.min(#out, page * per) do rows[#rows + 1] = out[i] end
  return { ok = true, events = rows, total = #out, per = per, page = page }
end

R.logs = function(Q)
  local cat = clean(Q.cat, 20)
  if not Logs.mem[cat] then return { ok = false, error = 'Kategori tidak ada: ' .. cat } end
  local r = Logs.Get(cat, clean(Q.q, 60), math.max(1, math.floor(tonumber(Q.page) or 1)))
  r.ok = true; r.cat = cat
  return r
end

R.coin = function(Q)
  local l = clean(Q.license, 80)
  if l:sub(1, 8) ~= 'license:' then return { ok = false, error = 'license wajib (license:xxxx)' } end
  local c = Donation.Get(l)
  return { ok = true, license = l, bal = c.bal, locked = c.locked }
end

R.coin_set = function(Q, actor)
  if not actor then return { ok = false, error = 'actor wajib diisi' } end
  local l = clean(Q.license, 80)
  local ok, msg, nb = Donation.AdminCoin(l, Q.mode, Q.amt, Q.reason, { name = 'Web: ' .. actor, web = true })
  return ok and { ok = true, msg = msg, bal = nb } or { ok = false, error = msg }
end

R.staff = function()
  local out = {}
  for lic, s in pairs(Staff.list) do out[#out + 1] = { license = lic, name = s.name, role = s.role } end
  for _, lic in ipairs(Config.Founders) do out[#out + 1] = { license = lic, name = 'Founder (config)', role = 'founder' } end
  return { ok = true, staff = out }
end

-- ============================================================
-- API APLIKASI CULTURE ADMIN (ditambahkan)
--  GET  player?id=            detail player (nama IC, hp, armor/vest, lokasi, job, lama main)
--  GET  inventory?id=         isi inventory player
--  POST heal|revive|freeze    id=&actor=&reason=(opsional)
--  POST kick                  id=&actor=&reason=
--  POST ban_player            id=&actor=&reason=&hours=(0 = permanen)
--  POST message               id=<id|all>&text=&actor=
--  GET  reports | report?id=  daftar / isi report dari habibi-chat
--  POST report_reply          id=&text=&actor=
--  POST report_close          id=&actor=
-- ============================================================
local function target(Q)
  local id = math.floor(tonumber(Q.id) or -1)
  if id < 1 or not GetPlayerName(id) then return nil end
  return id
end
local function pedHp(ped) return ped ~= 0 and math.max(0, math.min(100, GetEntityHealth(ped) - 100)) or 0 end
local function ident(id, kind)
  for _, v in ipairs(GetPlayerIdentifiers(id)) do
    if v:sub(1, #kind + 1) == kind .. ':' then return v end
  end
end
local NOPLAYER = { ok = false, error = 'Player tidak ditemukan / sudah offline' }

local function playerRow(id, full)
  local i = Bridge.Info(id)
  local ped = GetPlayerPed(id)
  local s = Stats.SessionStart(id)
  local armor = ped ~= 0 and GetPedArmour(ped) or 0
  local row = {
    id = id, name = GetPlayerName(id), ic = i.name, job = i.jobLabel, job_name = i.job, grade = i.grade,
    hp = pedHp(ped), armor = armor, vest = armor > 0, ping = GetPlayerPing(id),
    session = s and (os.time() - s) or 0, steam = ident(id, 'steam'), license = Bridge.License(id),
    staff = Staff.Level(id) > 0,
  }
  if full then
    local c = ped ~= 0 and GetEntityCoords(ped) or vector3(0.0, 0.0, 0.0)
    row.coords = { x = math.floor(c.x * 10) / 10, y = math.floor(c.y * 10) / 10, z = math.floor(c.z * 10) / 10 }
    row.cash, row.bank = i.cash, i.bank
    row.discord = ident(id, 'discord')
    row.dead = ped ~= 0 and GetEntityHealth(ped) <= 101 or false
  end
  return row
end

-- menggantikan R.players lama: field lama (id, name, license, ping, coin, staff) tetap ada
R.players = function()
  local out = {}
  for _, p in ipairs(GetPlayers()) do
    local id = tonumber(p)
    local row = playerRow(id, false)
    row.coin = row.license and Donation.Get(row.license).bal or 0
    out[#out + 1] = row
  end
  table.sort(out, function(a, b) return a.id < b.id end)
  return { ok = true, players = out }
end

local HC = 'habibi-chat'
local function hcUp() return GetResourceState(HC) == 'started' end

R.status = function()
  local st = Stats.Get()
  local hist = {}
  for i = math.max(1, #st.history - 23), #st.history do hist[#hist + 1] = st.history[i].n end
  local rep = 0
  if hcUp() then
    local ok, r = pcall(function() return exports[HC]:ApiReports() end)
    if ok and r then for _, x in ipairs(r.aktif or {}) do if x.status == 'baru' then rep = rep + 1 end end end
  end
  return { ok = true, resource = RES, players = #GetPlayers(), slots = st.slots,
    bans = #Bans.list, shield = Shield.master, time = os.time(), uptime = math.floor(GetGameTimer() / 1000),
    staff_online = #Staff.Online(), reports_new = rep, history = hist, peak = st.peak }
end

R.player = function(Q)
  local t = target(Q); if not t then return NOPLAYER end
  local row = playerRow(t, true)
  row.ok = true
  return row
end

R.inventory = function(Q)
  local t = target(Q); if not t then return NOPLAYER end
  local out = {}
  pcall(function()
    if Bridge.inv == 'ox' then
      for _, it in pairs(exports.ox_inventory:GetInventoryItems(t) or {}) do
        out[#out + 1] = { name = it.name, label = it.label or it.name, count = it.count or 1, slot = it.slot or 0 }
      end
    else
      local p = Bridge.Player(t); if not p then return end
      if Bridge.fw == 'esx' then
        for _, it in pairs(p.getInventory() or {}) do
          if (it.count or 0) > 0 then out[#out + 1] = { name = it.name, label = it.label or it.name, count = it.count, slot = 0 } end
        end
      else
        for _, it in pairs(p.PlayerData.items or {}) do
          out[#out + 1] = { name = it.name, label = it.label or it.name, count = it.amount or 1, slot = it.slot or 0 }
        end
      end
    end
  end)
  table.sort(out, function(a, b) return (a.slot or 0) < (b.slot or 0) or ((a.slot or 0) == (b.slot or 0) and tostring(a.label) < tostring(b.label)) end)
  local i = Bridge.Info(t)
  return { ok = true, id = t, ic = i.name, cash = i.cash, bank = i.bank, items = out }
end

-- aksi ke player (selalu tercatat di log "player" + webhook)
local function act(Q, actor, title, needReason, fn)
  local t = target(Q); if not t then return NOPLAYER end
  local reason = clean(Q.reason, 150)
  if needReason and #reason < 3 then return { ok = false, error = 'reason wajib diisi (min 3 huruf)' } end
  if needReason and Staff.Level(t) > 0 then return { ok = false, error = 'Target adalah staff, aksi ditolak' } end
  local name = GetPlayerName(t)
  local extra = fn(t, reason)
  Logs.Add('player', title, ('Web: %s -> %s (%d)%s'):format(actor, name, t, reason ~= '' and (' | ' .. reason) or ''),
    { name = 'Web: ' .. actor }, { target = t })
  return { ok = true, msg = title .. ': ' .. name, extra = extra }
end

R.heal = function(Q, actor) return act(Q, actor, 'Heal', false, function(t) TriggerClientEvent('nxr:c:heal', t, false) end) end
R.revive = function(Q, actor) return act(Q, actor, 'Revive', false, function(t) Bridge.Revive(t) end) end
R.freeze = function(Q, actor) return act(Q, actor, 'Freeze', false, function(t) TriggerClientEvent('nxr:c:freeze', t) end) end
R.kick = function(Q, actor)
  return act(Q, actor, 'Kick', true, function(t, reason)
    SetTimeout(2500, function()
      if GetPlayerName(t) then DropPlayer(t, ('Kamu di-kick oleh %s: %s'):format(actor, reason)) end
    end)
  end)
end
R.ban_player = function(Q, actor)
  return act(Q, actor, 'Ban', true, function(t, reason)
    local hours = math.max(0, math.min(24 * 365, tonumber(Q.hours) or 0))
    local ban = Bans.Punish(t, reason, 'Web: ' .. actor, hours, 'admin', Q.anim ~= 'false')
    return { ban_id = ban and ban.id or nil, hours = hours }
  end)
end

R.message = function(Q, actor)
  local text = clean(Q.text, 300)
  if #text < 2 then return { ok = false, error = 'Pesan terlalu pendek' } end
  if tostring(Q.id) == 'all' then
    TriggerClientEvent('nxr:announce', -1, text, 'Web: ' .. actor)
    Logs.Add('admin', 'Announce', text, { name = 'Web: ' .. actor })
    return { ok = true, msg = 'Pengumuman dikirim ke semua warga' }
  end
  local t = target(Q); if not t then return NOPLAYER end
  TriggerClientEvent('chat:addMessage', t, { label = 'ADMIN', color = { 192, 132, 252 }, args = { 'Admin ' .. actor, text } })
  Logs.Add('player', 'Pesan admin', ('Web: %s -> %s (%d) | %s'):format(actor, GetPlayerName(t), t, text), { name = 'Web: ' .. actor })
  return { ok = true, msg = 'Pesan terkirim ke ' .. GetPlayerName(t) }
end

-- ---- report (habibi-chat) ----
local function hcCall(fn, ...)
  if not hcUp() then return nil, 'Resource habibi-chat tidak berjalan' end
  local args = { ... }
  local ok, res = pcall(function() return exports[HC][fn](exports[HC], table.unpack(args)) end)
  if not ok then return nil, 'Export ' .. fn .. ' belum ada di habibi-chat (pasang server.lua yang baru)' end
  return res
end

R.reports = function()
  local r, err = hcCall('ApiReports')
  if not r then return { ok = false, error = err } end
  return { ok = true, aktif = r.aktif or {}, selesai = r.selesai or {} }
end
R.report = function(Q)
  local r, err = hcCall('ApiReportDetail', math.floor(tonumber(Q.id) or -1))
  if not r then return { ok = false, error = err or 'Report tidak ditemukan' } end
  r.ok = true
  return r
end
R.report_reply = function(Q, actor)
  local text = clean(Q.text, 300)
  if #text < 1 then return { ok = false, error = 'Balasan kosong' } end
  local ok, err = hcCall('ApiReportReply', math.floor(tonumber(Q.id) or -1), actor, text)
  if not ok then return { ok = false, error = err or 'Report sudah ditutup / tidak ada' } end
  return { ok = true, msg = 'Balasan terkirim' }
end
R.report_close = function(Q, actor)
  local ok, err = hcCall('ApiReportClose', math.floor(tonumber(Q.id) or -1), 'Web: ' .. actor)
  if not ok then return { ok = false, error = err or 'Report sudah ditutup / tidak ada' } end
  Logs.Add('admin', 'Tutup report', ('Report #%s ditutup oleh Web: %s'):format(tostring(Q.id), actor), { name = 'Web: ' .. actor })
  return { ok = true, msg = 'Report ditutup' }
end

local MUTATING = { unban = true, coin_set = true, heal = true, revive = true, freeze = true, kick = true, ban_player = true, message = true, report_reply = true, report_close = true }

SetHttpHandler(function(req, res)
  local function send(code, body)
    res.writeHead(code, { ['Content-Type'] = 'application/json; charset=utf-8', ['Cache-Control'] = 'no-store' })
    res.send(json.encode(body))
  end
  if not W.Enabled then return send(404, { ok = false, error = 'API nonaktif' }) end
  local ip = tostring(req.address or '?')
  if blocked[ip] and os.time() < blocked[ip] then return send(429, { ok = false, error = 'Terlalu banyak percobaan, coba lagi nanti' }) end

  local H = req.headers or {}
  local sec = H['x-secret'] or H['X-Secret']
  if not safeEq(sec, W.Secret) then
    local f = fails[ip]
    if not f or os.time() - f.t > 60 then f = { n = 0, t = os.time() } end
    f.n = f.n + 1; fails[ip] = f
    if f.n >= (W.MaxFail or 10) then
      blocked[ip] = os.time() + 300; fails[ip] = nil
      Logs.Add('admin', 'API web diblokir', ('IP %s gagal autentikasi %d kali (diblokir 5 menit)'):format(ip, W.MaxFail or 10))
    end
    return send(403, { ok = false, error = 'Secret salah' })
  end

  local path, qs = tostring(req.path or ''):match('^/?([^?]*)%??(.*)$')
  path = path:gsub('/+$', '')
  local Q = {}
  for k, v in qs:gmatch('([^&=]+)=([^&]*)') do Q[dec(k)] = dec(v) end

  local function run()
    local fn = R[path]
    if not fn then return send(404, { ok = false, error = 'endpoint tidak ada' }) end
    local actor
    if MUTATING[path] then
      actor = clean(Q.actor, 40)
      if actor == '' then return send(400, { ok = false, error = 'actor wajib diisi' }) end
      if req.method ~= 'POST' then return send(405, { ok = false, error = 'gunakan POST' }) end
    end
    local ok, out = pcall(fn, Q, actor)
    if not ok then print('^1[NXR web] error ' .. path .. ': ' .. tostring(out) .. '^7'); return send(500, { ok = false, error = 'error di server' }) end
    send(out.ok == false and 400 or 200, out)
  end

  if req.method == 'POST' then
    req.setDataHandler(function(body)
      local okj, j = pcall(json.decode, body or '')
      if okj and type(j) == 'table' then for k, v in pairs(j) do Q[tostring(k)] = tostring(v) end end
      run()
    end)
  else
    run()
  end
end)
