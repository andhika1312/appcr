Staff = { list = {} }
local RES = GetCurrentResourceName()

function Staff.Load()
  local raw = LoadResourceFile(RES, 'data/admins.json')
  local ok, t = pcall(json.decode, raw or '{}')
  Staff.list = (ok and type(t) == 'table') and t or {}
end
function Staff.Save() SaveResourceFile(RES, 'data/admins.json', json.encode(Staff.list), -1) end
Staff.Load()

function Staff.LevelByLicense(lic)
  if not lic then return 0 end
  for _, f in ipairs(Config.Founders) do if f == lic then return 6, 'founder' end end
  local s = Staff.list[lic]
  if s and Roles.info[s.role] then return Roles.info[s.role].level, s.role end
  return 0
end

function Staff.Level(src)
  if src == 0 then return 6, 'founder' end
  return Staff.LevelByLicense(Bridge.License(src))
end

function Staff.Can(src, perm) return Staff.Level(src) >= (Config.Perms[perm] or 99) end

function Staff.Online()
  local out = {}
  for _, p in ipairs(GetPlayers()) do
    local s = tonumber(p)
    local lv, role = Staff.Level(s)
    if lv > 0 then out[#out + 1] = { id = s, name = GetPlayerName(s), role = role, level = lv } end
  end
  return out
end

function Staff.Notify(msg, minLevel)
  for _, s in ipairs(Staff.Online()) do
    if s.level >= (minLevel or 1) then TriggerClientEvent('nxr:notify', s.id, msg, 'warn') end
  end
end

-- dipakai habibi-chat supaya staff nxr_admin otomatis jadi admin report
exports('IsStaff', function(src) return Staff.Level(tonumber(src) or 0) > 0 end)
